import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Flame,
  Loader2,
  RefreshCw,
} from 'lucide-react'
import TaskCard from '@/components/TaskCard'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { StatCard } from '@/components/ui/StatCard'
import { useAuth } from '@/context/AuthContext'
import { useRealtime } from '@/context/RealtimeContext'
import { useTasks } from '@/context/TaskContext'
import type { Task } from '@/lib/mock-data'

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'U'
  )
}

export default function DashboardPage({ tasks }: { tasks: Task[] }) {
  const { isAdmin } = useAuth()
  const { onlineUsers } = useRealtime()
  const { loadingTasks, taskError, refreshTasks, updateTask, deleteTask } = useTasks()

  const total      = tasks.length
  const done       = tasks.filter((t) => t.status === 'done').length
  const inProgress = tasks.filter((t) => t.status === 'in-progress').length
  const inReview   = tasks.filter((t) => t.status === 'review').length
  const overdue    = tasks.filter((t) => t.status !== 'done' && new Date(t.dueDate) < new Date()).length
  const critical   = tasks.filter((t) => t.priority === 'critical').length

  const completionRate = total > 0 ? Math.round((done / total) * 100) : 0
  const activeRate     = total > 0 ? Math.round(((inProgress + inReview) / total) * 100) : 0

  const onlineNames = new Set(onlineUsers.map((u) => u.name.trim().toLowerCase()))

  const assigneeMap = new Map<
    string,
    { name: string; initials: string; total: number; done: number; active: number; online: boolean }
  >()
  for (const task of tasks) {
    const name = (task.assignee || 'Unassigned').trim()
    const current = assigneeMap.get(name) ?? {
      name,
      initials: task.avatarInitials || getInitials(name),
      total: 0,
      done: 0,
      active: 0,
      online: onlineNames.has(name.toLowerCase()),
    }
    current.total += 1
    if (task.status === 'done') current.done += 1
    if (task.status === 'in-progress' || task.status === 'review') current.active += 1
    assigneeMap.set(name, current)
  }
  const teamActivity = Array.from(assigneeMap.values()).slice(0, 6)

  const recentTasks  = tasks.slice(0, 4)
  const urgentTasks  = tasks.filter(
    (t) => t.status !== 'done' && (t.priority === 'critical' || t.priority === 'high'),
  ).slice(0, 4)

  const sprintMetrics = [
    { label: 'Completion rate', value: `${completionRate}%`, tone: 'text-emerald-600' },
    { label: 'Active work',     value: `${activeRate}%`,     tone: 'text-indigo-600' },
    { label: 'Overdue tasks',   value: String(overdue),      tone: overdue > 0 ? 'text-red-600' : 'text-gray-700' },
    { label: 'Critical open',   value: String(tasks.filter((t) => t.status !== 'done' && t.priority === 'critical').length), tone: critical > 0 ? 'text-amber-600' : 'text-gray-700' },
  ]

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-slate-100">Project Dashboard</h1>
          <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">
            Live overview of workspace tasks, progress, and team workload
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void refreshTasks()}
          disabled={loadingTasks}
          className="gap-1.5"
        >
          {loadingTasks ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5" />
          )}
          Refresh
        </Button>
      </div>

      {taskError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-center justify-between gap-3">
          <span>{taskError}</span>
          <Button size="sm" variant="outline" onClick={() => void refreshTasks()}>
            Retry
          </Button>
        </div>
      )}

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Completed Tasks"
          value={done}
          delta={`${completionRate}% of ${total} total`}
          deltaType="positive"
          icon={<CheckCircle2 className="w-5 h-5 text-emerald-600" />}
          iconBg="bg-emerald-50"
        />
        <StatCard
          label="In Progress"
          value={inProgress}
          delta={`${inReview} in review`}
          deltaType="neutral"
          icon={<Clock className="w-5 h-5 text-indigo-600" />}
          iconBg="bg-indigo-50"
        />
        <StatCard
          label="Overdue"
          value={overdue}
          delta={overdue > 0 ? 'Needs attention' : 'On track'}
          deltaType={overdue > 0 ? 'negative' : 'positive'}
          icon={<AlertTriangle className="w-5 h-5 text-amber-600" />}
          iconBg="bg-amber-50"
        />
        <StatCard
          label="Critical Priority"
          value={critical}
          delta={`${tasks.filter((t) => t.status !== 'done' && t.priority === 'critical').length} open`}
          deltaType={critical > 0 ? 'negative' : 'neutral'}
          icon={<Flame className="w-5 h-5 text-red-600" />}
          iconBg="bg-red-50"
        />
      </div>

      {loadingTasks && total === 0 ? (
        <div className="flex items-center justify-center py-16 text-gray-500 gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
          <span className="text-sm">Loading dashboard metrics…</span>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Recent Tasks */}
            <div className="lg:col-span-2 flex flex-col gap-3">
              <h2 className="text-sm font-semibold text-gray-700 dark:text-slate-300 uppercase tracking-wider">
                Recent Tasks
              </h2>
              {recentTasks.length === 0 ? (
                <Card>
                  <CardContent className="py-10 text-center text-sm text-gray-400 dark:text-slate-500">
                    No tasks found yet. Create a task in the Tasks tab to see live progress here.
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {recentTasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      canDelete={isAdmin}
                      onDelete={(id) => void deleteTask(id)}
                      onStatusChange={(id, status) => void updateTask(id, { status })}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Right Column: Team Workload & Sprint Health */}
            <div className="flex flex-col gap-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-semibold text-gray-700 uppercase tracking-wider">
                    Team Activity
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  {teamActivity.length === 0 ? (
                    <p className="text-xs text-gray-400 py-2">No assigned tasks yet.</p>
                  ) : (
                    teamActivity.map((member) => {
                      const pct = member.total > 0 ? Math.round((member.done / member.total) * 100) : 0
                      return (
                        <div key={member.name} className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="relative w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs font-bold shrink-0">
                              {member.initials}
                              {member.online && (
                                <span
                                  title="Online"
                                  className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white"
                                />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-gray-800 dark:text-slate-100 truncate">{member.name}</p>
                              <p className="text-xs text-gray-400 dark:text-slate-400">
                                {member.done}/{member.total} done · {member.active} active
                              </p>
                            </div>
                          </div>
                          <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 shrink-0">{pct}%</span>
                        </div>
                      )
                    })
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-semibold text-gray-700 uppercase tracking-wider">
                    Sprint Health
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-2.5">
                  <div className="w-full bg-gray-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-emerald-500 h-2 rounded-full transition-all"
                      style={{ width: `${completionRate}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {sprintMetrics.map((m) => (
                      <div key={m.label} className="rounded-lg bg-gray-50 dark:bg-slate-800/70 p-2.5">
                        <p className="text-[11px] text-gray-500 dark:text-slate-400">{m.label}</p>
                        <p className={`text-base font-bold ${m.tone}`}>{m.value}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Priority Attention */}
          {urgentTasks.length > 0 && (
            <div className="flex flex-col gap-3">
              <h2 className="text-sm font-semibold text-gray-700 dark:text-slate-300 uppercase tracking-wider">
                High &amp; Critical Attention
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {urgentTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    canDelete={isAdmin}
                    onDelete={(id) => void deleteTask(id)}
                    onStatusChange={(id, status) => void updateTask(id, { status })}
                  />
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
