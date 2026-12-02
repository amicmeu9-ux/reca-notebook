import { CalendarDays, Layers, Mic } from 'lucide-react';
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
  { id: 'today', label: 'Hoy' },
  { id: 'capture', label: 'Capturar' },
  { id: 'all', label: 'Todo' },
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
    typeof swipeProgress === 'number' ? Math.max(0, Math.min(2, swipeProgress)) : activeIndex;
  const centerProximity = Math.max(0, 1 - Math.abs(indicatorProgress - 1));

  return (
    <nav
      aria-label="Navegación móvil"
      className="pointer-events-none fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 md:hidden"
    >
      <div className="pointer-events-auto relative mx-auto max-w-[420px] rounded-[28px] border border-[#27272A] bg-[#121215]/92 px-2 pb-2 pt-2 backdrop-blur-2xl shadow-[0_18px_40px_-10px_rgba(0,0,0,0.9)]">
        {/* Indicador deslizante */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-2 bottom-1.5 top-1.5"
        >
          <div
            style={{ transform: `translateX(${indicatorProgress * 100}%)` }}
            className="relative flex h-full w-1/3 flex-col items-center justify-end transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          >
            <span
              className={`relative h-[2.5px] w-7 rounded-full transition-colors ${
                centerProximity > 0.5 ? 'bg-[#FF4545]' : 'bg-[#FFFFFF]'
              }`}
            />
          </div>
        </div>

        <div className="relative grid grid-cols-3 items-end">
          {NAV_ITEMS.map((item, idx) => {
            const isActive = activeIndex === idx;

            if (item.id === 'capture') {
              return (
                <div key={item.id} className="flex flex-col items-center justify-end pb-1">
                  <button
                    type="button"
                    onClick={() => onSelectTab(idx)}
                    aria-label="Ir a capturar por voz o texto"
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative -mt-7 flex h-14 w-14 items-center justify-center rounded-full ring-[3px] ring-[#09090B] transition-transform duration-150 active:scale-95 ${
                      isActive || isRecording
                        ? 'bg-[#FF4545] text-[#FFFFFF] shadow-[0_10px_24px_-6px_rgba(255,69,69,0.55)]'
                        : 'border border-[#27272A] bg-[#121215] text-[#FAFAFA]'
                    }`}
                  >
                    {(isRecording || handsFreeArmed) && (
                      <span className="animate-nb-ring absolute inset-0 rounded-full border-2 border-[#FF4545] opacity-75" />
                    )}
                    <Mic className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <span
                    className={`mt-1 text-[11px] font-medium tracking-tight transition-colors ${
                      isActive ? 'text-[#FAFAFA]' : 'text-[#A1A1AA]'
                    }`}
                  >
                    {item.label}
                  </span>
                </div>
              );
            }

            const Icon = item.id === 'today' ? CalendarDays : Layers;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(idx)}
                aria-current={isActive ? 'page' : undefined}
                className="group relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 py-1 transition-transform duration-150 active:scale-95"
              >
                <div className="relative flex h-7 w-10 items-center justify-center rounded-xl">
                  <Icon
                    aria-hidden="true"
                    strokeWidth={1.75}
                    className={`h-[19px] w-[19px] transition-colors ${
                      isActive ? 'text-[#FAFAFA]' : 'text-[#A1A1AA] group-hover:text-[#FAFAFA]'
                    }`}
                  />
                  {item.id === 'all' && pendingCount > 0 && (
                    <span className="font-mono-tabular absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FFFFFF] px-1 text-[9px] font-semibold text-[#09090B]">
                      {pendingCount > 99 ? '99+' : pendingCount}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[11px] font-medium tracking-tight transition-colors ${
                    isActive ? 'text-[#FAFAFA]' : 'text-[#A1A1AA] group-hover:text-[#FAFAFA]'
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
