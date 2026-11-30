import { CalendarDays, CheckSquare, Mic, Wallet } from 'lucide-react';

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
  pendingCount,
  isRecording,
  handsFreeArmed,
  onSelectTab,
}: BottomNavProps) {
  return (
    <nav
      aria-label="Navegación principal"
      className="pointer-events-none absolute inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30"
    >
      <div className="pointer-events-auto relative flex items-center justify-between rounded-[28px] border border-white/[0.11] border-t-white/[0.2] bg-[#161618]/85 px-3 py-1.5 backdrop-blur-2xl shadow-[0_18px_40px_-10px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.14)]">
        
        {/* Lado Izquierdo: Aula y Tareas */}
        <div className="flex flex-1 items-center justify-around">
          {/* Pestaña 0: Aula */}
          <button
            type="button"
            onClick={() => onSelectTab(0)}
            aria-current={activeIndex === 0 ? 'page' : undefined}
            className="group relative flex flex-col items-center justify-center gap-0.5 py-1 px-3 transition-transform duration-150 active:scale-[0.94]"
          >
            <div className="relative flex h-7 w-8 items-center justify-center rounded-xl">
              <CalendarDays
                aria-hidden="true"
                className={`relative h-[20px] w-[20px] stroke-[1.8] transition-colors ${
                  activeIndex === 0 ? 'text-white' : 'text-white/50 group-hover:text-white'
                }`}
              />
            </div>
            <span
              className={`text-[11px] font-medium tracking-tight transition-colors ${
                activeIndex === 0 ? 'text-white font-semibold' : 'text-white/50 group-hover:text-white'
              }`}
            >
              Aula
            </span>
            {activeIndex === 0 && (
              <span className="absolute -bottom-1 h-[2.5px] w-4 rounded-full bg-[#FF2E43] shadow-[0_0_8px_rgba(255,46,67,0.8)]" />
            )}
          </button>

          {/* Pestaña 1: Tareas */}
          <button
            type="button"
            onClick={() => onSelectTab(1)}
            aria-current={activeIndex === 1 ? 'page' : undefined}
            className="group relative flex flex-col items-center justify-center gap-0.5 py-1 px-3 transition-transform duration-150 active:scale-[0.94]"
          >
            <div className="relative flex h-7 w-8 items-center justify-center rounded-xl">
              <CheckSquare
                aria-hidden="true"
                className={`relative h-[20px] w-[20px] stroke-[1.8] transition-colors ${
                  activeIndex === 1 ? 'text-white' : 'text-white/50 group-hover:text-white'
                }`}
              />
              {pendingCount > 0 && (
                <span className="font-mono-tabular absolute -right-2 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#FF2E43] px-1 text-[9px] font-bold text-white shadow-sm">
                  {pendingCount > 99 ? '99+' : pendingCount}
                </span>
              )}
            </div>
            <span
              className={`text-[11px] font-medium tracking-tight transition-colors ${
                activeIndex === 1 ? 'text-white font-semibold' : 'text-white/50 group-hover:text-white'
              }`}
            >
              Tareas
            </span>
            {activeIndex === 1 && (
              <span className="absolute -bottom-1 h-[2.5px] w-4 rounded-full bg-[#FF2E43] shadow-[0_0_8px_rgba(255,46,67,0.8)]" />
            )}
          </button>
        </div>

        {/* CENTRO: Botón Grabar Prominente */}
        <div className="flex flex-col items-center justify-center px-2">
          <button
            type="button"
            onClick={() => onSelectTab(2)}
            aria-label="Grabar nota o vaciado mental"
            aria-current={activeIndex === 2 ? 'page' : undefined}
            className={`relative -mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-b from-[#FF4659] to-[#FF2E43] text-white ring-[4px] ring-[#161618] shadow-[0_10px_26px_-4px_rgba(255,46,67,0.65),inset_0_1px_0_rgba(255,255,255,0.32)] transition-transform duration-150 ease-out hover:scale-105 active:scale-[0.93] ${
              activeIndex === 2 ? 'scale-105 ring-[#FF2E43]/40' : ''
            }`}
          >
            {(isRecording || handsFreeArmed) && (
              <span className="animate-nb-ring absolute inset-0 rounded-full border-2 border-[#FF2E43] opacity-80" />
            )}
            <Mic className="h-6 w-6 stroke-[2.4]" aria-hidden="true" />
          </button>
          <span
            className={`mt-1 text-[11px] font-semibold tracking-tight transition-colors ${
              activeIndex === 2 ? 'text-white' : 'text-white/60'
            }`}
          >
            Grabar
          </span>
        </div>

        {/* Lado Derecho: Cartera */}
        <div className="flex flex-1 items-center justify-around">
          {/* Pestaña 3: Cartera */}
          <button
            type="button"
            onClick={() => onSelectTab(3)}
            aria-current={activeIndex === 3 ? 'page' : undefined}
            className="group relative flex flex-col items-center justify-center gap-0.5 py-1 px-3 transition-transform duration-150 active:scale-[0.94]"
          >
            <div className="relative flex h-7 w-8 items-center justify-center rounded-xl">
              <Wallet
                aria-hidden="true"
                className={`relative h-[20px] w-[20px] stroke-[1.8] transition-colors ${
                  activeIndex === 3 ? 'text-white' : 'text-white/50 group-hover:text-white'
                }`}
              />
            </div>
            <span
              className={`text-[11px] font-medium tracking-tight transition-colors ${
                activeIndex === 3 ? 'text-white font-semibold' : 'text-white/50 group-hover:text-white'
              }`}
            >
              Cartera
            </span>
            {activeIndex === 3 && (
              <span className="absolute -bottom-1 h-[2.5px] w-4 rounded-full bg-[#FF2E43] shadow-[0_0_8px_rgba(255,46,67,0.8)]" />
            )}
          </button>
        </div>

      </div>
    </nav>
  );
}
