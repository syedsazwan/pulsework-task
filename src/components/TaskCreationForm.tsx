import { zodResolver } from '@hookform/resolvers/zod'
import { X } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { taskSchema, type TaskFormData } from '@/schemas/taskSchema'

interface TaskCreationFormProps {
  onSubmit: (data: TaskFormData) => void
  onCancel: () => void
}

export default function TaskCreationForm({ onSubmit, onCancel }: TaskCreationFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<TaskFormData>({ resolver: zodResolver(taskSchema) })

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
      <div className="flex items-center justify-between mb-1">
        <h2 className="font-semibold text-gray-800">Create New Task</h2>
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

      <div className="flex gap-3 justify-end pt-2 border-t border-gray-100">
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Creating…' : 'Create Task'}
        </Button>
      </div>
    </form>
  )
}
