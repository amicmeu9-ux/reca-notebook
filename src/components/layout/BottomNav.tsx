import { CalendarDays, CheckSquare, Mic, Wallet } from 'lucide-react';
import type { TabId } from '../../types/notebook';

interface BottomNavProps {
  activeIndex: number;
  swipeProgress?: number;
  pendingCount: number;
  isRecording: boolean;
  handsFreeArmed: boolean;
  onSelectTab: (index: number) => void;
}

const NAV_ITEMS: Array<{ id: TabId; label: string }> = [
  { id: 'classroom', label: 'Aula' },
  { id: 'record', label: 'Grabar' },
  { id: 'tasks', label: 'Tareas' },
  { id: 'wallet', label: 'Cartera' },
];

export function BottomNav({
  activeIndex,
  swipeProgress,
  pendingCount,
  isRecording,
  handsFreeArmed,
  onSelectTab,
}: BottomNavProps) {
  const indicatorProgress =
    typeof swipeProgress === 'number' ? Math.max(0, Math.min(3, swipeProgress)) : activeIndex;

  return (
    <nav
      aria-label="Navegación principal"
      className="pointer-events-none absolute inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30"
    >
      <div className="pointer-events-auto relative rounded-[28px] border border-white/[0.11] border-t-white/[0.2] bg-[#161618]/80 px-2 pb-2 pt-2 backdrop-blur-2xl shadow-[0_18px_40px_-10px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.14)]">
        {/* Indicador luminoso flotante */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-2 bottom-1.5 top-1.5"
        >
          <div
            style={{ transform: `translateX(${indicatorProgress * 100}%)` }}
            className="relative flex h-full w-[25%] flex-col items-center justify-end transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          >
            <span
              className="absolute inset-x-1 top-0 bottom-0 rounded-2xl border border-white/[0.08] bg-white/[0.06]"
            />
            <span className="relative h-[2.5px] w-6 rounded-full bg-[#FF2E43] shadow-[0_-1px_8px_rgba(255,46,67,0.7)]" />
          </div>
        </div>

        <div className="relative grid grid-cols-4 items-end">
          {NAV_ITEMS.map((item, idx) => {
            const isActive = activeIndex === idx;

            if (item.id === 'record') {
              return (
                <div key={item.id} className="flex flex-col items-center justify-end pb-1">
                  <button
                    type="button"
                    onClick={() => onSelectTab(idx)}
                    aria-label="Ir a grabar nota o vaciado mental"
                    aria-current={isActive ? 'page' : undefined}
                    className="relative -mt-6 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-b from-[#FF4659] to-[#FF2E43] text-white ring-[3px] ring-[#0D0D0F]/85 shadow-[0_10px_24px_-6px_rgba(255,46,67,0.6),inset_0_1px_0_rgba(255,255,255,0.28)] transition-transform duration-150 ease-out hover:brightness-105 active:scale-[0.94]"
                  >
                    {(isRecording || handsFreeArmed) && (
                      <span className="animate-nb-ring absolute inset-0 rounded-full border-2 border-[#FF2E43] opacity-75" />
                    )}
                    <Mic className="h-5 w-5 stroke-[2.2]" aria-hidden="true" />
                  </button>
                  <span
                    className={`mt-1 text-[11px] font-semibold tracking-tight transition-colors ${
                      isActive ? 'text-white' : 'text-white/50'
                    }`}
                  >
                    {item.label}
                  </span>
                </div>
              );
            }

            const Icon =
              item.id === 'classroom'
                ? CalendarDays
                : item.id === 'tasks'
                  ? CheckSquare
                  : Wallet;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(idx)}
                aria-current={isActive ? 'page' : undefined}
                className="group relative flex flex-col items-center justify-center gap-0.5 py-1 pb-1.5 transition-transform duration-150 active:scale-[0.94]"
              >
                <div className="relative flex h-7 w-10 items-center justify-center rounded-xl">
                  <Icon
                    aria-hidden="true"
                    className={`relative h-[19px] w-[19px] stroke-[1.8] transition-colors ${
                      isActive ? 'text-white' : 'text-white/50 group-hover:text-white'
                    }`}
                  />
                  {item.id === 'tasks' && pendingCount > 0 && (
                    <span className="font-mono-tabular absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FF2E43] px-1 text-[9px] font-bold text-white shadow-sm">
                      {pendingCount > 99 ? '99+' : pendingCount}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[11px] font-medium tracking-tight transition-colors ${
                    isActive ? 'text-white font-semibold' : 'text-white/50 group-hover:text-white'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
