export type TaskPriority = 'low' | 'medium' | 'high' | 'critical'
export type TaskStatus = 'backlog' | 'todo' | 'in-progress' | 'review' | 'done'

export interface TaskAttachment {
  url: string
  publicId: string
}

export interface Task {
  id: string
  title: string
  description: string
  priority: TaskPriority
  status: TaskStatus
  assignee: string
  avatarInitials: string
  dueDate: string
  tags: string[]
  progress: number
  attachment?: TaskAttachment | null
}

export interface TeamMember {
  id: string
  name: string
  role: string
  initials: string
  tasksCompleted: number
  tasksTotal: number
  color: string
}

export const MOCK_TASKS: Task[] = [
  {
    id: '1',
    title: 'Set up CI/CD pipeline',
    description: 'Configure GitHub Actions workflows for automated testing and deployments across all environments.',
    priority: 'critical',
    status: 'in-progress',
    assignee: 'Alex Morgan',
    avatarInitials: 'AM',
    dueDate: '2025-07-10',
    tags: ['DevOps', 'Automation'],
    progress: 65,
  },
  {
    id: '2',
    title: 'Design system tokens',
    description: 'Define color, spacing, and typography tokens in Tailwind config and document in Storybook.',
    priority: 'high',
    status: 'review',
    assignee: 'Sara Chen',
    avatarInitials: 'SC',
    dueDate: '2025-07-15',
    tags: ['Design', 'Frontend'],
    progress: 90,
  },
  {
    id: '3',
    title: 'Write onboarding docs',
    description: 'Document the developer onboarding process, environment setup, and contribution guidelines.',
    priority: 'medium',
    status: 'done',
    assignee: 'Jordan Lee',
    avatarInitials: 'JL',
    dueDate: '2025-07-05',
    tags: ['Docs'],
    progress: 100,
  },
  {
    id: '4',
    title: 'API rate limiting',
    description: 'Implement token-bucket rate limiting on all public API endpoints to prevent abuse.',
    priority: 'high',
    status: 'todo',
    assignee: 'Priya Patel',
    avatarInitials: 'PP',
    dueDate: '2025-07-20',
    tags: ['Backend', 'Security'],
    progress: 0,
  },
  {
    id: '5',
    title: 'Accessibility audit',
    description: 'Run axe-core and manual keyboard navigation tests across all dashboard views.',
    priority: 'medium',
    status: 'backlog',
    assignee: 'Marcus Webb',
    avatarInitials: 'MW',
    dueDate: '2025-07-28',
    tags: ['A11y', 'QA'],
    progress: 0,
  },
  {
    id: '6',
    title: 'Database query optimisation',
    description: 'Profile slow queries in production and add appropriate indexes to reduce p99 latency.',
    priority: 'high',
    status: 'in-progress',
    assignee: 'Alex Morgan',
    avatarInitials: 'AM',
    dueDate: '2025-07-12',
    tags: ['Backend', 'Performance'],
    progress: 40,
  },
]

export const MOCK_TEAM: TeamMember[] = [
  { id: '1', name: 'Alex Morgan',  role: 'Lead Engineer',    initials: 'AM', tasksCompleted: 12, tasksTotal: 15, color: 'bg-violet-500' },
  { id: '2', name: 'Sara Chen',    role: 'UI/UX Designer',   initials: 'SC', tasksCompleted: 8,  tasksTotal: 10, color: 'bg-pink-500'   },
  { id: '3', name: 'Jordan Lee',   role: 'Technical Writer', initials: 'JL', tasksCompleted: 5,  tasksTotal: 6,  color: 'bg-amber-500'  },
  { id: '4', name: 'Priya Patel',  role: 'Backend Engineer', initials: 'PP', tasksCompleted: 3,  tasksTotal: 8,  color: 'bg-cyan-500'   },
  { id: '5', name: 'Marcus Webb',  role: 'QA Engineer',      initials: 'MW', tasksCompleted: 2,  tasksTotal: 5,  color: 'bg-emerald-500'},
]

export const ANALYTICS_WEEKLY = [
  { day: 'Mon', created: 4, completed: 2 },
  { day: 'Tue', created: 6, completed: 5 },
  { day: 'Wed', created: 3, completed: 4 },
  { day: 'Thu', created: 8, completed: 6 },
  { day: 'Fri', created: 5, completed: 7 },
  { day: 'Sat', created: 2, completed: 3 },
  { day: 'Sun', created: 1, completed: 2 },
]

export const ANALYTICS_PRIORITY = [
  { name: 'Critical', value: 1, fill: '#ef4444' },
  { name: 'High',     value: 3, fill: '#f97316' },
  { name: 'Medium',   value: 2, fill: '#eab308' },
  { name: 'Low',      value: 0, fill: '#22c55e' },
]
