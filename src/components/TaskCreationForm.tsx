import { zodResolver } from '@hookform/resolvers/zod'
import { X } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import FileUpload from '@/components/FileUpload'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import type { Task, TaskAttachment } from '@/lib/mock-data'
import { taskSchema, type TaskFormData } from '@/schemas/taskSchema'

interface TaskCreationFormProps {
  onSubmit: (data: TaskFormData) => void
  onCancel: () => void
  initialTask?: Task | null
}

function toDateInputValue(dueDate?: string): string {
  if (!dueDate) return ''
  if (/^\d{4}-\d{2}-\d{2}/.test(dueDate)) return dueDate.slice(0, 10)
  const parsed = new Date(dueDate)
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString().slice(0, 10)
}

export default function TaskCreationForm({ onSubmit, onCancel, initialTask }: TaskCreationFormProps) {
  const [attachment, setAttachment] = useState<TaskAttachment | null>(initialTask?.attachment ?? null)
  const isEditing = Boolean(initialTask)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<TaskFormData>({
    resolver: zodResolver(taskSchema),
    defaultValues: initialTask
      ? {
          title: initialTask.title,
          description: initialTask.description,
          priority: initialTask.priority,
          status: initialTask.status,
          assignee: initialTask.assignee,
          dueDate: toDateInputValue(initialTask.dueDate),
          tags: Array.isArray(initialTask.tags) ? initialTask.tags.join(', ') : '',
        }
      : undefined,
  })

  function handleCreate(data: TaskFormData) {
    onSubmit({ ...data, attachment: attachment ?? null })
  }

  return (
    <form onSubmit={handleSubmit(handleCreate)} className="flex flex-col gap-4">
      <div className="flex items-center justify-between mb-1">
        <h2 className="font-semibold text-gray-800">{isEditing ? 'Edit Task' : 'Create New Task'}</h2>
        <Button type="button" variant="ghost" size="icon" onClick={onCancel} aria-label="Close form">
          <X className="w-4 h-4" />
        </Button>
      </div>

      <Input
        label="Title"
        placeholder="e.g. Implement OAuth2 login"
        error={errors.title?.message}
        {...register('title')}
      />

      <Textarea
        label="Description"
        placeholder="Describe the task in detail…"
        rows={3}
        error={errors.description?.message}
        {...register('description')}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Select label="Priority" error={errors.priority?.message} {...register('priority')}>
          <option value="">Select priority</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="critical">Critical</option>
        </Select>

        <Select label="Status" error={errors.status?.message} {...register('status')}>
          <option value="">Select status</option>
          <option value="backlog">Backlog</option>
          <option value="todo">To Do</option>
          <option value="in-progress">In Progress</option>
          <option value="review">Review</option>
          <option value="done">Done</option>
        </Select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          label="Assignee"
          placeholder="e.g. Alex Morgan"
          error={errors.assignee?.message}
          {...register('assignee')}
        />
        <Input
          label="Due Date"
          type="date"
          error={errors.dueDate?.message}
          {...register('dueDate')}
        />
      </div>

      <Input
        label="Tags (comma-separated)"
        placeholder="e.g. Frontend, Security, API"
        error={errors.tags?.message}
        {...register('tags')}
      />

      <FileUpload value={attachment} onChange={setAttachment} />

      <div className="flex gap-3 justify-end pt-2 border-t border-gray-100">
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : isEditing ? 'Save Changes' : 'Create Task'}
        </Button>
      </div>
    </form>
  )
}
