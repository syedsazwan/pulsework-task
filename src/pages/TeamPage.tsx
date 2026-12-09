import { AlertCircle, Loader2, Plus, Search, Shield, ShieldAlert, Trash2, UserCheck, Users, X } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { useAuth, type UserRole } from '@/context/AuthContext'
import { apiRequest } from '@/lib/apiClient'

interface TeamUser {
  id: string
  name: string
  email: string
  role: UserRole
  title?: string
  isActive: boolean
}

export default function TeamPage() {
  const { user: currentUser, isAdmin } = useAuth()
  const [users, setUsers]           = useState<TeamUser[]>([])
  const [loading, setLoading]       = useState(true)
  const [error, setError]           = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [search, setSearch]         = useState('')
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [formState, setFormState]   = useState({
    name: '',
    email: '',
    password: '',
    role: 'member' as UserRole,
    title: 'Member',
  })

  const loadUsers = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const payload = await apiRequest<{ data?: TeamUser[] }>('/users')
      setUsers(Array.isArray(payload?.data) ? payload.data : [])
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load team members')
    } finally {
      setLoading(false)
    }
  }, [isAdmin])

  useEffect(() => {
    void loadUsers()
  }, [loadUsers])

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto mt-8">
        <Card className="border-amber-200">
          <CardContent className="pt-8 pb-8 text-center">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-3">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h1 className="text-lg font-bold text-gray-900">Admin Access Required</h1>
            <p className="text-sm text-gray-500 mt-1.5">
              Your current role is <strong className="capitalize text-gray-700">{currentUser?.role || 'member'}</strong>.
              Only workspace administrators can manage team accounts and RBAC roles.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  async function handleRoleToggle(target: TeamUser) {
    const nextRole: UserRole = target.role === 'admin' ? 'member' : 'admin'
    setError('')
    try {
      const payload = await apiRequest<{ data?: TeamUser }>(`/users/${target.id}`, {
        method: 'PATCH',
        body: { role: nextRole },
      })
      if (payload?.data) {
        setUsers((prev) => prev.map((u) => (u.id === target.id ? payload.data! : u)))
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update role')
    }
  }

  async function handleStatusToggle(target: TeamUser) {
    setError('')
    try {
      const payload = await apiRequest<{ data?: TeamUser }>(`/users/${target.id}`, {
        method: 'PATCH',
        body: { isActive: !target.isActive },
      })
      if (payload?.data) {
        setUsers((prev) => prev.map((u) => (u.id === target.id ? payload.data! : u)))
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update account status')
    }
  }

  async function handleDeleteUser(target: TeamUser) {
    setError('')
    try {
      await apiRequest(`/users/${target.id}`, { method: 'DELETE' })
      setUsers((prev) => prev.filter((u) => u.id !== target.id))
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete user')
    }
  }

  async function handleCreateUser(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      const payload = await apiRequest<{ data?: TeamUser }>('/users', {
        method: 'POST',
        body: {
          name: formState.name,
          email: formState.email,
          ...(formState.password ? { password: formState.password } : {}),
          role: formState.role,
          title: formState.title || 'Member',
        },
      })
      if (payload?.data) {
        setUsers((prev) => [payload.data!, ...prev])
      }
      setFormState({ name: '', email: '', password: '', role: 'member', title: 'Member' })
      setShowCreate(false)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create user')
    } finally {
      setSubmitting(false)
    }
  }

  const adminCount  = users.filter((u) => u.role === 'admin').length
  const memberCount = users.filter((u) => u.role === 'member').length

  const filteredUsers = users.filter((u) => {
    const q = search.trim().toLowerCase()
    const matchesSearch =
      !q ||
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.title ?? '').toLowerCase().includes(q)
    const matchesRole = roleFilter === 'all' || u.role === roleFilter
    const matchesStatus =
      statusFilter === 'all' || (statusFilter === 'active' ? u.isActive : !u.isActive)
    return matchesSearch && matchesRole && matchesStatus
  })

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-slate-100">Team &amp; RBAC</h1>
          <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">Manage workspace members, Admin/Member roles, and account status.</p>
        </div>
        <Button onClick={() => setShowCreate((v) => !v)}>
          {showCreate ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showCreate ? 'Close' : 'Add Member'}
        </Button>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card><CardContent className="pt-4"><p className="text-xs text-gray-500 dark:text-slate-400">Total Users</p><p className="text-2xl font-bold text-gray-900 dark:text-slate-100 mt-1">{users.length}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-xs text-gray-500 dark:text-slate-400">Admins</p><p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">{adminCount}</p></CardContent></Card>
        <Card><CardContent className="pt-4"><p className="text-xs text-gray-500 dark:text-slate-400">Members</p><p className="text-2xl font-bold text-gray-800 dark:text-slate-100 mt-1">{memberCount}</p></CardContent></Card>
      </div>

      {error && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-2.5 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {showCreate && (
        <Card>
          <CardHeader><CardTitle>Add Team Member</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="Full Name" required value={formState.name} onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))} />
              <Input label="Email" type="email" required value={formState.email} onChange={(e) => setFormState((s) => ({ ...s, email: e.target.value }))} />
              <Input label="Password (optional)" type="password" value={formState.password} onChange={(e) => setFormState((s) => ({ ...s, password: e.target.value }))} />
              <Input label="Job Title" value={formState.title} onChange={(e) => setFormState((s) => ({ ...s, title: e.target.value }))} />
              <Select label="Role" value={formState.role} onChange={(e) => setFormState((s) => ({ ...s, role: e.target.value as UserRole }))}>
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </Select>
              <div className="flex items-end">
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Adding…' : 'Create User'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="border-b border-gray-100 dark:border-slate-800 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-600" /> Workspace Directory ({filteredUsers.length})
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search members…"
                className="pl-8 h-8 text-xs w-44"
              />
            </div>
            <Select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
              className="h-8 text-xs w-28"
              aria-label="Filter by role"
            >
              <option value="all">All Roles</option>
              <option value="admin">Admin</option>
              <option value="member">Member</option>
            </Select>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
              className="h-8 text-xs w-28"
              aria-label="Filter by status"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Disabled</option>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0 divide-y divide-gray-100 dark:divide-slate-800">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-gray-500 dark:text-slate-400 text-sm">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600 dark:text-indigo-400" /> Loading users…
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="py-10 text-center text-sm text-gray-500 dark:text-slate-400">No matching users found.</div>
          ) : (
            filteredUsers.map((u) => {
              const isSelf = currentUser?.id === u.id
              return (
                <div key={u.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-gray-800 dark:text-slate-100 truncate">{u.name}</p>
                      <Badge variant={u.role === 'admin' ? 'default' : 'outline'} className="capitalize">
                        {u.role}
                      </Badge>
                      {!u.isActive && <Badge variant="critical">Disabled</Badge>}
                      {isSelf && <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium">(You)</span>}
                    </div>
                    <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">{u.email} · {u.title || 'Member'}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button type="button" variant="outline" size="sm" onClick={() => void handleRoleToggle(u)}>
                      <Shield className="w-3.5 h-3.5" />
                      Make {u.role === 'admin' ? 'Member' : 'Admin'}
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => void handleStatusToggle(u)}>
                      <UserCheck className="w-3.5 h-3.5" />
                      {u.isActive ? 'Disable' : 'Enable'}
                    </Button>
                    {!isSelf && (
                      <Button type="button" variant="ghost" size="icon" onClick={() => void handleDeleteUser(u)} aria-label={`Delete ${u.name}`}>
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </CardContent>
      </Card>
    </div>
  )
}
