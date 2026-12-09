import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import Navbar from '@/components/Navbar'
import NotificationToast from '@/components/NotificationToast'
import Sidebar, { type PageId } from '@/components/Sidebar'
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
  const [globalSearch, setGlobalSearch] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 dark:bg-slate-950 text-gray-600 dark:text-slate-300 gap-2.5 font-sans">
        <Loader2 className="w-5 h-5 animate-spin text-indigo-600 dark:text-indigo-400" />
        <span className="text-sm font-medium">Verifying session…</span>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <AuthPage />
  }

  function handleNavigate(nextPage: PageId) {
    setPage(nextPage)
    setMobileMenuOpen(false)
  }

  return (
    <div className="flex flex-col h-screen bg-gray-50 dark:bg-slate-950 text-gray-900 dark:text-slate-100 font-sans antialiased overflow-hidden">
      <Navbar
        onNavigate={handleNavigate}
        searchQuery={globalSearch}
        onSearchChange={setGlobalSearch}
        onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)}
      />
      <div className="relative flex flex-1 overflow-hidden">
        <Sidebar
          activePage={page}
          onNavigate={handleNavigate}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto w-full h-full">
            {page === 'dashboard' && <DashboardPage tasks={tasks} />}
            {page === 'tasks'     && (
              <TasksPage
                tasks={tasks}
                onAdd={addTask}
                externalSearch={globalSearch}
                onExternalSearchChange={setGlobalSearch}
              />
            )}
            {page === 'activity'  && <ActivityChatPage />}
            {page === 'analytics' && <AnalyticsPage tasks={tasks} />}
            {page === 'ai-chat'   && <AIChatPage />}
            {page === 'team'      && <TeamPage />}
            {page === 'settings'  && <SettingsPage />}
          </div>
        </main>
      </div>
      <NotificationToast onNavigate={handleNavigate} />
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
