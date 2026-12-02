import { Clock, QrCode, Settings2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { BRAND_CONFIG } from '../../config/brand';
import type { AppUserProfile } from '../../types/notebook';
import { SparkAmount } from '../common/SparkAmount';

interface TopHeaderProps {
  balance: number;
  user: AppUserProfile | null;
  firebaseReady: boolean;
  geminiReady: boolean;
  isAdmin?: boolean;
  trialLabel?: string | null;
  onOpenProjector?: () => void;
  onOpenWallet: () => void;
  onOpenSettings: () => void;
}

export function TopHeader({
  balance,
  isAdmin = false,
  trialLabel = null,
  onOpenProjector,
  onOpenWallet,
  onOpenSettings,
}: TopHeaderProps) {
  const [pop, setPop] = useState(false);
  const prevBalanceRef = useRef(balance);

  useEffect(() => {
    if (prevBalanceRef.current !== balance) {
      prevBalanceRef.current = balance;
      setPop(true);
      const t = window.setTimeout(() => setPop(false), 320);
      return () => window.clearTimeout(t);
    }
  }, [balance]);

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#27272A] bg-[#09090B]/85 px-5 py-3.5 backdrop-blur-2xl">
      <div className="flex items-center gap-2">
        <span className="font-display text-[19px] font-medium text-[#FFFFFF]">
          {BRAND_CONFIG.appName}
        </span>
        {trialLabel && !isAdmin && (
          <span
            title="Tiempo restante de tu prueba de clase"
            className="inline-flex items-center gap-1 rounded-full border border-[#27272A] bg-[#121215] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#D4D4D8]"
          >
            <Clock className="h-2.5 w-2.5 text-[#A1A1AA]" aria-hidden="true" />
            {trialLabel}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        {isAdmin && onOpenProjector && (
          <button
            type="button"
            onClick={onOpenProjector}
            aria-label="Abrir Proyector QR de clase"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#FFFFFF] px-3 text-xs font-semibold text-[#09090B] transition hover:bg-[#E4E4E7] active:scale-95"
          >
            <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
            <span>QR</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Abrir ajustes"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-transparent text-[#A1A1AA] transition hover:border-[#27272A] hover:bg-[#121215] hover:text-[#FFFFFF] active:scale-95"
        >
          <Settings2 className="h-4 w-4 stroke-[1.7]" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onOpenWallet}
          aria-label={`Saldo disponible: ${balance.toLocaleString('es-ES')} ${BRAND_CONFIG.currency.namePlural}`}
          className={`inline-flex h-9 items-center rounded-full border border-[#27272A] bg-[#121215] px-3.5 text-[13px] font-medium text-[#FFFFFF] transition hover:border-[#3F3F46] hover:bg-[#18181B] active:scale-95 ${
            pop ? 'animate-nb-pop' : ''
          }`}
        >
          <SparkAmount value={balance} tone="muted" />
        </button>
      </div>
    </header>
  );
}
