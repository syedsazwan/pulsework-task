import { AlertCircle, Filter, Plus, Search, X } from 'lucide-react'
import { useState } from 'react'
import TaskCard from '@/components/TaskCard'
import TaskCreationForm from '@/components/TaskCreationForm'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { useAuth } from '@/context/AuthContext'
import { useTasks } from '@/context/TaskContext'
import type { Task, TaskPriority, TaskStatus } from '@/lib/mock-data'
import type { TaskFormData } from '@/schemas/taskSchema'

const STATUS_COLS: { status: TaskStatus; label: string; color: string }[] = [
  { status: 'backlog',     label: 'Backlog',     color: 'bg-gray-400'    },
  { status: 'todo',        label: 'To Do',       color: 'bg-slate-500'   },
  { status: 'in-progress', label: 'In Progress', color: 'bg-blue-500'    },
  { status: 'review',      label: 'Review',      color: 'bg-purple-500'  },
  { status: 'done',        label: 'Done',        color: 'bg-emerald-500' },
]

const PRIORITIES: ('all' | TaskPriority)[] = ['all', 'critical', 'high', 'medium', 'low']

interface TasksPageProps {
  tasks: Task[]
  onAdd: (data: TaskFormData) => Promise<void> | void
}

export default function TasksPage({ tasks, onAdd }: TasksPageProps) {
  const { isAdmin } = useAuth()
  const { updateTask, deleteTask, taskError, clearTaskError, setTaskError } = useTasks()
  const [showForm, setShowForm]     = useState(false)
  const [search, setSearch]         = useState('')
  const [filterPriority, setFilter] = useState<'all' | TaskPriority>('all')

  async function handleCreate(data: TaskFormData) {
    try {
      await onAdd(data)
      setShowForm(false)
    } catch (err: unknown) {
      setTaskError(err instanceof Error ? err.message : 'Failed to create task')
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteTask(id)
    } catch (err: unknown) {
      setTaskError(err instanceof Error ? err.message : 'Failed to delete task')
    }
  }

  async function handleStatusChange(id: string, nextStatus: TaskStatus) {
    try {
      await updateTask(id, { status: nextStatus })
    } catch (err: unknown) {
      setTaskError(err instanceof Error ? err.message : 'Failed to update task status')
    }
  }

  const filtered = tasks.filter((t) => {
    const matchSearch =
      t.title.toLowerCase().includes(search.toLowerCase()) ||
      t.assignee.toLowerCase().includes(search.toLowerCase())
    const matchPriority = filterPriority === 'all' || t.priority === filterPriority
    return matchSearch && matchPriority
  })

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Tasks</h1>
          <p className="text-sm text-gray-500 mt-0.5">{tasks.length} tasks across all statuses</p>
        </div>
        <Button onClick={() => setShowForm(true)}>
          <Plus className="w-4 h-4" /> New Task
        </Button>
      </div>

      {/* Task creation form */}
      {showForm && (
        <Card>
          <CardContent className="pt-5">
            <TaskCreationForm onSubmit={handleCreate} onCancel={() => setShowForm(false)} />
          </CardContent>
        </Card>
      )}

      {/* Error banner */}
      {taskError && (
        <div className="flex items-center justify-between gap-3 bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-2.5 text-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{taskError}</span>
          </div>
          <button type="button" onClick={clearTaskError} className="text-red-500 hover:text-red-700 cursor-pointer" aria-label="Dismiss error">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 h-9 flex-1 max-w-sm">
          <Search className="w-4 h-4 text-gray-400 shrink-0" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks or assignees…"
            className="bg-transparent text-sm text-gray-700 placeholder:text-gray-400 focus:outline-none w-full"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Filter className="w-4 h-4 text-gray-400" />
          {PRIORITIES.map((p) => (
            <Button
              key={p}
              variant={filterPriority === p ? 'default' : 'outline'}
              size="sm"
              onClick={() => setFilter(p)}
              className="capitalize"
            >
              {p}
            </Button>
          ))}
        </div>
      </div>

      {/* Kanban columns */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {STATUS_COLS.map(({ status, label, color }) => {
          const col = filtered.filter((t) => t.status === status)
          return (
            <div key={status} className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${color}`} />
                <span className="text-xs font-semibold text-gray-600 uppercase tracking-wide">{label}</span>
                <span className="ml-auto text-xs text-gray-400 bg-gray-100 rounded-full px-2 py-0.5">
                  {col.length}
                </span>
              </div>
              <div className="flex flex-col gap-2">
                {col.length === 0 ? (
                  <div className="rounded-xl border-2 border-dashed border-gray-200 p-4 text-center text-xs text-gray-400">
                    No tasks
                  </div>
                ) : (
                  col.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      canDelete={isAdmin}
                      onDelete={(id) => void handleDelete(id)}
                      onStatusChange={(id, nextStatus) => void handleStatusChange(id, nextStatus)}
                    />
                  ))
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
