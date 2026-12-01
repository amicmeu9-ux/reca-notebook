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
        color: { dark: '#0D0D0F', light: '#FFFFFF' },
      });
      setQrDataUrl(dataUrl);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error cargando el proyector QR.', 'error');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  // Cargar QR al abrir y rotar automáticamente cada 25s (anti-foto / anti-captura)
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

  // Refrescar contador de alumnos conectados cada 5 segundos durante la presentación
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
          ? 'Puerta ABIERTA: tus compañeros ya pueden escanear el QR.'
          : 'Puerta CERRADA: nadie más podrá activar pases nuevos.',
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
      onNotify('Todos los QRs anteriores han quedado anulados al instante.', 'success');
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
      onNotify('Enlace de 1 solo uso creado (se quema al primer escaneo).', 'success');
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
      onNotify('Enlace de 1 uso copiado.', 'success');
    } catch {
      onNotify('Copia el enlace manualmente desde el recuadro.', 'warning');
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-md sm:p-6">
      <div className="relative flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-[28px] border border-white/12 bg-[#111317] text-white shadow-[0_30px_90px_rgba(0,0,0,0.9)]">
        {/* Header del Proyector */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FF2E43]/15 border border-[#FF2E43]/30 text-[#FF2E43]">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Proyector de Clase · Prueba 7 días
              </h2>
              <p className="text-xs text-white/50">
                Salesians 1r Comerç · QR dinámico anti-foto (caduca en 40s)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar proyector"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/70 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Contenido responsive: 2 columnas en proyector/PC, 1 columna en móvil */}
        <div className="grid flex-1 gap-6 overflow-y-auto p-5 md:grid-cols-2">
          {/* COLUMNA IZQUIERDA: QR GIGANTE PARA PROYECTOR */}
          <div className="flex flex-col items-center justify-center rounded-3xl border border-white/10 bg-[#171A20] p-5 text-center">
            <div className="mb-3 flex w-full items-center justify-between">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${
                  isOpen
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                    : 'bg-[#FF2E43]/15 text-[#FF4659] border border-[#FF2E43]/30'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${isOpen ? 'bg-emerald-400 animate-pulse' : 'bg-[#FF4659]'}`} />
                {isOpen ? 'Puerta abierta' : 'Puerta cerrada'}
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono text-xs font-semibold text-white">
                <Users className="h-3.5 w-3.5 text-[#FF2E43]" />
                {session?.claimedCount ?? 0} / {session?.maxSeats ?? 35}
              </span>
            </div>

            {/* Código QR nítido sobre fondo blanco */}
            <div className="relative my-2 rounded-3xl bg-white p-4 shadow-[0_0_40px_rgba(255,46,67,0.18)]">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="Código QR en directo de acceso a Reca"
                  className={`h-60 w-60 sm:h-64 sm:w-64 transition-opacity ${
                    !isOpen ? 'opacity-25 grayscale' : 'opacity-100'
                  }`}
                />
              ) : (
                <div className="flex h-60 w-60 items-center justify-center text-xs text-black/50">
                  Generando QR...
                </div>
              )}
              {!isOpen && (
                <div className="absolute inset-0 flex flex-col items-center justify-center rounded-3xl bg-black/55 p-4 text-white">
                  <Lock className="h-9 w-9 text-[#FF2E43]" />
                  <span className="mt-2 text-sm font-bold">Acceso cerrado</span>
                </div>
              )}
            </div>

            {/* Barra de cuenta atrás anti-foto */}
            <div className="mt-4 w-full space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-white/60">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#FF2E43]" />
                  Protección anti-foto activa
                </span>
                <span className="font-mono font-semibold text-white">
                  Nuevo QR en {secondsLeft}s
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#FF2E43] to-[#FF6B7A] transition-all duration-700"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <p className="text-[11px] text-white/45">
                Si alguien hace una foto o la pasa por WhatsApp, el código caduca en segundos y no sirve.
              </p>
            </div>

            {/* Botones rápidos de control */}
            <div className="mt-4 grid w-full grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleToggleDoor}
                className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                  isOpen
                    ? 'border border-[#FF2E43]/40 bg-[#FF2E43]/15 text-[#FF4659] hover:bg-[#FF2E43]/25'
                    : 'bg-emerald-500 text-black hover:bg-emerald-400'
                }`}
              >
                {isOpen ? <Lock className="h-3.5 w-3.5" /> : <LockOpen className="h-3.5 w-3.5" />}
                {isOpen ? 'Cerrar puerta' : 'Abrir puerta'}
              </button>

              <button
                type="button"
                onClick={() => void refreshAll()}
                disabled={loading}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                Rotar QR ya
              </button>
            </div>

            <button
              type="button"
              onClick={handleBurnOldQrs}
              className="mt-2 inline-flex items-center gap-1 text-[11px] text-white/45 hover:text-[#FF4659]"
            >
              <ShieldAlert className="h-3 w-3" />
              Anular inmediatamente cualquier QR anterior
            </button>
          </div>

          {/* COLUMNA DERECHA: ENLACE DE 1 USO + ALUMNOS CONECTADOS */}
          <div className="flex flex-col space-y-5">
            {/* Generador de enlaces de 1 solo uso */}
            <div className="rounded-2xl border border-white/10 bg-[#171A20] p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Link2 className="h-4 w-4 text-[#FF2E43]" />
                <h3 className="text-sm font-bold text-white">Enlace individual (1 solo uso)</h3>
              </div>
              <p className="text-[11px] text-white/55">
                Ideal para el profe o alguien que faltó hoy. Se quema automáticamente en cuanto lo abre una persona.
              </p>

              <form onSubmit={handleCreateSingle} className="flex gap-2">
                <input
                  type="text"
                  value={singleLabel}
                  onChange={(e) => setSingleLabel(e.target.value)}
                  placeholder="Nombre (ej. Profe o Pau)"
                  maxLength={32}
                  className="flex-1 rounded-xl border border-white/10 bg-[#0D0D0F] px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-[#FF2E43] focus:outline-none"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-xl bg-[#FF2E43] px-3.5 py-2 text-xs font-bold text-white transition hover:brightness-110"
                >
                  Generar
                </button>
              </form>

              {generatedSingleUrl && (
                <div className="flex items-center gap-2 rounded-xl border border-[#FF2E43]/30 bg-[#0D0D0F] p-2">
                  <input
                    type="text"
                    readOnly
                    value={generatedSingleUrl}
                    className="flex-1 bg-transparent font-mono text-[11px] text-white/80 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopySingle}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/20"
                  >
                    {copiedSingle ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedSingle ? 'Copiado' : 'Copiar'}
                  </button>
                </div>
              )}
            </div>

            {/* Lista en directo de alumnos con prueba de 7 días */}
            <div className="flex-1 rounded-2xl border border-white/10 bg-[#171A20] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#FF2E43]" />
                  Alumnos activados ({summary?.passes.length ?? 0})
                </h3>
                <span className="text-[11px] text-white/45">Se actualiza en directo</span>
              </div>

              {!summary || summary.passes.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/10 bg-[#0D0D0F]/60 p-6 text-center text-xs text-white/45">
                  Aún nadie ha escaneado el QR. Cuando tus compañeros escaneen aparecerán aquí en directo.
                </div>
              ) : (
                <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                  {summary.passes.map((p) => (
                    <div
                      key={p.passId}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-[#0D0D0F]/80 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-xs font-semibold text-white">{p.name}</span>
                          <span className="rounded-full bg-white/5 px-1.5 py-0.5 text-[9px] uppercase text-white/50">
                            {p.source === 'single_link' ? '1 uso' : 'QR'}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[10px] font-mono text-white/45">
                          {p.revoked
                            ? 'Revocado'
                            : p.expired
                              ? 'Prueba finalizada'
                              : `Quedan ${formatRemainingTrial(p.remainingMs)}`}
                        </p>
                      </div>

                      {!p.revoked && (
                        <button
                          type="button"
                          onClick={() => void handleRevoke(p.passId, p.name)}
                          title="Revocar acceso"
                          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-medium text-white/60 hover:border-[#FF2E43]/40 hover:bg-[#FF2E43]/15 hover:text-[#FF4659]"
                        >
                          <Trash2 className="h-3 w-3" />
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
