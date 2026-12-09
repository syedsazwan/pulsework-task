import { zodResolver } from '@hookform/resolvers/zod'
import {
  AlertTriangle,
  Bell,
  Briefcase,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Key,
  Lock,
  Moon,
  Palette,
  RefreshCw,
  Sun,
  Trash2,
  User,
} from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { useAuth } from '@/context/AuthContext'
import { useSettings, type NotificationSettings } from '@/context/SettingsContext'
import { useTasks } from '@/context/TaskContext'
import { cn } from '@/lib/utils'

const profileSchema = z.object({
  name:  z.string().min(2, 'Name must be at least 2 characters').max(50),
  email: z.string().email('Enter a valid email'),
  role:  z.string().min(2, 'Role is required').max(50),
})

const workspaceSchema = z.object({
  workspaceName: z.string().min(2, 'Name must be at least 2 characters').max(50),
  apiEndpoint:   z.string().url('Enter a valid URL').optional().or(z.literal('')),
})

type ProfileFormData = z.infer<typeof profileSchema>
type WorkspaceFormData = z.infer<typeof workspaceSchema>

function Toggle({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return (
    <button
      type="button"
      onClick={onChange}
      className={cn(
        'relative w-10 h-5 rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:ring-offset-2 cursor-pointer',
        checked ? 'bg-indigo-600' : 'bg-gray-200',
      )}
    >
      <span
        className={cn(
          'absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform duration-200',
          checked ? 'translate-x-5' : 'translate-x-0',
        )}
      />
    </button>
  )
}

export default function SettingsPage() {
  const {
    profile, setProfile,
    theme, setTheme,
    notifications, toggleNotification,
    apiKey, regenerateApiKey,
    workspaceName, setWorkspaceName,
    apiEndpoint, setApiEndpoint,
    resetWorkspace,
  } = useSettings()

  const { isAdmin, updateProfile } = useAuth()
  const { tasks, clearAllTasks } = useTasks()

  const [apiKeyVisible, setApiKeyVisible]       = useState(false)
  const [copied, setCopied]                     = useState(false)
  const [profileSaved, setProfileSaved]         = useState(false)
  const [workspaceSaved, setWorkspaceSaved]     = useState(false)
  const [showResetConfirm, setShowResetConfirm] = useState(false)
  const [showClearConfirm, setShowClearConfirm] = useState(false)

  const profileForm = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: profile,
  })

  const workspaceForm = useForm<WorkspaceFormData>({
    resolver: zodResolver(workspaceSchema),
    defaultValues: {
      workspaceName,
      apiEndpoint: apiEndpoint || import.meta.env.VITE_API_BASE_URL || '',
    },
  })

  const [profileError, setProfileError]       = useState('')
  const [workspaceError, setWorkspaceError]   = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword]         = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordSaved, setPasswordSaved]     = useState(false)
  const [passwordError, setPasswordError]     = useState('')
  const [passwordSaving, setPasswordSaving]   = useState(false)

  async function handleProfileSave(data: ProfileFormData) {
    setProfileError('')
    try {
      await updateProfile({ name: data.name })
      setProfile(data)
      setProfileSaved(true)
      setTimeout(() => setProfileSaved(false), 2500)
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Failed to save profile')
    }
  }

  async function handleWorkspaceSave(data: WorkspaceFormData) {
    setWorkspaceError('')
    try {
      await updateProfile({ workspaceName: data.workspaceName })
      setWorkspaceName(data.workspaceName)
      setApiEndpoint(data.apiEndpoint ?? '')
      setWorkspaceSaved(true)
      setTimeout(() => setWorkspaceSaved(false), 2500)
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Failed to save workspace settings')
    }
  }

  async function handlePasswordSave(e: React.FormEvent) {
    e.preventDefault()
    setPasswordError('')
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match')
      return
    }
    setPasswordSaving(true)
    try {
      await updateProfile({ currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPasswordSaved(true)
      setTimeout(() => setPasswordSaved(false), 2500)
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Failed to update password')
    } finally {
      setPasswordSaving(false)
    }
  }

  function handleCopyKey() {
    navigator.clipboard.writeText(apiKey)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const maskedKey = `${apiKey.slice(0, 8)}••••••••••••••••••••${apiKey.slice(-4)}`

  const envRows = [
    { label: 'App Name',       value: import.meta.env.VITE_APP_NAME       },
    { label: 'Version',        value: import.meta.env.VITE_APP_VERSION    },
    { label: 'Environment',    value: import.meta.env.VITE_APP_ENV        },
    { label: 'Storage Region', value: import.meta.env.VITE_STORAGE_REGION },
  ]

  const featureFlags = [
    { key: 'VITE_ENABLE_RAG',      label: 'RAG AI',   value: import.meta.env.VITE_ENABLE_RAG      },
    { key: 'VITE_ENABLE_REALTIME', label: 'Realtime', value: import.meta.env.VITE_ENABLE_REALTIME },
  ]

  const notifItems: Array<{ key: keyof NotificationSettings; label: string; hint: string }> = [
    { key: 'emailAlerts',      label: 'Email Alerts',      hint: 'Receive email notifications for task updates and mentions' },
    { key: 'taskReminders',    label: 'Task Reminders',    hint: 'Get reminded about upcoming and overdue tasks' },
    { key: 'weeklyDigest',     label: 'Weekly Digest',     hint: 'A summary of your workspace activity every Monday' },
    { key: 'slackIntegration', label: 'Slack Integration', hint: 'Push notifications to your connected Slack workspace' },
  ]

  return (
    <div className="flex flex-col gap-6 max-w-4xl mx-auto w-full">
      <div>
        <h1 className="text-xl font-bold text-gray-900 dark:text-slate-100">Settings</h1>
        <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">Manage your profile, workspace, security, and preferences.</p>
      </div>

      {/* Profile */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="w-4 h-4 text-indigo-600" /> Profile
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={profileForm.handleSubmit(handleProfileSave)} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Full Name"
                error={profileForm.formState.errors.name?.message}
                {...profileForm.register('name')}
              />
              <Input
                label="Email"
                type="email"
                readOnly
                className="bg-gray-50 dark:bg-slate-800/70 text-gray-500 dark:text-slate-400"
                error={profileForm.formState.errors.email?.message}
                {...profileForm.register('email')}
              />
              <Input
                label="RBAC Role"
                readOnly
                className="bg-gray-50 dark:bg-slate-800/70 capitalize"
                error={profileForm.formState.errors.role?.message}
                {...profileForm.register('role')}
              />
            </div>
            {profileError && <p className="text-xs text-red-600">{profileError}</p>}
            <div className="flex items-center gap-3">
              <Button type="submit">Save Profile</Button>
              {profileSaved && (
                <span className="inline-flex items-center gap-1.5 text-sm text-emerald-600 font-medium">
                  <CheckCircle2 className="w-4 h-4" /> Saved
                </span>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Appearance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-indigo-600" /> Appearance
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {([
            { value: 'light', icon: Sun,  label: 'Light', desc: 'Clean white interface' },
            { value: 'dark',  icon: Moon, label: 'Dark',  desc: 'Easy on the eyes' },
          ] as const).map(({ value, icon: Icon, label, desc }) => (
            <button
              key={value}
              type="button"
              onClick={() => setTheme(value)}
              className={cn(
                'flex items-center gap-3 p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer',
                theme === value
                  ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50 dark:border-indigo-400'
                  : 'border-gray-200 dark:border-slate-700 hover:border-gray-300 dark:hover:border-slate-600',
              )}
            >
              <Icon className={cn('w-4 h-4', theme === value ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-500 dark:text-slate-400')} />
              <div>
                <p className="text-sm font-semibold text-gray-800 dark:text-slate-100">{label}</p>
                <p className="text-xs text-gray-400 dark:text-slate-400">{desc}</p>
              </div>
            </button>
          ))}
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-indigo-600 dark:text-indigo-400" /> Notifications
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col divide-y divide-gray-100 dark:divide-slate-800">
          {notifItems.map(({ key, label, hint }) => (
            <div key={key} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
              <div>
                <p className="text-sm font-medium text-gray-800 dark:text-slate-100">{label}</p>
                <p className="text-xs text-gray-400 dark:text-slate-400">{hint}</p>
              </div>
              <Toggle checked={notifications[key]} onChange={() => toggleNotification(key)} />
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Workspace & API config */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-indigo-600" /> Workspace & API Configuration
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={workspaceForm.handleSubmit(handleWorkspaceSave)} className="flex flex-col gap-4">
            <Input
              label="Workspace Name"
              error={workspaceForm.formState.errors.workspaceName?.message}
              {...workspaceForm.register('workspaceName')}
            />
            <Input
              label="API Base URL"
              placeholder="http://localhost:4000/api"
              error={workspaceForm.formState.errors.apiEndpoint?.message}
              {...workspaceForm.register('apiEndpoint')}
            />
            <p className="text-xs text-gray-400 -mt-2">
              Default loaded from <code className="bg-gray-100 px-1 rounded">VITE_API_BASE_URL</code>.
            </p>
            {workspaceError && <p className="text-xs text-red-600">{workspaceError}</p>}
            <div className="flex items-center gap-3">
              <Button type="submit">Save Changes</Button>
              {workspaceSaved && (
                <span className="inline-flex items-center gap-1.5 text-sm text-emerald-600 font-medium">
                  <CheckCircle2 className="w-4 h-4" /> Saved successfully
                </span>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-indigo-600" /> Security &amp; Password
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handlePasswordSave(e)} className="flex flex-col gap-4">
            <Input
              label="Current Password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="New Password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
              <Input
                label="Confirm New Password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
            {passwordError && <p className="text-xs text-red-600">{passwordError}</p>}
            <div className="flex items-center gap-3">
              <Button type="submit" disabled={passwordSaving}>
                {passwordSaving ? 'Updating…' : 'Update Password'}
              </Button>
              {passwordSaved && (
                <span className="inline-flex items-center gap-1.5 text-sm text-emerald-600 font-medium">
                  <CheckCircle2 className="w-4 h-4" /> Password updated
                </span>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {/* API Key */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="w-4 h-4 text-indigo-600" /> API Key (Demo)
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex items-center gap-2 bg-gray-900 rounded-lg px-3.5 py-2.5">
            <code className="flex-1 text-xs font-mono text-emerald-400 truncate">
              {apiKeyVisible ? apiKey : maskedKey}
            </code>
            <button
              type="button"
              onClick={() => setApiKeyVisible((v) => !v)}
              aria-label={apiKeyVisible ? 'Hide key' : 'Show key'}
              className="text-gray-400 hover:text-white cursor-pointer"
            >
              {apiKeyVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={handleCopyKey}>
              <Copy className="w-3.5 h-3.5" /> {copied ? 'Copied!' : 'Copy Key'}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={regenerateApiKey}>
              <RefreshCw className="w-3.5 h-3.5" /> Regenerate
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* App info */}
      <Card>
        <CardHeader><CardTitle>Application Info</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-0">
          {envRows.map(({ label, value }) => (
            <div key={label} className="flex justify-between py-2 border-b border-gray-100 dark:border-slate-800 last:border-0">
              <span className="text-sm text-gray-500 dark:text-slate-400">{label}</span>
              <span className="text-sm font-medium text-gray-800 dark:text-slate-100">{value ?? '—'}</span>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Feature flags */}
      <Card>
        <CardHeader><CardTitle>Feature Flags</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-3">
          {featureFlags.map(({ key, label, value }) => (
            <div key={key} className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-800 dark:text-slate-100">{label}</p>
                <p className="text-xs text-gray-400 dark:text-slate-400">{key}</p>
              </div>
              <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${value === 'true' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-gray-100 text-gray-500 dark:bg-slate-800 dark:text-slate-400'}`}>
                {value === 'true' ? 'Enabled' : 'Disabled'}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Danger Zone */}
      <Card className="border-red-200 dark:border-red-900/60">
        <CardHeader className="bg-red-50/70 dark:bg-red-950/30 rounded-t-xl border-b border-red-100 dark:border-red-900/40">
          <CardTitle className="flex items-center gap-2 text-red-700 dark:text-red-400">
            <AlertTriangle className="w-4 h-4" /> Danger Zone
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-gray-100 dark:border-slate-800">
            <div>
              <p className="text-sm font-medium text-gray-800 dark:text-slate-100">Reset Workspace Settings</p>
              <p className="text-xs text-gray-500 dark:text-slate-400">Resets profile, notifications, and workspace name to defaults.</p>
            </div>
            {!showResetConfirm ? (
              <Button type="button" variant="outline" size="sm" onClick={() => setShowResetConfirm(true)}>
                Reset
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button type="button" variant="danger" size="sm" onClick={() => { resetWorkspace(); setShowResetConfirm(false) }}>
                  Confirm
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setShowResetConfirm(false)}>
                  Cancel
                </Button>
              </div>
            )}
          </div>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-gray-800 dark:text-slate-100">Clear All Tasks</p>
              <p className="text-xs text-gray-500 dark:text-slate-400">
                Deletes all {tasks.length} tasks from workspace and backend.
                {!isAdmin && ' (Admin role required)'}
              </p>
            </div>
            {!showClearConfirm ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!isAdmin || tasks.length === 0}
                onClick={() => setShowClearConfirm(true)}
                title={isAdmin ? 'Delete all workspace tasks' : 'Admin role required'}
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear Tasks
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button type="button" variant="danger" size="sm" onClick={() => { void clearAllTasks().catch(() => {}); setShowClearConfirm(false) }}>
                  Confirm Clear
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setShowClearConfirm(false)}>
                  Cancel
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
