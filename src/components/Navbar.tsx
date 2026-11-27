export default function Navbar() {
  return (
    <header className="h-14 bg-white border-b border-gray-200 flex items-center justify-between px-6 shrink-0">
      <span className="font-bold text-lg text-indigo-600">PulseWorks AI</span>
      <div className="flex items-center gap-3">
        <span className="text-sm text-gray-500">workspace</span>
        <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-semibold text-sm">
          U
        </div>
      </div>
    </header>
  )
}
