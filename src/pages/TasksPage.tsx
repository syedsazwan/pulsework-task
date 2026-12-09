import {
  Calendar,
  Inbox,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Tag,
  User,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import TaskCard from '@/components/TaskCard'
import TaskCreationForm from '@/components/TaskCreationForm'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { useAuth } from '@/context/AuthContext'
import { useTasks } from '@/context/TaskContext'
import type { Task, TaskPriority, TaskStatus } from '@/lib/mock-data'
import type { TaskFormData } from '@/schemas/taskSchema'

const COLUMNS: { status: TaskStatus; label: string; dot: string }[] = [
  { status: 'backlog',     label: 'Backlog',     dot: 'bg-slate-400' },
  { status: 'todo',        label: 'To Do',       dot: 'bg-blue-500' },
  { status: 'in-progress', label: 'In Progress', dot: 'bg-indigo-500' },
  { status: 'review',      label: 'Review',      dot: 'bg-purple-500' },
  { status: 'done',        label: 'Done',        dot: 'bg-emerald-500' },
]

const PRIORITY_RANK: Record<TaskPriority, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
}

interface TasksPageProps {
  tasks: Task[]
  onAdd: (data: TaskFormData) => Promise<void> | void
  externalSearch?: string
  onExternalSearchChange?: (query: string) => void
}

