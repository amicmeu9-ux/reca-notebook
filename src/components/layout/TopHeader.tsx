import { Clock, QrCode, Settings2 } from 'lucide-react';
import { BRAND_CONFIG } from '../../config/brand';

interface TopHeaderProps {
  isAdmin?: boolean;
  trialLabel?: string | null;
  onOpenProjector?: () => void;
  onOpenSettings: () => void;
}

export function TopHeader({
  isAdmin = false,
  trialLabel = null,
  onOpenProjector,
  onOpenSettings,
}: TopHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#27272A] bg-[#09090B]/90 backdrop-blur-2xl">
      <div className="mx-auto flex w-full max-w-[1380px] items-center justify-between px-5 py-3.5 md:px-8">
        <div className="flex items-center gap-3">
          <span className="font-display text-[19px] font-semibold tracking-tight text-[#FAFAFA]">
            {BRAND_CONFIG.appName}
          </span>
          <span className="hidden rounded-full border border-[#27272A] bg-[#121215] px-2.5 py-0.5 font-mono text-[11px] text-[#A1A1AA] sm:inline-flex">
            Salesians · 1º Comercio
          </span>
          {trialLabel && !isAdmin && (
            <span
              title="Tiempo restante de tu prueba de clase"
              className="inline-flex items-center gap-1 rounded-full border border-[#27272A] bg-[#121215] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#FAFAFA]"
            >
              <Clock className="h-3 w-3 text-[#A1A1AA]" strokeWidth={1.75} aria-hidden="true" />
              {trialLabel}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isAdmin && onOpenProjector && (
            <button
              type="button"
              onClick={onOpenProjector}
              aria-label="Abrir Proyector QR de clase"
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#FFFFFF] px-3.5 text-xs font-semibold text-[#09090B] transition hover:bg-[#E4E4E7] active:scale-95"
            >
              <QrCode className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Proyector QR</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Abrir ajustes"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#27272A] bg-[#121215] text-[#A1A1AA] transition hover:border-[#3F3F46] hover:text-[#FAFAFA] active:scale-95"
          >
            <Settings2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
