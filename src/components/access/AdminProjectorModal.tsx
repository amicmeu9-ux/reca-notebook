import {
  Check,
  Copy,
  Link2,
  Lock,
  LockOpen,
  QrCode,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  createSingleInvite,
  fetchAdminSummary,
  fetchLiveQr,
  formatRemainingTrial,
  revokePass,
  updateAdminSession,
  type AdminSummaryResponse,
  type LiveQrResponse,
} from '../../services/accessClient';

interface AdminProjectorModalProps {
  open: boolean;
  onClose: () => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

function formatShortCode(code?: string): string {
  if (!code || code.length !== 6) return '--- ---';
  return `${code.slice(0, 3)} ${code.slice(3)}`;
}

export function AdminProjectorModal({ open, onClose, onNotify }: AdminProjectorModalProps) {
  const [liveQr, setLiveQr] = useState<LiveQrResponse | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [secondsLeft, setSecondsLeft] = useState<number>(25);
  const [summary, setSummary] = useState<AdminSummaryResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const [singleLabel, setSingleLabel] = useState('');
  const [generatedSingleUrl, setGeneratedSingleUrl] = useState<string | null>(null);
  const [copiedSingle, setCopiedSingle] = useState(false);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      const [qrData, sumData] = await Promise.all([fetchLiveQr(), fetchAdminSummary()]);
      setLiveQr(qrData);
      setSummary(sumData);
      setSecondsLeft(qrData.rotateInSec);
      const dataUrl = await QRCode.toDataURL(qrData.inviteUrl, {
        width: 340,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: { dark: '#09090B', light: '#FFFFFF' },
      });
      setQrDataUrl(dataUrl);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error cargando el proyector QR.', 'error');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    if (!open) return;
    void refreshAll();
  }, [open, refreshAll]);

  useEffect(() => {
    if (!open || !liveQr) return;
    const tick = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          void refreshAll();
          return liveQr.rotateInSec;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(tick);
  }, [open, liveQr, refreshAll]);

  useEffect(() => {
    if (!open) return;
    const poll = window.setInterval(() => {
      void fetchAdminSummary()
        .then(setSummary)
        .catch(() => {});
    }, 5000);
    return () => window.clearInterval(poll);
  }, [open]);

  if (!open) return null;

  const session = summary?.session || liveQr?.session;
  const isOpen = session?.open ?? true;
  const rotateTotal = liveQr?.rotateInSec || 25;
  const progressPct = Math.max(0, Math.min(100, (secondsLeft / rotateTotal) * 100));

  const handleToggleDoor = async () => {
    try {
      await updateAdminSession({ open: !isOpen });
      onNotify(
        !isOpen
          ? 'Puerta abierta: la clase ya puede entrar.'
          : 'Puerta cerrada: nadie más puede activar pases.',
        'info'
      );
      await refreshAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error cambiando estado.', 'error');
    }
  };

  const handleBurnOldQrs = async () => {
    try {
      await updateAdminSession({ rotateSession: true });
      onNotify('QRs y códigos anteriores anulados al instante.', 'success');
      await refreshAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error anulando QRs.', 'error');
    }
  };

  const handleCreateSingle = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const inv = await createSingleInvite(singleLabel.trim() || 'Compañero 1r Comerç');
      setGeneratedSingleUrl(inv.inviteUrl);
      setSingleLabel('');
      setCopiedSingle(false);
      onNotify('Enlace de 1 solo uso generado.', 'success');
      const sum = await fetchAdminSummary();
      setSummary(sum);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error creando enlace.', 'error');
    }
  };

  const handleCopySingle = async () => {
    if (!generatedSingleUrl) return;
    try {
      await navigator.clipboard.writeText(generatedSingleUrl);
      setCopiedSingle(true);
      onNotify('Enlace copiado.', 'success');
    } catch {
      onNotify('Copia el enlace desde el recuadro.', 'warning');
    }
  };

  const handleRevoke = async (passId: string, name: string) => {
    try {
      await revokePass(passId);
      onNotify(`Acceso revocado para ${name}.`, 'warning');
      const sum = await fetchAdminSummary();
      setSummary(sum);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error revocando pase.', 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#09090B]/92 p-3 backdrop-blur-md sm:p-6">
      <div className="relative flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-[28px] border border-[#27272A] bg-[#09090B] text-[#FFFFFF]">
        {/* Header del Proyector */}
        <div className="flex items-center justify-between border-b border-[#27272A] bg-[#121215] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#27272A] bg-[#09090B] text-[#FFFFFF]">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#FFFFFF] sm:text-lg">
                Proyector de Clase · 7 días gratis
              </h2>
              <p className="text-xs text-[#A1A1AA]">
                Salesians 1º Comercio · Anti-foto cada 25s
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar proyector"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#27272A] bg-[#09090B] text-[#9CA3AF] transition hover:text-[#FFFFFF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Contenido responsive */}
        <div className="grid flex-1 gap-5 overflow-y-auto p-5 pb-32 md:grid-cols-2 md:pb-6">
          {/* COLUMNA IZQUIERDA: QR GIGANTE + CÓDIGO MANUAL DE 6 DÍGITOS */}
          <div className="flex flex-col items-center justify-center rounded-3xl border border-[#27272A] bg-[#121215] p-5 text-center">
            <div className="mb-3 flex w-full items-center justify-between">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                  isOpen
                    ? 'border-[#27272A] bg-[#09090B] text-[#FFFFFF]'
                    : 'border-[#FF4545]/40 bg-[#FF4545]/10 text-[#FF4545]'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${isOpen ? 'bg-emerald-400 animate-pulse' : 'bg-[#FF4545]'}`} />
                {isOpen ? 'Puerta abierta' : 'Puerta cerrada'}
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#27272A] bg-[#09090B] px-3 py-1 font-mono text-xs font-semibold text-[#FFFFFF]">
                <Users className="h-3.5 w-3.5 text-[#A1A1AA]" />
                {session?.claimedCount ?? 0} / {session?.maxSeats ?? 35}
              </span>
            </div>

            <div className="relative my-2 rounded-3xl bg-[#FFFFFF] p-4">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="Código QR en directo de acceso a Reca"
                  className={`h-56 w-56 sm:h-60 sm:w-60 transition-opacity ${
                    !isOpen ? 'opacity-25 grayscale' : 'opacity-100'
                  }`}
                />
              ) : (
                <div className="flex h-56 w-56 items-center justify-center text-xs text-black/50">
                  Generando QR...
                </div>
              )}
              {!isOpen && (
                <div className="absolute inset-0 flex flex-col items-center justify-center rounded-3xl bg-[#09090B]/75 p-4 text-[#FFFFFF]">
                  <Lock className="h-9 w-9 text-[#FF4545]" />
                  <span className="mt-2 text-sm font-bold">Acceso cerrado</span>
                </div>
              )}
            </div>

            <div className="mt-3 w-full rounded-2xl border border-[#27272A] bg-[#09090B] px-4 py-3">
              <span className="block text-[11px] font-medium uppercase tracking-wider text-[#9CA3AF]">
                Código manual alternativo
              </span>
              <span className="mt-0.5 block font-mono text-2xl font-bold tracking-[0.22em] text-[#FFFFFF]">
                {isOpen ? formatShortCode(liveQr?.shortCode) : '--- ---'}
              </span>
            </div>

            <div className="mt-3.5 w-full space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-[#9CA3AF]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#A1A1AA]" />
                  Anti-foto activo
                </span>
                <span className="font-mono font-semibold text-[#FFFFFF]">
                  Cambia en {secondsLeft}s
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#09090B]">
                <div
                  className="h-full rounded-full bg-[#FFFFFF] transition-all duration-700"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            <div className="mt-4 grid w-full grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleToggleDoor}
                className={`flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl px-3 text-xs font-semibold transition active:scale-[0.98] ${
                  isOpen
                    ? 'border border-[#FF4545]/45 bg-[#FF4545]/10 text-[#FF4545] hover:bg-[#FF4545]/20'
                    : 'bg-[#FFFFFF] text-[#09090B] hover:bg-[#E4E4E7]'
                }`}
              >
                {isOpen ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />}
                {isOpen ? 'Cerrar puerta' : 'Abrir puerta'}
              </button>

              <button
                type="button"
                onClick={() => void refreshAll()}
                disabled={loading}
                className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-[#27272A] bg-[#09090B] px-3 text-xs font-semibold text-[#FFFFFF] transition hover:border-[#3F3F46] active:scale-[0.98]"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                Rotar ya
              </button>
            </div>

            <button
              type="button"
              onClick={handleBurnOldQrs}
              className="mt-2.5 inline-flex min-h-[36px] items-center gap-1.5 text-xs text-[#9CA3AF] hover:text-[#FF4545]"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Anular códigos anteriores
            </button>
          </div>

          {/* COLUMNA DERECHA: ENLACE 1 USO + ALUMNOS */}
          <div className="flex flex-col space-y-4">
            <div className="space-y-3 rounded-2xl border border-[#27272A] bg-[#121215] p-4">
              <div className="flex items-center gap-2">
                <Link2 className="h-4 w-4 text-[#D4D4D8]" />
                <h3 className="text-sm font-bold text-[#FFFFFF]">Enlace de 1 solo uso</h3>
              </div>
              <p className="text-xs text-[#9CA3AF]">
                Para el profe o ausentes. Se quema al abrirlo.
              </p>

              <form onSubmit={handleCreateSingle} className="flex gap-2">
                <input
                  type="text"
                  value={singleLabel}
                  onChange={(e) => setSingleLabel(e.target.value)}
                  placeholder="Nombre (ej. Profe)"
                  maxLength={32}
                  className="min-h-[48px] flex-1 rounded-xl border border-[#27272A] bg-[#09090B] px-3.5 text-xs text-[#FFFFFF] placeholder:text-[#71717A] focus:border-[#FFFFFF] focus:outline-none"
                />
                <button
                  type="submit"
                  className="min-h-[48px] shrink-0 rounded-xl bg-[#FFFFFF] px-4 text-xs font-semibold text-[#09090B] transition hover:bg-[#E4E4E7]"
                >
                  Generar
                </button>
              </form>

              {generatedSingleUrl && (
                <div className="flex items-center gap-2 rounded-xl border border-[#27272A] bg-[#09090B] p-2">
                  <input
                    type="text"
                    readOnly
                    value={generatedSingleUrl}
                    className="flex-1 bg-transparent px-1 font-mono text-xs text-[#D4D4D8] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopySingle}
                    className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-lg bg-[#FFFFFF] px-3 text-xs font-semibold text-[#09090B] hover:bg-[#E4E4E7]"
                  >
                    {copiedSingle ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedSingle ? 'Copiado' : 'Copiar'}
                  </button>
                </div>
              )}
            </div>

            <div className="flex-1 space-y-3 rounded-2xl border border-[#27272A] bg-[#121215] p-4">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#FFFFFF]">
                  <Users className="h-4 w-4 text-[#D4D4D8]" />
                  Alumnos ({summary?.passes.length ?? 0})
                </h3>
                <span className="text-xs text-[#9CA3AF]">En directo</span>
              </div>

              {!summary || summary.passes.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#27272A] bg-[#09090B] p-6 text-center text-xs text-[#9CA3AF]">
                  Nadie ha escaneado todavía.
                </div>
              ) : (
                <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                  {summary.passes.map((p) => (
                    <div
                      key={p.passId}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#27272A] bg-[#09090B] px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-xs font-semibold text-[#FFFFFF]">{p.name}</span>
                          <span className="rounded-full border border-[#27272A] bg-[#121215] px-2 py-0.5 text-[10px] text-[#9CA3AF]">
                            {p.source === 'single_link' ? '1 uso' : 'QR'}
                          </span>
                        </div>
                        <p className="mt-0.5 font-mono text-[11px] text-[#9CA3AF]">
                          {p.revoked
                            ? 'Revocado'
                            : p.expired
                              ? 'Caducado'
                              : `Quedan ${formatRemainingTrial(p.remainingMs)}`}
                        </p>
                      </div>

                      {!p.revoked && (
                        <button
                          type="button"
                          onClick={() => void handleRevoke(p.passId, p.name)}
                          title="Revocar acceso"
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#27272A] bg-[#121215] px-2.5 text-xs font-medium text-[#D4D4D8] hover:border-[#FF4545]/45 hover:bg-[#FF4545]/10 hover:text-[#FF4545]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Revocar
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
