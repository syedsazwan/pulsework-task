import { AlertCircle, CheckCircle2, Clock, TrendingUp, Users, Zap, type LucideIcon } from 'lucide-react'
import TaskCard from '@/components/TaskCard'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { MOCK_TEAM, type Task } from '@/lib/mock-data'

interface StatCardProps {
  label: string
  value: number
  icon: LucideIcon
  delta?: string
  color: string
}

function StatCard({ label, value, icon: Icon, delta, color }: StatCardProps) {
  return (
    <Card>
      <CardContent className="pt-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs text-gray-500 mb-1">{label}</p>
            <p className="text-2xl font-bold text-gray-900">{value}</p>
            {delta && <p className="text-xs text-emerald-600 mt-1">{delta}</p>}
          </div>
          <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${color}`}>
            <Icon className="w-4 h-4 text-white" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default function DashboardPage({ tasks }: { tasks: Task[] }) {
  const done       = tasks.filter((t) => t.status === 'done').length
  const inProgress = tasks.filter((t) => t.status === 'in-progress').length
  const overdue    = tasks.filter((t) => t.status !== 'done' && new Date(t.dueDate) < new Date()).length
  const critical   = tasks.filter((t) => t.priority === 'critical').length

  const recentTasks = [...tasks]
    .sort((a, b) => new Date(b.dueDate).getTime() - new Date(a.dueDate).getTime())
    .slice(0, 4)

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-sm text-gray-500 mt-0.5">Welcome back — here&apos;s what&apos;s happening today.</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Completed"   value={done}       icon={CheckCircle2} delta="+2 this week" color="bg-emerald-500" />
        <StatCard label="In Progress" value={inProgress} icon={Clock}                             color="bg-blue-500"    />
        <StatCard label="Overdue"     value={overdue}    icon={AlertCircle}                        color="bg-red-500"     />
        <StatCard label="Critical"    value={critical}   icon={Zap}                                color="bg-orange-500"  />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Recent tasks */}
        <div className="lg:col-span-2 flex flex-col gap-3">
          <h2 className="font-semibold text-gray-800 text-sm">Recent Tasks</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {recentTasks.map((task) => (
              <TaskCard key={task.id} task={task} />
            ))}
          </div>
        </div>

        {/* Right column */}
        <div className="flex flex-col gap-4">
          {/* Team activity */}
          <div>
            <h2 className="font-semibold text-gray-800 text-sm flex items-center gap-2 mb-3">
              <Users className="w-4 h-4 text-gray-400" /> Team Activity
            </h2>
            <Card>
              <CardContent className="pt-5 flex flex-col gap-4">
                {MOCK_TEAM.map((member) => (
                  <div key={member.id} className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full ${member.color} flex items-center justify-center text-white text-xs font-semibold shrink-0`}>
                      {member.initials}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-xs font-medium text-gray-800 truncate">{member.name}</p>
                        <span className="text-xs text-gray-400">{member.tasksCompleted}/{member.tasksTotal}</span>
                      </div>
                      <div className="w-full bg-gray-100 rounded-full h-1.5">
                        <div
                          className="bg-indigo-500 h-1.5 rounded-full"
                          style={{ width: `${(member.tasksCompleted / member.tasksTotal) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Sprint health */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-indigo-500" /> Sprint Health
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {[
                { label: 'Velocity',  value: '87%', color: 'text-emerald-600' },
                { label: 'Burn rate', value: '72%', color: 'text-blue-600'    },
                { label: 'Blockers',  value: '2',   color: 'text-red-600'     },
              ].map(({ label, value, color }) => (
                <div key={label} className="flex justify-between text-sm">
                  <span className="text-gray-500">{label}</span>
                  <span className={`font-semibold ${color}`}>{value}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* All tasks */}
      <div>
        <h2 className="font-semibold text-gray-800 text-sm mb-3">All Tasks</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {tasks.map((task) => (
            <TaskCard key={task.id} task={task} />
          ))}
        </div>
      </div>
    </div>
  )
}
