import axios from 'axios'
import { ImagePlus, Loader2, Paperclip, Trash2, UploadCloud } from 'lucide-react'
import { useRef, useState, type DragEvent } from 'react'
import type { TaskAttachment } from '@/lib/mock-data'
import { cn } from '@/lib/utils'

const MAX_BYTES    = 5 * 1024 * 1024
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const API_BASE     = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api').trim().replace(/\/+$/, '')
const UPLOAD_URL   = `${API_BASE}/upload/attachment`

interface FileUploadProps {
  value: TaskAttachment | null
  onChange: (attachment: TaskAttachment | null) => void
  error?: string
}

/**
 * Controlled image attachment uploader for tasks (uploads to backend -> Cloudinary).
 */
export default function FileUpload({ value, onChange, error }: FileUploadProps) {
  const inputRef                  = useRef<HTMLInputElement>(null)
  const [dragging, setDrag]       = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [progress, setProgress]   = useState(0)

  function validate(file: File): string | null {
    if (!ALLOWED_MIME.includes(file.type)) {
      return 'Only JPEG, PNG, WebP and GIF images are allowed.'
    }
    if (file.size > MAX_BYTES) {
      return `File is ${(file.size / 1024 / 1024).toFixed(1)} MB — maximum is 5 MB.`
    }
    return null
  }

  async function upload(file: File) {
    const err = validate(file)
    if (err) {
      setUploadError(err)
      return
    }

    setUploadError('')
    setUploading(true)
    setProgress(0)

    try {
      const form = new FormData()
      form.append('attachment', file)

      const { data } = await axios.post<{ url: string; publicId: string }>(UPLOAD_URL, form, {
        withCredentials: true,
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (e) => {
          if (e.total) setProgress(Math.round((e.loaded / e.total) * 100))
        },
      })

      onChange({ url: data.url, publicId: data.publicId })
    } catch (e: unknown) {
      const msg =
        axios.isAxiosError(e)
          ? (e.response?.data as { error?: { message?: string }; message?: string } | undefined)?.error?.message
            || (e.response?.data as { message?: string } | undefined)?.message
            || e.message
          : e instanceof Error
            ? e.message
            : 'Upload failed. Please try again.'
      setUploadError(msg || 'Upload failed. Please try again.')
      onChange(null)
    } finally {
      setUploading(false)
      setProgress(0)
    }
  }

  function handleFiles(files: FileList | null) {
    if (files?.[0]) void upload(files[0])
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setDrag(false)
    handleFiles(e.dataTransfer.files)
  }

  function handleRemove() {
    onChange(null)
    setUploadError('')
    if (inputRef.current) inputRef.current.value = ''
  }

  if (value?.url) {
    return (
      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium text-gray-700">Attachment</label>
        <div className="flex items-center gap-3 rounded-lg border border-gray-200 bg-gray-50 p-3">
          <img
            src={value.url}
            alt="Task attachment preview"
            className="h-14 w-14 rounded-md object-cover border border-gray-200 shrink-0"
          />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-gray-700 flex items-center gap-1 truncate">
              <Paperclip className="w-3 h-3 shrink-0" />
              Attachment uploaded
            </p>
            <a
              href={value.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-indigo-600 hover:underline truncate block"
            >
              View full image ↗
            </a>
          </div>
          <button
            type="button"
            onClick={handleRemove}
            className="shrink-0 p-1.5 rounded-md text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors cursor-pointer"
            aria-label="Remove attachment"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-gray-700">
        Attachment{' '}
        <span className="text-gray-400 font-normal">
          (optional · max 5 MB · JPEG / PNG / WebP / GIF)
        </span>
      </label>

      <div
        role="button"
        tabIndex={0}
        aria-label="Upload attachment — click or drag and drop"
        onClick={() => !uploading && inputRef.current?.click()}
        onKeyDown={(e) => e.key === 'Enter' && !uploading && inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
        onDragLeave={() => setDrag(false)}
        onDrop={handleDrop}
        className={cn(
          'relative flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors cursor-pointer select-none',
          dragging
            ? 'border-indigo-400 bg-indigo-50'
            : 'border-gray-200 bg-gray-50 hover:border-indigo-300 hover:bg-indigo-50/40',
          uploading && 'pointer-events-none opacity-70',
          (error || uploadError) && 'border-red-300 bg-red-50',
        )}
      >
        {uploading ? (
          <>
            <Loader2 className="w-7 h-7 text-indigo-500 animate-spin" />
            <p className="text-xs text-gray-500">Uploading… {progress}%</p>
            <div className="w-full max-w-[160px] h-1.5 rounded-full bg-gray-200 overflow-hidden">
              <div
                className="h-full bg-indigo-500 rounded-full transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
          </>
        ) : (
          <>
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100">
              {dragging
                ? <UploadCloud className="w-5 h-5 text-indigo-600" />
                : <ImagePlus   className="w-5 h-5 text-indigo-500" />
              }
            </div>
            <div>
              <p className="text-sm font-medium text-gray-700">
                {dragging ? 'Drop image here' : 'Click or drag & drop an image'}
              </p>
              <p className="text-xs text-gray-400 mt-0.5">
                JPEG, PNG, WebP, GIF · up to 5 MB
              </p>
            </div>
          </>
        )}

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="sr-only"
          onChange={(e) => handleFiles(e.target.files)}
          disabled={uploading}
        />
      </div>

      {(uploadError || error) && (
        <p className="text-xs text-red-500 mt-0.5">{uploadError || error}</p>
      )}
    </div>
  )
}
