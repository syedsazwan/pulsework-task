import { useState } from 'react'
import Navbar from '@/components/Navbar'
import Sidebar, { type PageId } from '@/components/Sidebar'
import SystemBanner from '@/components/SystemBanner'
import { SettingsProvider } from '@/context/SettingsContext'
import { TaskProvider, useTasks } from '@/context/TaskContext'
import AnalyticsPage from '@/pages/AnalyticsPage'
import DashboardPage from '@/pages/DashboardPage'
import SettingsPage from '@/pages/SettingsPage'
import TasksPage from '@/pages/TasksPage'

function AppContent() {
  const { tasks, addTask } = useTasks()
  const [page, setPage] = useState<PageId>('dashboard')

  return (
    <div className="flex flex-col h-screen bg-gray-100 font-sans antialiased">
      <SystemBanner />
      <Navbar onNavigate={setPage} />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar activePage={page} onNavigate={setPage} />
        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          {page === 'dashboard' && <DashboardPage tasks={tasks} />}
          {page === 'tasks'     && <TasksPage     tasks={tasks} onAdd={addTask} />}
          {page === 'analytics' && <AnalyticsPage tasks={tasks} />}
          {page === 'settings'  && <SettingsPage />}
        </main>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <SettingsProvider>
      <TaskProvider>
        <AppContent />
      </TaskProvider>
    </SettingsProvider>
  )
}
