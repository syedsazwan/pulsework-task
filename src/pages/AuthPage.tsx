import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, Eye, EyeOff, ShieldCheck, Zap } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { useAuth } from '@/context/AuthContext'

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(50, 'Maximum 50 characters'),
  email: z.string().trim().email('Enter a valid email address'),
  title: z.string().trim().max(60, 'Maximum 60 characters').optional(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Maximum 128 characters')
    .refine((val) => /[a-zA-Z]/.test(val) && /\d/.test(val), {
      message: 'Must include at least one letter and one number',
    }),
})

type AuthFormValues = {
  name?: string
  email: string
  title?: string
  password: string
}

export default function AuthPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const isRegister = mode === 'register'
  const { login, register: registerAccount } = useAuth()

  const [serverError, setServerError] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const form = useForm<AuthFormValues>({
    resolver: zodResolver(isRegister ? registerSchema : loginSchema),
    defaultValues: { name: '', email: '', title: '', password: '' },
  })

  function switchMode(nextMode: 'login' | 'register') {
    setMode(nextMode)
    setServerError('')
    form.clearErrors()
  }

  async function onSubmit(values: AuthFormValues) {
    setServerError('')
    try {
      if (isRegister) {
        await registerAccount({
          name: values.name ?? '',
          email: values.email,
          password: values.password,
          title: values.title,
        })
      } else {
        await login({ email: values.email, password: values.password })
      }
    } catch (err: unknown) {
      setServerError(err instanceof Error ? err.message : 'Authentication failed. Please try again.')
    }
  }

  function fillDemo(email: string, password: string) {
    setServerError('')
    form.setValue('email', email, { shouldValidate: true })
    form.setValue('password', password, { shouldValidate: true })
  }

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col justify-center py-10 px-4 sm:px-6 font-sans antialiased">
      <div className="w-full max-w-md mx-auto">
        {/* Brand */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-11 h-11 rounded-xl bg-indigo-600 flex items-center justify-center shadow-md mb-3">
            <Zap className="w-5 h-5 text-white" fill="white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">
            PulseWorks <span className="text-indigo-600">AI</span>
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {isRegister
              ? 'Create your member account with HttpOnly JWT security'
              : 'Sign in to access your tasks and workspace'}
          </p>
        </div>

        <Card className="shadow-lg">
          <CardContent className="pt-6">
            {/* Tabs */}
            <div className="grid grid-cols-2 gap-1 bg-gray-100 p-1 rounded-lg mb-5">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-2 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                  !isRegister ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`py-2 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                  isRegister ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Register
              </button>
            </div>

            {serverError && (
              <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 rounded-lg px-3.5 py-2.5 mb-4 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{serverError}</span>
              </div>
            )}

            <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-3.5" noValidate>
              {isRegister && (
                <Input
                  label="Full Name"
                  placeholder="e.g. Alice Chen"
                  error={form.formState.errors.name?.message}
                  {...form.register('name')}
                />
              )}

              <Input
                label="Email Address"
                type="email"
                autoComplete="email"
                placeholder="you@pulseworks.ai"
                error={form.formState.errors.email?.message}
                {...form.register('email')}
              />

              {isRegister && (
                <Input
                  label="Job Title (optional)"
                  placeholder="e.g. Product Engineer"
                  error={form.formState.errors.title?.message}
                  {...form.register('title')}
                />
              )}

              <div className="relative">
                <Input
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  placeholder={isRegister ? 'Min 8 chars, letters & numbers' : 'Enter your password'}
                  className="pr-9"
                  error={form.formState.errors.password?.message}
                  {...form.register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-[27px] text-gray-400 hover:text-gray-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <Button type="submit" disabled={form.formState.isSubmitting} className="mt-1">
                {form.formState.isSubmitting
                  ? isRegister
                    ? 'Creating Account…'
                    : 'Signing In…'
                  : isRegister
                    ? 'Create Member Account'
                    : 'Sign In'}
              </Button>
            </form>

            {!isRegister && !import.meta.env.PROD && import.meta.env.VITE_APP_ENV !== 'production' && (
              <div className="mt-5 pt-4 border-t border-gray-100">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
                  Seeded Demo Accounts
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => fillDemo('admin@pulseworks.ai', 'Admin@1234')}
                    className="text-left p-2.5 rounded-lg border border-gray-200 hover:border-indigo-300 hover:bg-indigo-50/50 transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-bold text-indigo-700">Admin</p>
                    <p className="text-[11px] text-gray-500 truncate">admin@pulseworks.ai</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemo('alice@pulseworks.ai', 'Member@1234')}
                    className="text-left p-2.5 rounded-lg border border-gray-200 hover:border-indigo-300 hover:bg-indigo-50/50 transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-bold text-gray-700">Member</p>
                    <p className="text-[11px] text-gray-500 truncate">alice@pulseworks.ai</p>
                  </button>
                </div>
              </div>
            )}

            {isRegister && (
              <p className="text-xs text-gray-500 mt-4 text-center">
                New accounts start with the <strong className="text-gray-700">Member</strong> role. Admins can manage roles in the Team console.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
