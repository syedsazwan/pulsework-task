import { useState } from 'react'
import Navbar from './components/Navbar'
import Sidebar from './components/Sidebar'
import SystemBanner from './components/SystemBanner'
import TaskCard, { type Task } from './components/TaskCard'
import TaskCreationForm from './components/TaskCreationForm'
import type { TaskFormData } from './schemas/taskSchema'

const SEED_TASKS: Task[] = [
  { id: '1', title: 'Set up CI/CD pipeline', description: 'Configure GitHub Actions for automated deployments.', priority: 'high', status: 'in-progress', assignee: 'Alex', dueDate: '2025-07-10' },
  { id: '2', title: 'Design system tokens', description: 'Define color, spacing, and typography tokens in Tailwind config.', priority: 'medium', status: 'todo', assignee: 'Sara', dueDate: '2025-07-15' },
  { id: '3', title: 'Write onboarding docs', description: 'Document the developer onboarding process for new team members.', priority: 'low', status: 'done', assignee: 'Jordan', dueDate: '2025-07-05' },
]

export default function App() {
  const [tasks, setTasks] = useState<Task[]>(SEED_TASKS)
  const [showForm, setShowForm] = useState(false)

  function handleCreate(data: TaskFormData) {
    setTasks((prev) => [...prev, { ...data, id: crypto.randomUUID() }])
    setShowForm(false)
  }

  return (
    <div className="flex flex-col h-screen bg-gray-100 font-sans">
      <SystemBanner />
      <Navbar />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-y-auto p-6">
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-xl font-bold text-gray-800">Tasks</h1>
            <button
              onClick={() => setShowForm(true)}
              className="px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 transition-colors"
            >
              + New Task
            </button>
          </div>

          {showForm && (
            <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6 shadow-sm">
              <h2 className="font-semibold text-gray-700 mb-4">Create New Task</h2>
              <TaskCreationForm onSubmit={handleCreate} onCancel={() => setShowForm(false)} />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {tasks.map((task) => <TaskCard key={task.id} task={task} />)}
          </div>
        </main>
      </div>
    </div>
  )
}
