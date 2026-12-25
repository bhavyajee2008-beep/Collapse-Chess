import { BookOpen, History, Palette, Settings, Swords } from 'lucide-react';
import { Logo } from './Logo';

export type NavSection = 'play' | 'themes' | 'history' | 'rules' | 'settings';

interface SidebarProps {
  active: NavSection;
  onSelect: (section: NavSection) => void;
  onGoHome: () => void;
}

const NAV_ITEMS: { id: NavSection; label: string; Icon: typeof Swords }[] = [
  { id: 'play', label: 'Play', Icon: Swords },
  { id: 'themes', label: 'Plates', Icon: Palette },
  { id: 'history', label: 'History', Icon: History },
  { id: 'rules', label: 'Rules', Icon: BookOpen },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

export function Sidebar({ active, onSelect, onGoHome }: SidebarProps) {
  return (
    <>
      {/* Desktop slim left sidebar */}
      <aside
        aria-label="Primary navigation"
        className="hidden md:flex md:flex-col md:w-[196px] lg:w-[212px] shrink-0 bg-[var(--theme-panel)] border-r border-white/[0.06] py-5 px-3 select-none"
      >
        <button
          type="button"
          onClick={onGoHome}
          className="px-2 pb-6 text-left focus-visible:outline-2 focus-visible:outline-[var(--theme-accent)] rounded-lg cursor-pointer"
          aria-label="Collapse Chess home"
        >
          <Logo />
        </button>

        <nav className="flex flex-col gap-1">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const isActive = active === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelect(id)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-[15px] font-bold transition-colors whitespace-nowrap text-left min-h-[44px] cursor-pointer ${
                  isActive
                    ? 'bg-[var(--theme-panel-hover)] text-white'
                    : 'text-[#C2BFB9] hover:bg-[var(--theme-panel-alt)] hover:text-white'
                }`}
              >
                <Icon
                  className={`w-5 h-5 shrink-0 ${
                    isActive ? 'text-[var(--theme-accent)]' : 'text-[#9E9B95]'
                  }`}
                  strokeWidth={2.2}
                />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-auto px-3 pt-4 border-t border-white/[0.06] space-y-2">
          <div className="text-xs text-[#8D8A84] leading-relaxed">
            Outer ring drops after Black’s 10th move.
          </div>
          <div className="text-[11px] font-semibold text-[#787570]">
            Created by Bhavya Jain(CY)
          </div>
        </div>
      </aside>

      {/* Mobile bottom bar (< 768px) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-[var(--theme-panel)] border-t border-white/[0.08] flex items-center justify-around px-1 pb-[env(safe-area-inset-bottom)]"
      >
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = active === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              className={`flex flex-col items-center justify-center gap-0.5 flex-1 h-full min-h-[44px] text-[11px] font-bold transition-colors cursor-pointer ${
                isActive ? 'text-[var(--theme-accent)]' : 'text-[#A8A59E] hover:text-white'
              }`}
            >
              <Icon className="w-[18px] h-[18px]" strokeWidth={2.2} />
              <span className="leading-none">{label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
