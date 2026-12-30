import {
  LayoutDashboard,
  Wallet,
  ShieldCheck,
  TrendingUp,
  ArrowLeftRight,
  History,
  ChartArea,
  FileSearch,
  Network,
  ChartNoAxesCombined,
} from 'lucide-react'

import { NavLink } from 'react-router-dom'

const navigation = [
  {
    name: 'Overview',
    path: '/',
    icon: LayoutDashboard,
  },
  {
    name: 'Portfolio Manager',
    path: '/portfolio',
    icon: Wallet,
  },
  {
    name: 'Risk Analytics',
    path: '/risk',
    icon: ShieldCheck,
  },
  {
    name: 'Optimization',
    path: '/optimization',
    icon: TrendingUp,
  },
  {
    name: 'Portfolio Transition',
    path: '/transition',
    icon: ArrowLeftRight,
  },
  {
    name: 'Backtesting',
    path: '/backtesting',
    icon: History,
  },
  {
    name: 'Scenario Analysis',
    path: '/scenarios',
    icon: ChartArea,
  },
  {
    name: 'Document Research',
    path: '/documents',
    icon: FileSearch,
  },
  {
    name: 'Research Assistant',
    path: '/nexus',
    icon: Network,
  },
]


export default function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-40 flex w-14 flex-col border-r border-border bg-surface lg:w-56">
      <div className="flex h-16 items-center justify-center gap-3 border-b border-border lg:justify-start lg:px-5">
        <ChartNoAxesCombined
          size={24}
          className="shrink-0 text-primary"
        />

        <div className="hidden lg:block">
          <h1 className="text-xl font-semibold tracking-tight">
            Nexus
          </h1>
          <p className="text-[11px] text-muted">
            Portfolio Analytics
          </p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-4">
        {navigation.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            title={item.name}
            aria-label={item.name}
            className={({ isActive }) =>
              `flex items-center justify-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors lg:justify-start ${
                isActive
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted hover:bg-panel hover:text-white'
              }`
            }
          >
            <item.icon size={17} className="shrink-0" />
            <span className="hidden lg:inline">
              {item.name}
            </span>
          </NavLink>
        ))}
      </nav>

      <div className="hidden border-t border-border px-5 py-4 lg:block">
        <p className="text-xs text-muted">Nexus v1.0</p>
      </div>
    </aside>
  )
}
