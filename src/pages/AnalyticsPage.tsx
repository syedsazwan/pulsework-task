import { CheckCircle2, Flame, Layers, Loader2, TrendingUp } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { StatCard } from '@/components/ui/StatCard'
import { useTasks } from '@/context/TaskContext'
import type { Task, TaskPriority, TaskStatus } from '@/lib/mock-data'

const STATUS_META: Array<{ status: TaskStatus; label: string }> = [
  { status: 'backlog',     label: 'Backlog' },
  { status: 'todo',        label: 'To Do' },
  { status: 'in-progress', label: 'In Progress' },
  { status: 'review',      label: 'Review' },
  { status: 'done',        label: 'Done' },
]

const PRIORITY_META: Array<{ key: TaskPriority; name: string; color: string }> = [
  { key: 'critical', name: 'Critical', color: '#ef4444' },
  { key: 'high',     name: 'High',     color: '#f97316' },
  { key: 'medium',   name: 'Medium',   color: '#f59e0b' },
  { key: 'low',      name: 'Low',      color: '#10b981' },
]

export default function AnalyticsPage({ tasks }: { tasks: Task[] }) {
  const { loadingTasks } = useTasks()

  const total          = tasks.length
  const completed      = tasks.filter((t) => t.status === 'done').length
  const critical       = tasks.filter((t) => t.priority === 'critical').length
  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0
  const avgProgress    = total > 0
    ? Math.round(tasks.reduce((sum, t) => sum + (t.progress || (t.status === 'done' ? 100 : 0)), 0) / total)
    : 0

  const statusData = STATUS_META.map((item) => {
    const matching = tasks.filter((t) => t.status === item.status)
    return {
      status: item.label,
      count: matching.length,
      critical: matching.filter((t) => t.priority === 'critical' || t.priority === 'high').length,
    }
  })

  const priorityData = PRIORITY_META.map((p) => ({
    name: p.name,
    value: tasks.filter((t) => t.priority === p.key).length,
    color: p.color,
  })).filter((item) => item.value > 0)

  const assigneeMap = new Map<string, { name: string; total: number; done: number }>()
  for (const t of tasks) {
    const name = (t.assignee || 'Unassigned').trim()
    const row = assigneeMap.get(name) ?? { name, total: 0, done: 0 }
    row.total += 1
    if (t.status === 'done') row.done += 1
    assigneeMap.set(name, row)
  }
  const workload = Array.from(assigneeMap.values()).sort((a, b) => b.total - a.total)

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-xl font-bold text-gray-900 dark:text-slate-100">Analytics &amp; Insights</h1>
        <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">
          Real-time task throughput, priority distribution, and team workload from live workspace data
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Tasks"
          value={total}
          delta={`${completed} completed`}
          deltaType="neutral"
          icon={<Layers className="w-5 h-5 text-indigo-600" />}
          iconBg="bg-indigo-50"
        />
        <StatCard
          label="Completion Rate"
          value={`${completionRate}%`}
          delta={total > 0 ? `${completed} of ${total}` : 'No tasks yet'}
          deltaType="positive"
          icon={<CheckCircle2 className="w-5 h-5 text-emerald-600" />}
          iconBg="bg-emerald-50"
        />
        <StatCard
          label="Avg Task Progress"
          value={`${avgProgress}%`}
          delta="Across active & done"
          deltaType="neutral"
          icon={<TrendingUp className="w-5 h-5 text-blue-600" />}
          iconBg="bg-blue-50"
        />
        <StatCard
          label="Critical Tasks"
          value={critical}
          delta={`${tasks.filter((t) => t.status !== 'done' && t.priority === 'critical').length} unresolved`}
          deltaType={critical > 0 ? 'negative' : 'neutral'}
          icon={<Flame className="w-5 h-5 text-red-600" />}
          iconBg="bg-red-50"
        />
      </div>

      {loadingTasks && total === 0 ? (
        <div className="flex items-center justify-center py-16 text-gray-500 gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
          <span className="text-sm">Calculating analytics…</span>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* BarChart: Tasks by Status */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-sm font-semibold text-gray-700">
                  Tasks by Workflow Stage
                </CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                {total === 0 ? (
                  <div className="h-full flex items-center justify-center text-sm text-gray-400">
                    No tasks available to chart yet.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={statusData} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="status" tick={{ fontSize: 12, fill: '#64748b' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                      <Tooltip />
                      <Bar dataKey="count" name="Total Tasks" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="critical" name="High/Critical" fill="#f97316" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            {/* PieChart: Priority Distribution */}
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-semibold text-gray-700">
                  Priority Distribution
                </CardTitle>
              </CardHeader>
              <CardContent className="h-72 flex flex-col">
                {priorityData.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center text-sm text-gray-400">
                    No priority data yet.
                  </div>
                ) : (
                  <>
                    <div className="flex-1 min-h-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={priorityData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={45}
                            outerRadius={75}
                            paddingAngle={3}
                          >
                            {priorityData.map((entry) => (
                              <Cell key={entry.name} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="flex flex-wrap justify-center gap-3 pt-2">
                      {priorityData.map((entry) => (
                        <div key={entry.name} className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-slate-300">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
                          <span>{entry.name}: {entry.value}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Assignee Workload */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold text-gray-700">
                Assignee Workload &amp; Completion
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {workload.length === 0 ? (
                <p className="text-sm text-gray-400 py-4 text-center">
                  No task assignments found yet.
                </p>
              ) : (
                workload.map((member) => {
                  const pct = member.total > 0 ? Math.round((member.done / member.total) * 100) : 0
                  return (
                    <div key={member.name} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-gray-800 dark:text-slate-100">{member.name}</span>
                        <span className="text-gray-500 dark:text-slate-400">
                          {member.done} / {member.total} done ({pct}%)
                        </span>
                      </div>
                      <div className="w-full bg-gray-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                        <div
                          className="bg-indigo-600 h-2 rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
