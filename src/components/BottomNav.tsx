import { Bus, CloudSun } from 'lucide-react'

export type BottomSectionId = 'transit' | 'weather'

interface BottomNavProps {
  activeSection: BottomSectionId
  onChangeSection: (section: BottomSectionId) => void
  temperature: number | null
}

export function BottomNav({
  activeSection,
  onChangeSection,
  temperature,
}: BottomNavProps) {
  const items: Array<{
    id: BottomSectionId
    label: string
    icon: typeof Bus
    badge?: string
  }> = [
    {
      id: 'transit',
      label: '交通資訊',
      icon: Bus,
    },
    {
      id: 'weather',
      label: '天氣概覽',
      icon: CloudSun,
      badge: temperature !== null ? `${Math.round(temperature)}°` : undefined,
    },
  ]

  return (
    <nav
      aria-label="主要功能分頁"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/90 backdrop-blur-lg transition-colors dark:border-slate-800/80 dark:bg-[#0e131d]/90"
    >
      <div className="mx-auto grid max-w-md grid-cols-2 gap-2 px-4 pt-1.5 pb-[calc(env(safe-area-inset-bottom)+8px)]">
        {items.map((item) => {
          const Icon = item.icon
          const isActive = activeSection === item.id
          return (
            <button
              key={item.id}
              id={`bottom-nav-${item.id}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChangeSection(item.id)}
              className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl px-3 py-1.5 transition-all active:scale-95 ${
                isActive
                  ? 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400'
                  : 'text-slate-500 hover:bg-slate-100/70 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/50 dark:hover:text-slate-200'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Icon className={`h-5 w-5 ${isActive ? 'stroke-[2.25]' : 'stroke-[1.9]'}`} />
                {item.badge && (
                  <span
                    className={`font-tabular rounded-md px-1.5 py-0.5 text-xs leading-none font-bold ${
                      isActive
                        ? 'bg-sky-600/15 text-sky-700 dark:bg-sky-400/20 dark:text-sky-300'
                        : 'bg-slate-200/70 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="text-xs font-bold tracking-tight">{item.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
