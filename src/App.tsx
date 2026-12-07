import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import Navbar from '@/components/Navbar'
import NotificationToast from '@/components/NotificationToast'
import Sidebar, { type PageId } from '@/components/Sidebar'
import SystemBanner from '@/components/SystemBanner'
import { AuthProvider, useAuth } from '@/context/AuthContext'
import { RealtimeProvider } from '@/context/RealtimeContext'
import { SettingsProvider } from '@/context/SettingsContext'
import { TaskProvider, useTasks } from '@/context/TaskContext'
import ActivityChatPage from '@/pages/ActivityChatPage'
import AIChatPage from '@/pages/AIChatPage'
import AnalyticsPage from '@/pages/AnalyticsPage'
import AuthPage from '@/pages/AuthPage'
import DashboardPage from '@/pages/DashboardPage'
import SettingsPage from '@/pages/SettingsPage'
import TasksPage from '@/pages/TasksPage'
import TeamPage from '@/pages/TeamPage'

function AppContent() {
  const { isAuthenticated, loading } = useAuth()
  const { tasks, addTask } = useTasks()
  const [page, setPage] = useState<PageId>('dashboard')

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 text-gray-600 gap-2.5 font-sans">
        <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
        <span className="text-sm font-medium">Verifying session…</span>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <AuthPage />
  }

  return (
    <div className="flex flex-col h-screen bg-gray-100 font-sans antialiased">
      <SystemBanner />
      <Navbar onNavigate={setPage} />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar activePage={page} onNavigate={setPage} />
        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          {page === 'dashboard' && <DashboardPage tasks={tasks} />}
          {page === 'tasks'     && <TasksPage     tasks={tasks} onAdd={addTask} />}
          {page === 'activity'  && <ActivityChatPage />}
          {page === 'analytics' && <AnalyticsPage tasks={tasks} />}
          {page === 'ai-chat'   && <AIChatPage />}
          {page === 'team'      && <TeamPage />}
          {page === 'settings'  && <SettingsPage />}
        </main>
      </div>
      <NotificationToast onNavigate={setPage} />
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <SettingsProvider>
        <RealtimeProvider>
          <TaskProvider>
            <AppContent />
          </TaskProvider>
        </RealtimeProvider>
      </SettingsProvider>
    </AuthProvider>
  )
}
