const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const SCRIPT_TAG_REGEX = /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi;
const HTML_TAG_REGEX = /<\/?[a-z][^>]*>/gi;
const CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/**
 * Sanitize a string by stripping null/control characters, script blocks, and HTML tags.
 */
export function sanitizeString(value) {
  return value
    .replace(CONTROL_CHARS_REGEX, "")
    .replace(SCRIPT_TAG_REGEX, "")
    .replace(HTML_TAG_REGEX, "")
    .trim();
}

/**
 * Recursively sanitize an arbitrary input value:
 * - Removes keys starting with "$" or containing "." (NoSQL operator injection)
 * - Blocks prototype-pollution keys
 * - Sanitizes all string values
 */
export function sanitizeValue(value) {
  if (typeof value === "string") {
    return sanitizeString(value);
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item));
  }

  if (value !== null && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    const clean = {};
    for (const [key, val] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) continue;
      if (key.startsWith("$") || key.includes(".")) continue;
      clean[key] = sanitizeValue(val);
    }
    return clean;
  }

  return value;
}

/**
 * Pick only explicitly whitelisted fields from a source object.
 */
export function pickAllowedFields(source, allowedFields) {
  if (!source || typeof source !== "object") return {};
  const result = {};
  for (const field of allowedFields) {
    if (Object.hasOwn(source, field) && source[field] !== undefined) {
      result[field] = source[field];
    }
  }
  return result;
}

/**
 * Escape RegExp special characters so user search strings cannot trigger ReDoS.
 */
export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
