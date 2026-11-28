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
import { ANALYTICS_PRIORITY, ANALYTICS_WEEKLY, type Task } from '@/lib/mock-data'

export default function AnalyticsPage({ tasks }: { tasks: Task[] }) {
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
        <p className="text-sm text-gray-500 mt-0.5">Sprint performance and task distribution.</p>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Tasks',     value: tasks.length    },
          { label: 'Avg Progress',    value: `${avgProgress}%`    },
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
    </div>
  )
}
