import { BarChart3, BookOpen, Brain, CalendarDays, ClipboardCheck, Home, User } from 'lucide-react'
import { useStore } from './lib/store'
import { useRoute } from './lib/router'
import { cx } from './components/ui'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Study from './pages/Study'
import Calendar from './pages/Calendar'
import Review from './pages/Review'
import Simulados from './pages/Simulados'
import Performance from './pages/Performance'
import Profile from './pages/Profile'

const NAV = [
  { id: 'dashboard', label: 'Início', icon: Home },
  { id: 'estudar', label: 'Estudar', icon: BookOpen },
  { id: 'calendario', label: 'Calendário', icon: CalendarDays },
  { id: 'revisao', label: 'Revisão', icon: Brain },
  { id: 'simulados', label: 'Simulados', icon: ClipboardCheck },
  { id: 'desempenho', label: 'Desempenho', icon: BarChart3 },
  { id: 'perfil', label: 'Perfil', icon: User },
]

export default function App() {
  const { session, loading, error, profile } = useStore()
  const { page, param } = useRoute()
  if (!session && !loading) return <Login />
  if (loading || !profile) return <div className="flex min-h-screen items-center justify-center p-4 text-sm text-slate-500">{error ?? 'A carregar…'}</div>

  const pages: Record<string, JSX.Element> = {
    dashboard: <Dashboard />, estudar: <Study topicId={param} />, calendario: <Calendar />, revisao: <Review />,
    simulados: <Simulados />, desempenho: <Performance />, perfil: <Profile />,
  }

  return (
    <div className="min-h-screen md:pl-60">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-slate-200 bg-white p-4 md:flex">
        <div className="mb-6 px-2">
          <div className="font-semibold">M23 Matemática</div>
          <div className="text-xs text-slate-500">Economia · UAlg · abril 2027</div>
        </div>
        <nav className="space-y-1">
          {NAV.map((n) => (
            <a key={n.id} href={`#/${n.id}`} className={cx('flex items-center gap-3 rounded-lg px-3 py-2 text-sm', page === n.id ? 'bg-indigo-50 font-medium text-indigo-700' : 'text-slate-600 hover:bg-slate-50')}>
              <n.icon size={18} /> {n.label === 'Início' ? 'Dashboard' : n.label}
            </a>
          ))}
        </nav>
        {error && <p className="mt-auto rounded-lg bg-rose-50 p-2 text-xs text-rose-700">Erro ao guardar: {error}</p>}
      </aside>
      <main className="mx-auto max-w-5xl px-4 pb-24 pt-6 md:px-8 md:pb-10">{pages[page] ?? <Dashboard />}</main>
      <nav className="fixed inset-x-0 bottom-0 z-10 flex justify-around border-t border-slate-200 bg-white py-1.5 md:hidden">
        {NAV.map((n) => (
          <a key={n.id} href={`#/${n.id}`} className={cx('flex flex-col items-center gap-0.5 px-1 text-[10px]', page === n.id ? 'text-indigo-600' : 'text-slate-500')}>
            <n.icon size={19} /> {n.label}
          </a>
        ))}
      </nav>
    </div>
  )
}
