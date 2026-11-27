import { z } from 'zod'

export const taskSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters').max(100),
  description: z.string().min(10, 'Description must be at least 10 characters').max(500),
  priority: z.enum(['low', 'medium', 'high'], { message: 'Select a priority' }),
  status: z.enum(['todo', 'in-progress', 'done'], { message: 'Select a status' }),
  assignee: z.string().min(2, 'Assignee name required'),
  dueDate: z.string().refine((d) => !isNaN(Date.parse(d)), { message: 'Valid due date required' }),
})

export type TaskFormData = z.infer<typeof taskSchema>
