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
        color: { dark: '#0B0C10', light: '#FFFFFF' },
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0C10]/90 p-3 backdrop-blur-md sm:p-6">
      <div className="relative flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-[28px] border border-[#1E212B] bg-[#0B0C10] text-white shadow-[0_30px_90px_rgba(0,0,0,0.9)]">
        {/* Header del Proyector */}
        <div className="flex items-center justify-between border-b border-[#1E212B] bg-[#14161D] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#1E212B] bg-[#0B0C10] text-[#FB7185]">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white sm:text-lg">
                Proyector de Clase · 7 días gratis
              </h2>
              <p className="text-xs text-[#9CA3AF]">
                Salesians 1r Comerç · Anti-foto cada 25s
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar proyector"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#1E212B] bg-[#0B0C10] text-[#9CA3AF] transition hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Contenido responsive */}
        <div className="grid flex-1 gap-5 overflow-y-auto p-5 md:grid-cols-2">
          {/* COLUMNA IZQUIERDA: QR GIGANTE + CÓDIGO MANUAL DE 6 DÍGITOS */}
          <div className="flex flex-col items-center justify-center rounded-3xl border border-[#1E212B] bg-[#14161D] p-5 text-center">
            <div className="mb-3 flex w-full items-center justify-between">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                  isOpen
                    ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                    : 'border border-[#F43F5E]/35 bg-[#F43F5E]/15 text-[#FB7185]'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${isOpen ? 'bg-emerald-400 animate-pulse' : 'bg-[#F43F5E]'}`} />
                {isOpen ? 'Puerta abierta' : 'Puerta cerrada'}
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1E212B] bg-[#0B0C10] px-3 py-1 font-mono text-xs font-semibold text-white">
                <Users className="h-3.5 w-3.5 text-[#FB7185]" />
                {session?.claimedCount ?? 0} / {session?.maxSeats ?? 35}
              </span>
            </div>

            {/* QR sobre blanco para lectura rápida desde el fondo del aula */}
            <div className="relative my-2 rounded-3xl bg-white p-4">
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
                <div className="absolute inset-0 flex flex-col items-center justify-center rounded-3xl bg-[#0B0C10]/70 p-4 text-white">
                  <Lock className="h-9 w-9 text-[#FB7185]" />
                  <span className="mt-2 text-sm font-bold">Acceso cerrado</span>
                </div>
              )}
            </div>

            {/* Código manual alternativo gigante (misma caducidad 40s anti-foto) */}
            <div className="mt-3 w-full rounded-2xl border border-[#1E212B] bg-[#0B0C10] px-4 py-3">
              <span className="block text-[11px] font-medium uppercase tracking-wider text-[#9CA3AF]">
                Código manual alternativo
              </span>
              <span className="mt-0.5 block font-mono text-2xl font-bold tracking-[0.22em] text-white">
                {isOpen ? formatShortCode(liveQr?.shortCode) : '--- ---'}
              </span>
            </div>

            {/* Cuenta atrás anti-foto */}
            <div className="mt-3.5 w-full space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-[#9CA3AF]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#FB7185]" />
                  Anti-foto activo
                </span>
                <span className="font-mono font-semibold text-white">
                  Cambia en {secondsLeft}s
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#0B0C10]">
                <div
                  className="h-full rounded-full bg-[#F43F5E] transition-all duration-700"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {/* Controles >= 48px */}
            <div className="mt-4 grid w-full grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleToggleDoor}
                className={`flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl px-3 text-xs font-bold transition active:scale-[0.98] ${
                  isOpen
                    ? 'bg-[#F43F5E] text-white hover:bg-[#FB7185]'
                    : 'bg-emerald-500 text-[#0B0C10] hover:bg-emerald-400'
                }`}
              >
                {isOpen ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />}
                {isOpen ? 'Cerrar puerta' : 'Abrir puerta'}
              </button>

              <button
                type="button"
                onClick={() => void refreshAll()}
                disabled={loading}
                className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-[#1E212B] bg-[#0B0C10] px-3 text-xs font-semibold text-white transition hover:border-[#2E3342] active:scale-[0.98]"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                Rotar ya
              </button>
            </div>

            <button
              type="button"
              onClick={handleBurnOldQrs}
              className="mt-2.5 inline-flex min-h-[36px] items-center gap-1.5 text-xs text-[#9CA3AF] hover:text-[#FB7185]"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Anular códigos anteriores
            </button>
          </div>

          {/* COLUMNA DERECHA: ENLACE 1 USO + ALUMNOS */}
          <div className="flex flex-col space-y-4">
            <div className="rounded-2xl border border-[#1E212B] bg-[#14161D] p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Link2 className="h-4 w-4 text-[#FB7185]" />
                <h3 className="text-sm font-bold text-white">Enlace de 1 solo uso</h3>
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
                  className="min-h-[48px] flex-1 rounded-xl border border-[#1E212B] bg-[#0B0C10] px-3.5 text-xs text-white placeholder:text-[#6B7280] focus:border-[#F43F5E] focus:outline-none"
                />
                <button
                  type="submit"
                  className="min-h-[48px] shrink-0 rounded-xl bg-[#F43F5E] px-4 text-xs font-bold text-white transition hover:bg-[#FB7185]"
                >
                  Generar
                </button>
              </form>

              {generatedSingleUrl && (
                <div className="flex items-center gap-2 rounded-xl border border-[#1E212B] bg-[#0B0C10] p-2">
                  <input
                    type="text"
                    readOnly
                    value={generatedSingleUrl}
                    className="flex-1 bg-transparent px-1 font-mono text-xs text-[#D1D5DB] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopySingle}
                    className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-lg border border-[#1E212B] bg-[#14161D] px-3 text-xs font-semibold text-white hover:border-[#2E3342]"
                  >
                    {copiedSingle ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedSingle ? 'Copiado' : 'Copiar'}
                  </button>
                </div>
              )}
            </div>

            <div className="flex-1 rounded-2xl border border-[#1E212B] bg-[#14161D] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                  <Users className="h-4 w-4 text-[#FB7185]" />
                  Alumnos ({summary?.passes.length ?? 0})
                </h3>
                <span className="text-xs text-[#9CA3AF]">En directo</span>
              </div>

              {!summary || summary.passes.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#1E212B] bg-[#0B0C10] p-6 text-center text-xs text-[#9CA3AF]">
                  Nadie ha escaneado todavía.
                </div>
              ) : (
                <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                  {summary.passes.map((p) => (
                    <div
                      key={p.passId}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#1E212B] bg-[#0B0C10] px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-xs font-semibold text-white">{p.name}</span>
                          <span className="rounded-full border border-[#1E212B] bg-[#14161D] px-2 py-0.5 text-[10px] text-[#9CA3AF]">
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
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#1E212B] bg-[#14161D] px-2.5 text-xs font-medium text-[#D1D5DB] hover:border-[#F43F5E]/40 hover:bg-[#F43F5E]/15 hover:text-[#FB7185]"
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
