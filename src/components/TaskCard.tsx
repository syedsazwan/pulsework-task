import { Calendar, Eye, Paperclip, Pencil, Tag, Trash2, User } from 'lucide-react'
import AISummarizer from '@/components/AISummarizer'
import { Badge, type BadgeProps } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import type { Task, TaskPriority, TaskStatus } from '@/lib/mock-data'

export type { Task }

const PRIORITY_VARIANT: Record<TaskPriority, BadgeProps['variant']> = {
  critical: 'critical',
  high: 'high',
  medium: 'medium',
  low: 'low',
}

const STATUS_VARIANT: Record<TaskStatus, BadgeProps['variant']> = {
  backlog: 'backlog',
  todo: 'todo',
  'in-progress': 'in-progress',
  review: 'review',
  done: 'done',
}

const STATUS_LABEL: Record<TaskStatus, string> = {
  backlog: 'Backlog',
  todo: 'To Do',
  'in-progress': 'In Progress',
  review: 'Review',
  done: 'Done',
}

interface TaskCardProps {
  task: Task
  canDelete?: boolean
  onDelete?: (id: string) => void
  onStatusChange?: (id: string, nextStatus: TaskStatus) => void
  onEdit?: (task: Task) => void
  onView?: (task: Task) => void
}

const NEXT_STATUS: Record<TaskStatus, TaskStatus> = {
  backlog: 'todo',
  todo: 'in-progress',
  'in-progress': 'review',
  review: 'done',
  done: 'todo',
}

export default function TaskCard({
  task,
  canDelete = false,
  onDelete,
  onStatusChange,
  onEdit,
  onView,
}: TaskCardProps) {
  const isOverdue = task.status !== 'done' && new Date(task.dueDate) < new Date()

  return (
    <Card className="flex flex-col h-full hover:shadow-md transition-shadow overflow-hidden">
      <CardHeader className="p-4 pb-2.5 gap-2">
        {/* Top row: Priority + Action icons */}
        <div className="flex items-center justify-between gap-2">
          <Badge variant={PRIORITY_VARIANT[task.priority]} className="capitalize">
            {task.priority}
          </Badge>
          <div className="flex items-center gap-0.5 shrink-0">
            {onView && (
              <button
                type="button"
                onClick={() => onView(task)}
                aria-label={`View ${task.title}`}
                title="View task details"
                className="p-1.5 rounded-md text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:text-slate-400 dark:hover:text-indigo-400 dark:hover:bg-indigo-950/50 transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
              </button>
            )}
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(task)}
                aria-label={`Edit ${task.title}`}
                title="Edit task"
                className="p-1.5 rounded-md text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:text-slate-400 dark:hover:text-indigo-400 dark:hover:bg-indigo-950/50 transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
            {canDelete && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(task.id)}
                aria-label={`Delete ${task.title}`}
                title="Delete task (Admin)"
                className="p-1.5 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Full-width Title & Description */}
        <div className="min-w-0">
          <CardTitle className="line-clamp-2 leading-snug break-words">{task.title}</CardTitle>
          <p className="text-xs text-gray-500 dark:text-slate-400 line-clamp-2 break-words mt-1">
            {task.description}
          </p>
        </div>
      </CardHeader>

      <CardContent className="p-4 pt-0 flex-1 flex flex-col gap-3">
        {/* Attachment thumbnail */}
        {task.attachment?.url && (
          <a
            href={task.attachment.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group relative block overflow-hidden rounded-lg border border-gray-200 dark:border-slate-700"
          >
            <img
              src={task.attachment.url}
              alt="Task attachment"
              className="w-full h-28 object-cover transition-transform duration-200 group-hover:scale-105"
            />
            <span className="absolute bottom-1.5 right-1.5 flex items-center gap-1 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] text-white backdrop-blur-sm">
              <Paperclip className="w-2.5 h-2.5" />
              View
            </span>
          </a>
        )}

        {/* Progress bar */}
        {task.progress > 0 && (
          <div>
            <div className="flex justify-between text-xs text-gray-400 dark:text-slate-400 mb-1">
              <span>Progress</span>
              <span>{task.progress}%</span>
            </div>
            <div className="w-full bg-gray-100 dark:bg-slate-800 rounded-full h-1.5">
              <div
                className="bg-indigo-500 h-1.5 rounded-full transition-all"
                style={{ width: `${task.progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Tags */}
        {task.tags.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <Tag className="w-3 h-3 text-gray-400 dark:text-slate-500 shrink-0" />
            {task.tags.map((tag) => (
              <Badge key={tag} variant="outline" className="text-[11px] px-2 py-0">
                {tag}
              </Badge>
            ))}
          </div>
        )}

        {/* Footer + AI Summary pushed cleanly to bottom */}
        <div className="mt-auto flex flex-col gap-2 pt-2.5 border-t border-gray-100 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            {onStatusChange ? (
              <button
                type="button"
                onClick={() => onStatusChange(task.id, NEXT_STATUS[task.status] ?? 'todo')}
                title="Click to advance status"
                className="cursor-pointer transition-transform hover:scale-[1.03] shrink-0"
              >
                <Badge variant={STATUS_VARIANT[task.status]}>{STATUS_LABEL[task.status]}</Badge>
              </button>
            ) : (
              <Badge variant={STATUS_VARIANT[task.status]} className="shrink-0">
                {STATUS_LABEL[task.status]}
              </Badge>
            )}

            <div className="flex items-center gap-2.5 text-xs text-gray-400 dark:text-slate-400 min-w-0">
              <span className="flex items-center gap-1 min-w-0" title={task.assignee}>
                <User className="w-3 h-3 shrink-0" />
                <span className="truncate max-w-[72px]">{task.assignee.split(' ')[0]}</span>
              </span>
              <span
                className={`flex items-center gap-1 whitespace-nowrap shrink-0 ${
                  isOverdue ? 'text-red-500 dark:text-red-400 font-medium' : ''
                }`}
              >
                <Calendar className="w-3 h-3 shrink-0" />
                {task.dueDate}
              </span>
            </div>
          </div>

          <AISummarizer task={task} />
        </div>
      </CardContent>
    </Card>
  )
}
