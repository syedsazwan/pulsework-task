import { useState } from 'react'
import Navbar from '@/components/Navbar'
import Sidebar, { type PageId } from '@/components/Sidebar'
import SystemBanner from '@/components/SystemBanner'
import { MOCK_TASKS, type Task } from '@/lib/mock-data'
import AnalyticsPage from '@/pages/AnalyticsPage'
import DashboardPage from '@/pages/DashboardPage'
import SettingsPage from '@/pages/SettingsPage'
import TasksPage from '@/pages/TasksPage'
import type { TaskFormData } from '@/schemas/taskSchema'

export default function App() {
  const [tasks, setTasks] = useState<Task[]>(MOCK_TASKS)
  const [page, setPage]   = useState<PageId>('dashboard')

  function handleAdd(data: TaskFormData) {
    const newTask: Task = {
      ...data,
      id:             crypto.randomUUID(),
      avatarInitials: data.assignee.split(' ').map((n) => n[0]).join('').toUpperCase(),
      tags:           data.tags ? data.tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
      progress:       0,
    }
    setTasks((prev) => [newTask, ...prev])
  }

  return (
    <div className="flex flex-col h-screen bg-gray-100 font-sans antialiased">
      <SystemBanner />
      <Navbar onNavigate={setPage} />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar activePage={page} onNavigate={setPage} />
        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          {page === 'dashboard' && <DashboardPage tasks={tasks} />}
          {page === 'tasks'     && <TasksPage     tasks={tasks} onAdd={handleAdd} />}
          {page === 'analytics' && <AnalyticsPage tasks={tasks} />}
          {page === 'settings'  && <SettingsPage />}
        </main>
      </div>
    </div>
  )
}