export default function TasksPage({
  tasks,
  onAdd,
  externalSearch = '',
  onExternalSearchChange,
}: TasksPageProps) {
  const { isAdmin } = useAuth()
  const {
    loadingTasks,
    taskError,
    clearTaskError,
    setTaskError,
    refreshTasks,
    updateTask,
    deleteTask,
  } = useTasks()

  const [search, setSearch]                 = useState(externalSearch)
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all')
  const [statusFilter, setStatusFilter]     = useState<'all' | TaskStatus>('all')
  const [sortBy, setSortBy]                 = useState<'dueDate' | 'priority' | 'title'>('dueDate')
  const [showForm, setShowForm]             = useState(false)
  const [editingTask, setEditingTask]       = useState<Task | null>(null)
  const [viewingTask, setViewingTask]       = useState<Task | null>(null)

  useEffect(() => {
    setSearch(externalSearch)
  }, [externalSearch])

  function handleSearchChange(val: string) {
    setSearch(val)
    onExternalSearchChange?.(val)
  }

  const filtered = tasks
    .filter((t) => {
      const q = search.trim().toLowerCase()
      const matchesSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.assignee.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.toLowerCase().includes(q))
      const matchesPriority = priorityFilter === 'all' || t.priority === priorityFilter
      const matchesStatus   = statusFilter === 'all' || t.status === statusFilter
      return matchesSearch && matchesPriority && matchesStatus
    })
    .sort((a, b) => {
      if (sortBy === 'priority') return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
      if (sortBy === 'title') return a.title.localeCompare(b.title)
      return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
    })

  async function handleCreate(data: TaskFormData) {
    try {
      await onAdd(data)
      setShowForm(false)
    } catch (err) {
      setTaskError(err instanceof Error ? err.message : 'Failed to create task')
    }
  }

  async function handleEditSubmit(data: TaskFormData) {
    if (!editingTask) return
    try {
      const tags = data.tags
        ? data.tags.split(',').map((t) => t.trim()).filter(Boolean)
        : []
      await updateTask(editingTask.id, {
        title: data.title,
        description: data.description,
        priority: data.priority,
        status: data.status,
        assignee: data.assignee,
        dueDate: data.dueDate,
        tags,
        attachment: data.attachment ?? null,
      })
      setEditingTask(null)
    } catch (err) {
      setTaskError(err instanceof Error ? err.message : 'Failed to update task')
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteTask(id)
      if (viewingTask?.id === id) setViewingTask(null)
    } catch (err) {
      setTaskError(err instanceof Error ? err.message : 'Only Admins can delete tasks')
    }
  }

  async function handleStatusChange(id: string, status: TaskStatus) {
    try {
      const updated = await updateTask(id, { status })
      if (updated && viewingTask?.id === id) setViewingTask(updated)
    } catch (err) {
      setTaskError(err instanceof Error ? err.message : 'Failed to update task status')
    }
  }

  const visibleColumns =
    statusFilter === 'all'
      ? COLUMNS
      : COLUMNS.filter((col) => col.status === statusFilter)
  const isSingleColumn = visibleColumns.length === 1

  return (
    <div className="flex flex-col gap-5 w-full">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-slate-100">Tasks</h1>
          <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">
            {filtered.length} of {tasks.length} tasks shown
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="md"
            onClick={() => void refreshTasks()}
            disabled={loadingTasks}
            className="gap-1.5"
          >
            {loadingTasks ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            Refresh
          </Button>
          <Button size="md" onClick={() => setShowForm(true)} className="gap-1.5">
            <Plus className="w-4 h-4" />
            New Task
          </Button>
        </div>
      </div>

      {/* Filters & Sort Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
        <div className="relative flex-1 min-w-0 lg:max-w-sm">
          <Search className="w-4 h-4 text-gray-400 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search title, description, assignee, tag…"
            className="pl-9"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 lg:flex lg:items-center">
          <Select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
            className="w-full lg:w-36"
            aria-label="Filter by priority"
          >
            <option value="all">All Priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </Select>

          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | TaskStatus)}
            className="w-full lg:w-36"
            aria-label="Filter by status"
          >
            <option value="all">All Statuses</option>
            <option value="backlog">Backlog</option>
            <option value="todo">To Do</option>
            <option value="in-progress">In Progress</option>
            <option value="review">Review</option>
            <option value="done">Done</option>
          </Select>

          <Select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'dueDate' | 'priority' | 'title')}
            className="w-full lg:w-40"
            aria-label="Sort tasks"
          >
            <option value="dueDate">Sort: Due Date</option>
            <option value="priority">Sort: Priority</option>
            <option value="title">Sort: Title (A–Z)</option>
          </Select>
        </div>
      </div>

      {taskError && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
          <span>{taskError}</span>
          <button type="button" onClick={clearTaskError} className="font-semibold hover:underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Create Task Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <Card className="w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl">
            <CardContent className="p-6">
              <TaskCreationForm
                onSubmit={(data) => void handleCreate(data)}
                onCancel={() => setShowForm(false)}
              />
            </CardContent>
          </Card>
        </div>
      )}

      {/* Edit Task Modal */}
      {editingTask && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <Card className="w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl">
            <CardContent className="p-6">
              <TaskCreationForm
                key={editingTask.id}
                initialTask={editingTask}
                onSubmit={(data) => void handleEditSubmit(data)}
                onCancel={() => setEditingTask(null)}
              />
            </CardContent>
          </Card>
        </div>
      )}

      {/* View Task Details Modal */}
      {viewingTask && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <Card className="w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl">
            <CardContent className="p-6 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1.5">
                    <Badge variant={viewingTask.priority} className="capitalize">{viewingTask.priority}</Badge>
                    <Badge variant={viewingTask.status}>{viewingTask.status}</Badge>
                  </div>
                  <h2 className="text-lg font-bold text-gray-900 dark:text-slate-100 break-words">
                    {viewingTask.title}
                  </h2>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setViewingTask(null)}
                  aria-label="Close task details"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>

              <p className="text-sm text-gray-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed break-words">
                {viewingTask.description}
              </p>

              {viewingTask.attachment?.url && (
                <a
                  href={viewingTask.attachment.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded-lg border border-gray-200 dark:border-slate-700 overflow-hidden"
                >
                  <img
                    src={viewingTask.attachment.url}
                    alt="Task attachment"
                    className="w-full max-h-56 object-cover"
                  />
                </a>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-gray-600 dark:text-slate-300 bg-gray-50 dark:bg-slate-800/70 rounded-lg p-3">
                <div className="flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  <span className="truncate">Assignee: <strong>{viewingTask.assignee}</strong></span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  <span>Due: <strong>{viewingTask.dueDate}</strong></span>
                </div>
              </div>

              {viewingTask.tags.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <Tag className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  {viewingTask.tags.map((tag) => (
                    <Badge key={tag} variant="outline">{tag}</Badge>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-slate-800">
                <Button
                  variant="outline"
                  onClick={() => {
                    setEditingTask(viewingTask)
                    setViewingTask(null)
                  }}
                >
                  Edit Task
                </Button>
                <Button onClick={() => setViewingTask(null)}>Close</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Kanban Board */}
      {loadingTasks && tasks.length === 0 ? (
        <div className="flex items-center justify-center py-16 text-gray-500 dark:text-slate-400 gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-indigo-600 dark:text-indigo-400" />
          <span className="text-sm">Loading tasks…</span>
        </div>
      ) : (
        <div
          className={
            isSingleColumn
              ? 'w-full'
              : 'flex gap-4 overflow-x-auto pb-4 snap-x snap-mandatory items-stretch'
          }
        >
          {visibleColumns.map((col) => {
            const colTasks = filtered.filter((t) => t.status === col.status)
            return (
              <section
                key={col.status}
                aria-label={col.label}
                className={
                  isSingleColumn
                    ? 'bg-gray-100/70 dark:bg-slate-900/60 border border-gray-200/80 dark:border-slate-800 rounded-xl p-4 flex flex-col gap-4'
                    : 'flex-1 min-w-[268px] sm:min-w-[280px] snap-start bg-gray-100/70 dark:bg-slate-900/60 border border-gray-200/80 dark:border-slate-800 rounded-xl p-3 flex flex-col gap-3 min-h-[420px]'
                }
              >
                {/* Column Header */}
                <div className="flex items-center justify-between px-1 pb-1 border-b border-gray-200/60 dark:border-slate-800">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${col.dot}`} />
                    <span className="text-xs font-semibold text-gray-700 dark:text-slate-300 uppercase tracking-wider truncate">
                      {col.label}
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-gray-500 dark:text-slate-300 bg-white dark:bg-slate-800 px-2 py-0.5 rounded-full border border-gray-200 dark:border-slate-700 shrink-0">
                    {colTasks.length}
                  </span>
                </div>

                {/* Column Body */}
                {colTasks.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center rounded-lg border border-dashed border-gray-200 dark:border-slate-800 py-10 px-4 text-center">
                    <Inbox className="w-5 h-5 text-gray-300 dark:text-slate-600 mb-1.5" />
                    <p className="text-xs font-medium text-gray-400 dark:text-slate-500">
                      No tasks in {col.label}
                    </p>
                  </div>
                ) : (
                  <div
                    className={
                      isSingleColumn
                        ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4'
                        : 'flex flex-col gap-3'
                    }
                  >
                    {colTasks.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        canDelete={isAdmin}
                        onDelete={(id) => void handleDelete(id)}
                        onStatusChange={(id, status) => void handleStatusChange(id, status)}
                        onEdit={setEditingTask}
                        onView={setViewingTask}
                      />
                    ))}
                  </div>
                )}
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
