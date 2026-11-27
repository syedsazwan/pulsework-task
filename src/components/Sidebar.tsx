const links = [
  { label: 'Dashboard', icon: '🏠' },
  { label: 'Tasks', icon: '✅' },
  { label: 'Documents', icon: '📄' },
  { label: 'Team', icon: '👥' },
  { label: 'Settings', icon: '⚙️' },
]

export default function Sidebar() {
  return (
    <aside className="w-56 bg-gray-50 border-r border-gray-200 flex flex-col py-4 shrink-0">
      <nav className="flex flex-col gap-1 px-3">
        {links.map(({ label, icon }) => (
          <button
            key={label}
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-700 hover:bg-indigo-50 hover:text-indigo-700 transition-colors text-left"
          >
            <span>{icon}</span>
            {label}
          </button>
        ))}
      </nav>
    </aside>
  )
}
