import { AlertCircle, ExternalLink, GitBranch, Loader2 } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { useApi } from '@/hooks/useApi'
import { ANALYTICS_PRIORITY, ANALYTICS_WEEKLY, type Task } from '@/lib/mock-data'

const GITHUB_API = 'https://api.github.com/repos/facebook/react/issues?state=open&per_page=6'

interface GithubIssue {
  id: number
  number: number
  title: string
  html_url: string
  user?: {
    login?: string
    avatar_url?: string
  }
  labels?: Array<{
    id?: number
    name: string
    color?: string
  }>
}

function getSafeExternalUrl(rawUrl: string | undefined): string {
  if (typeof rawUrl !== 'string') return '#'
  try {
    const parsed = new URL(rawUrl)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : '#'
  } catch {
    return '#'
  }
}

function getSafeHexColor(color: string | undefined): string {
  return typeof color === 'string' && /^[0-9a-fA-F]{3,8}$/.test(color) ? `#${color}` : '#64748b'
}

export default function AnalyticsPage({ tasks }: { tasks: Task[] }) {
  const { data: issues, loading, error } = useApi<GithubIssue[]>(GITHUB_API)
  const issueList = Array.isArray(issues) ? issues : []

  const byStatus = [
    { name: 'Backlog',     value: tasks.filter((t) => t.status === 'backlog').length,     fill: '#94a3b8' },
    { name: 'To Do',       value: tasks.filter((t) => t.status === 'todo').length,        fill: '#64748b' },
    { name: 'In Progress', value: tasks.filter((t) => t.status === 'in-progress').length, fill: '#3b82f6' },
    { name: 'Review',      value: tasks.filter((t) => t.status === 'review').length,      fill: '#a855f7' },
    { name: 'Done',        value: tasks.filter((t) => t.status === 'done').length,        fill: '#10b981' },
  ]

  const avgProgress = tasks.length
    ? Math.round(tasks.reduce((s, t) => s + t.progress, 0) / tasks.length)
    : 0
  const completionRate = tasks.length
    ? Math.round((tasks.filter((t) => t.status === 'done').length / tasks.length) * 100)
    : 0

  // Assignee workload
  const workload = Object.entries(
    tasks.reduce<Record<string, { total: number; done: number }>>((acc, t) => {
      if (!acc[t.assignee]) acc[t.assignee] = { total: 0, done: 0 }
      acc[t.assignee].total++
      if (t.status === 'done') acc[t.assignee].done++
      return acc
    }, {}),
  )

  const tooltipStyle = { borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Analytics</h1>
        <p className="text-sm text-gray-500 mt-0.5">Sprint performance, task distribution, and live repository activity.</p>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Tasks',     value: tasks.length },
          { label: 'Avg Progress',    value: `${avgProgress}%` },
          { label: 'Completion Rate', value: `${completionRate}%` },
          { label: 'Critical Items',  value: tasks.filter((t) => t.priority === 'critical').length },
        ].map(({ label, value }) => (
          <Card key={label}>
            <CardContent className="pt-5">
              <p className="text-xs text-gray-500">{label}</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Weekly activity */}
        <Card>
          <CardHeader><CardTitle>Weekly Task Activity</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={ANALYTICS_WEEKLY} barSize={10}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="created"   name="Created"   fill="#6366f1" radius={[4, 4, 0, 0]} />
                <Bar dataKey="completed" name="Completed" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Priority distribution */}
        <Card>
          <CardHeader><CardTitle>Priority Distribution</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={ANALYTICS_PRIORITY}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={3}
                  dataKey="value"
                  label={({ name, value }) => `${name}: ${value}`}
                  labelLine={false}
                >
                  {ANALYTICS_PRIORITY.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Tasks by status */}
        <Card>
          <CardHeader><CardTitle>Tasks by Status</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={byStatus} layout="vertical" barSize={12}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis dataKey="name" type="category" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} width={80} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="value" name="Tasks" radius={[0, 4, 4, 0]}>
                  {byStatus.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Assignee workload */}
        <Card>
          <CardHeader><CardTitle>Assignee Workload</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-3">
            {workload.map(([name, { total, done }]) => (
              <div key={name} className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 text-xs font-semibold shrink-0">
                  {name.split(' ').map((n) => n[0]).join('')}
                </div>
                <div className="flex-1">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-gray-700 font-medium">{name}</span>
                    <span className="text-gray-400">{done}/{total}</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-1.5">
                    <div
                      className="bg-indigo-500 h-1.5 rounded-full"
                      style={{ width: `${(done / total) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Live GitHub Feed via useApi */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between border-b border-gray-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-gray-900 rounded-lg flex items-center justify-center shrink-0">
              <GitBranch className="w-4 h-4 text-white" />
            </div>
            <div>
              <CardTitle>Live: React Open Issues</CardTitle>
              <p className="text-xs text-gray-500 mt-0.5">
                External API · api.github.com/repos/facebook/react via <code className="bg-gray-100 px-1 rounded">useApi</code>
              </p>
            </div>
          </div>
          <span className="flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full font-medium border border-emerald-200">
            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
            Live
          </span>
        </CardHeader>
        <CardContent className="p-0 divide-y divide-gray-100">
          {loading && (
            <div className="flex items-center justify-center gap-2 py-10 text-gray-500 text-sm">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
              <span>Fetching issues…</span>
            </div>
          )}
          {error && (
            <div className="flex items-center justify-center gap-2 py-10 text-red-600 text-sm">
              <AlertCircle className="w-4 h-4" />
              <span>Failed to load: {error}</span>
            </div>
          )}
          {!loading && !error && issueList.length === 0 && (
            <div className="py-10 text-center text-sm text-gray-500">No open issues found.</div>
          )}
          {!loading && !error && issueList.map((issue) => {
            const safeUrl = getSafeExternalUrl(issue.html_url)
            const authorLogin = issue.user?.login ?? 'unknown'
            const labels = Array.isArray(issue.labels) ? issue.labels.slice(0, 2) : []
            return (
              <div key={issue.id} className="flex items-center gap-3 px-5 py-3.5 hover:bg-gray-50 transition-colors">
                {issue.user?.avatar_url ? (
                  <img
                    src={getSafeExternalUrl(issue.user.avatar_url)}
                    alt={authorLogin}
                    className="w-8 h-8 rounded-full border border-gray-200 shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-gray-600 text-xs font-bold shrink-0">
                    {authorLogin.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-medium text-gray-800 hover:text-indigo-600 line-clamp-1"
                  >
                    {issue.title}
                  </a>
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    <span className="text-xs text-gray-400">#{issue.number} · {authorLogin}</span>
                    {labels.map((lbl) => (
                      <span
                        key={lbl.id ?? lbl.name}
                        className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-gray-100 text-gray-700"
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: getSafeHexColor(lbl.color) }}
                        />
                        {lbl.name}
                      </span>
                    ))}
                  </div>
                </div>
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open issue #${issue.number}`}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 shrink-0"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            )
          })}
        </CardContent>
      </Card>
    </div>
  )
}
