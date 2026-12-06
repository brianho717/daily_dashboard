import { Briefcase, Home, Star } from 'lucide-react'
import type { TabConfig, TabId } from '../types/dashboard'

interface TabBarProps {
  tabs: TabConfig[]
  activeTabId: TabId
  onSelectTab: (tabId: TabId) => void
}

function TabIcon({ id, active }: { id: TabId; active: boolean }) {
  const cls = `h-4 w-4 transition-colors ${
    active ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400 dark:text-slate-500'
  }`
  if (id === 'commute_to_work') return <Briefcase className={cls} />
  if (id === 'commute_home') return <Home className={cls} />
  return <Star className={cls} />
}

export function TabBar({ tabs, activeTabId, onSelectTab }: TabBarProps) {
  return (
    <nav
      aria-label="通勤模式切換"
      className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-200/75 p-1 dark:bg-slate-800/80"
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeTabId
        return (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectTab(tab.id)}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition-all active:scale-[0.98] ${
              isActive
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <TabIcon id={tab.id} active={isActive} />
            <span>{tab.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
