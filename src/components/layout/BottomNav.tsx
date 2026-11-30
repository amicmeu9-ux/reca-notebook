import { CalendarDays, BookOpen, Mic, HeartPulse, Wallet } from 'lucide-react';

interface BottomNavProps {
  activeIndex: number;
  swipeProgress?: number;
  pendingCount: number;
  isRecording: boolean;
  handsFreeArmed: boolean;
  onSelectTab: (index: number) => void;
}

export function BottomNav({
  activeIndex,
  swipeProgress,
  pendingCount,
  isRecording,
  handsFreeArmed,
  onSelectTab,
}: BottomNavProps) {
  const indicatorProgress =
    typeof swipeProgress === 'number' ? Math.max(0, Math.min(4, swipeProgress)) : activeIndex;

  return (
    <nav
      aria-label="Navegación principal"
      className="pointer-events-none absolute inset-x-2.5 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30"
    >
      <div className="pointer-events-auto relative rounded-[28px] border border-white/[0.11] border-t-white/[0.2] bg-[#161618]/85 px-1.5 pb-2 pt-1.5 backdrop-blur-2xl shadow-[0_18px_40px_-10px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.14)]">
        
        {/* Indicador luminoso flotante detrás de los iconos estándar */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-1.5 bottom-1.5 top-1.5"
        >
          <div
            style={{ transform: `translateX(${indicatorProgress * 100}%)` }}
            className="relative flex h-full w-[20%] flex-col items-center justify-end transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          >
            {indicatorProgress !== 2 && (
              <span className="absolute inset-x-1 top-0 bottom-0 rounded-2xl border border-white/[0.08] bg-white/[0.06]" />
            )}
            <span className="relative h-[2.5px] w-5 rounded-full bg-[#FF2E43] shadow-[0_-1px_8px_rgba(255,46,67,0.7)]" />
          </div>
        </div>

        {/* Las 5 pestañas: 0: Aula | 1: Escuela | 2: Grabar | 3: Personal | 4: Cartera */}
        <div className="relative grid grid-cols-5 items-end">
          
          {/* Pestaña 0: Aula */}
          <button
            type="button"
            onClick={() => onSelectTab(0)}
            aria-current={activeIndex === 0 ? 'page' : undefined}
            className="group relative flex flex-col items-center justify-center gap-0.5 py-1 pb-1 transition-transform duration-150 active:scale-[0.94]"
          >
            <div className="relative flex h-7 w-8 items-center justify-center rounded-xl">
              <CalendarDays
                aria-hidden="true"
                className={`relative h-[19px] w-[19px] stroke-[1.8] transition-colors ${
                  activeIndex === 0 ? 'text-white' : 'text-white/50 group-hover:text-white'
                }`}
              />
            </div>
            <span
              className={`text-[10px] font-medium tracking-tight transition-colors ${
                activeIndex === 0 ? 'text-white font-semibold' : 'text-white/50 group-hover:text-white'
              }`}
            >
              Aula
            </span>
          </button>

          {/* Pestaña 1: Escuela */}
          <button
            type="button"
            onClick={() => onSelectTab(1)}
            aria-current={activeIndex === 1 ? 'page' : undefined}
            className="group relative flex flex-col items-center justify-center gap-0.5 py-1 pb-1 transition-transform duration-150 active:scale-[0.94]"
          >
            <div className="relative flex h-7 w-8 items-center justify-center rounded-xl">
              <BookOpen
                aria-hidden="true"
                className={`relative h-[19px] w-[19px] stroke-[1.8] transition-colors ${
                  activeIndex === 1 ? 'text-white' : 'text-white/50 group-hover:text-white'
                }`}
              />
              {pendingCount > 0 && (
                <span className="font-mono-tabular absolute -right-1.5 -top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#FF2E43] px-1 text-[8px] font-bold text-white shadow-sm">
                  {pendingCount > 99 ? '99+' : pendingCount}
                </span>
              )}
            </div>
            <span
              className={`text-[10px] font-medium tracking-tight transition-colors ${
                activeIndex === 1 ? 'text-white font-semibold' : 'text-white/50 group-hover:text-white'
              }`}
            >
              Escuela
            </span>
          </button>

          {/* Pestaña 2 (CENTRO): Botón Grabar Prominente */}
          <div className="flex flex-col items-center justify-end pb-0.5">
            <button
              type="button"
              onClick={() => onSelectTab(2)}
              aria-label="Ir a grabar nota o vaciado mental"
              aria-current={activeIndex === 2 ? 'page' : undefined}
              className="relative -mt-6 flex h-13 w-13 items-center justify-center rounded-full bg-gradient-to-b from-[#FF4659] to-[#FF2E43] text-white ring-[3px] ring-[#0D0D0F]/90 shadow-[0_10px_24px_-4px_rgba(255,46,67,0.65),inset_0_1px_0_rgba(255,255,255,0.3)] transition-transform duration-150 ease-out hover:scale-105 active:scale-[0.94]"
            >
              {(isRecording || handsFreeArmed) && (
                <span className="animate-nb-ring absolute inset-0 rounded-full border-2 border-[#FF2E43] opacity-80" />
              )}
              <Mic className="h-5 w-5 stroke-[2.3]" aria-hidden="true" />
            </button>
            <span
              className={`mt-1 text-[10px] font-semibold tracking-tight transition-colors ${
                activeIndex === 2 ? 'text-white' : 'text-white/60'
              }`}
            >
              Grabar
            </span>
          </div>

          {/* Pestaña 3: Personal */}
          <button
            type="button"
            onClick={() => onSelectTab(3)}
            aria-current={activeIndex === 3 ? 'page' : undefined}
            className="group relative flex flex-col items-center justify-center gap-0.5 py-1 pb-1 transition-transform duration-150 active:scale-[0.94]"
          >
            <div className="relative flex h-7 w-8 items-center justify-center rounded-xl">
              <HeartPulse
                aria-hidden="true"
                className={`relative h-[19px] w-[19px] stroke-[1.8] transition-colors ${
                  activeIndex === 3 ? 'text-white' : 'text-white/50 group-hover:text-white'
                }`}
              />
            </div>
            <span
              className={`text-[10px] font-medium tracking-tight transition-colors ${
                activeIndex === 3 ? 'text-white font-semibold' : 'text-white/50 group-hover:text-white'
              }`}
            >
              Personal
            </span>
          </button>

          {/* Pestaña 4: Cartera */}
          <button
            type="button"
            onClick={() => onSelectTab(4)}
            aria-current={activeIndex === 4 ? 'page' : undefined}
            className="group relative flex flex-col items-center justify-center gap-0.5 py-1 pb-1 transition-transform duration-150 active:scale-[0.94]"
          >
            <div className="relative flex h-7 w-8 items-center justify-center rounded-xl">
              <Wallet
                aria-hidden="true"
                className={`relative h-[19px] w-[19px] stroke-[1.8] transition-colors ${
                  activeIndex === 4 ? 'text-white' : 'text-white/50 group-hover:text-white'
                }`}
              />
            </div>
            <span
              className={`text-[10px] font-medium tracking-tight transition-colors ${
                activeIndex === 4 ? 'text-white font-semibold' : 'text-white/50 group-hover:text-white'
              }`}
            >
              Cartera
            </span>
          </button>

        </div>
      </div>
    </nav>
  );
}
