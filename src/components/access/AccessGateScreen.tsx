import jsQR from 'jsqr';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock,
  KeyRound,
  Keyboard,
  Loader2,
  Lock,
  QrCode,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  adminLogin,
  redeemInvite,
  type AccessStatusResponse,
} from '../../services/accessClient';

interface AccessGateScreenProps {
  access: AccessStatusResponse;
  inviteCode: string | null;
  onUnlocked: (openProjector?: boolean) => Promise<void>;
}

type EntryView = 'landing' | 'scanner' | 'manual' | 'confirm';

function extractInviteFromScan(raw: string): string {
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed) || trimmed.includes('invite=')) {
    try {
      const parsed = new URL(
        trimmed.startsWith('http') ? trimmed : `https://reca.local/${trimmed.replace(/^\/+/, '')}`
      );
      const token = parsed.searchParams.get('invite');
      if (token) return token.trim();
    } catch {
      // keep trimmed
    }
  }
  return trimmed;
}

export function AccessGateScreen({ access, inviteCode, onUnlocked }: AccessGateScreenProps) {
  const [view, setView] = useState<EntryView>(inviteCode ? 'confirm' : 'landing');
  const [activeCode, setActiveCode] = useState<string>(inviteCode || '');
  const [manualInput, setManualInput] = useState('');
  const [studentName, setStudentName] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [granted, setGranted] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  // Estado del escáner de cámara en vivo
  const [cameraStatus, setCameraStatus] = useState<'starting' | 'scanning' | 'denied' | 'unsupported'>('starting');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  // Acceso discreto de creador (footer)
  const [showAdminPin, setShowAdminPin] = useState(false);
  const [pin, setPin] = useState('');
  const [pinLoading, setPinLoading] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (inviteCode) {
      setActiveCode(inviteCode);
      setView('confirm');
      setFeedbackError(null);
    }
  }, [inviteCode]);

  useEffect(() => {
    if (view !== 'scanner') {
      stopCamera();
      return;
    }

    let cancelled = false;
    setCameraStatus('starting');
    setFeedbackError(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraStatus('unsupported');
      return;
    }

    navigator.mediaDevices
      .getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 720 },
          height: { ideal: 720 },
        },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        video.setAttribute('playsinline', 'true');
        void video.play().then(() => {
          if (cancelled) return;
          setCameraStatus('scanning');

          let lastScanAt = 0;
          const scanLoop = (ts: number) => {
            if (cancelled) return;
            if (ts - lastScanAt >= 160 && video.readyState === video.HAVE_ENOUGH_DATA) {
              lastScanAt = ts;
              const canvas = canvasRef.current;
              if (canvas && video.videoWidth > 0 && video.videoHeight > 0) {
                const w = Math.min(480, video.videoWidth);
                const h = Math.round((w / video.videoWidth) * video.videoHeight);
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d', { willReadFrequently: true });
                if (ctx) {
                  ctx.drawImage(video, 0, 0, w, h);
                  const imageData = ctx.getImageData(0, 0, w, h);
                  const detected = jsQR(imageData.data, w, h, {
                    inversionAttempts: 'dontInvert',
                  });
                  if (detected?.data) {
                    const extracted = extractInviteFromScan(detected.data);
                    stopCamera();
                    setActiveCode(extracted);
                    setView('confirm');
                    setFeedbackError(null);
                    return;
                  }
                }
              }
            }
            rafRef.current = requestAnimationFrame(scanLoop);
          };
          rafRef.current = requestAnimationFrame(scanLoop);
        });
      })
      .catch(() => {
        if (!cancelled) {
          setCameraStatus('denied');
        }
      });

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [view, stopCamera]);

  const submitRedeem = async (codeToUse: string) => {
    const cleanCode = codeToUse.trim();
    if (!cleanCode || submitting) return;
    setSubmitting(true);
    setFeedbackError(null);
    try {
      await redeemInvite({
        code: cleanCode,
        studentName: studentName.trim() || 'Alumno 1r Comerç',
      });
      if (typeof window !== 'undefined') {
        window.history.replaceState({}, '', `${window.location.pathname}${window.location.hash}`);
      }
      setGranted(true);
      window.setTimeout(() => {
        void onUnlocked(false);
      }, 450);
    } catch (err) {
      setFeedbackError(
        err instanceof Error ? err.message : 'Código no válido o caducado. Inténtalo de nuevo.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitRedeem(activeCode);
  };

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitRedeem(manualInput);
  };

  const handleAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!pin.trim() || pinLoading) return;
    setPinLoading(true);
    setPinError(null);
    try {
      await adminLogin(pin.trim());
      await onUnlocked(true);
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'PIN incorrecto.');
    } finally {
      setPinLoading(false);
    }
  };

  const isExpired = access.status === 'expired';
  const isRevoked = access.status === 'revoked';

  return (
    <div className="relative flex min-h-[100dvh] w-full flex-col justify-between overflow-x-hidden bg-[#0B0C10] px-4 py-6 text-[#F5F5F7]">
      {/* Luz superior muy sutil */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-72"
        style={{
          background:
            'radial-gradient(ellipse 70% 50% at 50% -15%, rgba(244, 63, 94, 0.14), transparent 72%)',
        }}
      />

      {/* Bloque principal centrado, cómodo para el pulgar */}
      <main className="relative z-10 mx-auto my-auto flex w-full max-w-[400px] flex-col gap-5">
        {/* Cabecera limpia y legible */}
        <div className="text-center">
          <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full border border-[#1E212B] bg-[#14161D] px-3 py-1 text-[11px] font-semibold tracking-wide text-[#D1D5DB]">
            <span className="h-2 w-2 rounded-full bg-[#F43F5E]" />
            Salesians · 1r Comerç
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-white">Reca</h1>
          <p className="mt-1 text-sm text-[#9CA3AF]">
            Prueba gratuita de 7 días para clase
          </p>
        </div>

        {/* Tarjeta principal en capas (#14161D + borde #1E212B) */}
        <section className="rounded-[24px] border border-[#1E212B] bg-[#14161D] p-5 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)]">
          {/* ESTADO CONCEDIDO */}
          {granted ? (
            <div className="flex flex-col items-center py-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h2 className="mt-3 text-lg font-bold text-white">¡Acceso concedido!</h2>
              <p className="mt-1 text-sm text-[#9CA3AF]">Abriendo tu prueba de 7 días...</p>
            </div>
          ) : view === 'scanner' ? (
            /* VISTA ESCÁNER DE CÁMARA EN VIVO */
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Camera className="h-4 w-4 text-[#FB7185]" />
                  <h2 className="text-sm font-bold text-white">Escanea el QR de la pantalla</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setView('landing')}
                  aria-label="Cerrar cámara"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#1E212B] bg-[#0B0C10] text-[#9CA3AF] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {cameraStatus === 'denied' || cameraStatus === 'unsupported' ? (
                <div className="rounded-2xl border border-[#F43F5E]/35 bg-[#F43F5E]/10 p-4 text-center space-y-3">
                  <AlertCircle className="mx-auto h-7 w-7 text-[#FB7185]" />
                  <p className="text-sm font-semibold text-white">
                    {cameraStatus === 'denied'
                      ? 'Permiso de cámara denegado'
                      : 'Cámara no disponible aquí'}
                  </p>
                  <p className="text-xs text-[#D1D5DB]">
                    Usa el código de 6 dígitos que aparece debajo del QR.
                  </p>
                  <button
                    type="button"
                    onClick={() => setView('manual')}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F43F5E] px-4 text-sm font-bold text-white transition hover:bg-[#FB7185] active:scale-[0.98]"
                  >
                    <Keyboard className="h-4 w-4" />
                    Introducir código manual
                  </button>
                </div>
              ) : (
                <>
                  <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-[#1E212B] bg-[#0B0C10]">
                    <video
                      ref={videoRef}
                      muted
                      playsInline
                      className="h-full w-full object-cover"
                    />
                    <canvas ref={canvasRef} className="hidden" />

                    {/* Marco guía de escaneo */}
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div className="h-52 w-52 rounded-2xl border-2 border-[#F43F5E] shadow-[0_0_0_9999px_rgba(11,12,16,0.45)]" />
                    </div>

                    {cameraStatus === 'starting' && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#0B0C10]/85 text-xs text-[#D1D5DB]">
                        <Loader2 className="h-6 w-6 animate-spin text-[#F43F5E]" />
                        <span>Abriendo cámara...</span>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setView('manual')}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[#1E212B] bg-[#0B0C10] px-4 text-sm font-semibold text-[#D1D5DB] transition hover:border-[#2E3342] hover:text-white active:scale-[0.98]"
                  >
                    <Keyboard className="h-4 w-4" />
                    Prefiero escribir el código manual
                  </button>
                </>
              )}
            </div>
          ) : view === 'manual' ? (
            /* VISTA CÓDIGO MANUAL (6 DÍGITOS O ENLACE) */
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Keyboard className="h-4 w-4 text-[#FB7185]" />
                  <h2 className="text-base font-bold text-white">Código de clase</h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFeedbackError(null);
                    setView('landing');
                  }}
                  aria-label="Volver"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#1E212B] bg-[#0B0C10] text-[#9CA3AF] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label htmlFor="manual-code" className="block text-xs font-medium text-[#9CA3AF]">
                    Código de 6 dígitos o enlace
                  </label>
                  <input
                    id="manual-code"
                    type="text"
                    value={manualInput}
                    onChange={(e) => setManualInput(e.target.value)}
                    placeholder="Ej: 482 915"
                    autoFocus
                    required
                    className="min-h-[50px] w-full rounded-2xl border border-[#1E212B] bg-[#0B0C10] px-4 font-mono text-base tracking-widest text-white placeholder:font-sans placeholder:tracking-normal placeholder:text-[#6B7280] focus:border-[#F43F5E] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="manual-name" className="block text-xs font-medium text-[#9CA3AF]">
                    Tu nombre
                  </label>
                  <input
                    id="manual-name"
                    type="text"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Ej: Marc, Lucía..."
                    maxLength={32}
                    required
                    className="min-h-[48px] w-full rounded-2xl border border-[#1E212B] bg-[#0B0C10] px-4 text-sm text-white placeholder:text-[#6B7280] focus:border-[#F43F5E] focus:outline-none"
                  />
                </div>
              </div>

              {feedbackError && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-[#F43F5E]/40 bg-[#F43F5E]/10 p-3 text-xs text-red-100">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FB7185]" />
                  <span>{feedbackError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F43F5E] px-4 text-sm font-bold text-white shadow-[0_10px_24px_-8px_rgba(244,63,94,0.65)] transition hover:bg-[#FB7185] active:scale-[0.98] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Verificando código...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Activar 7 días gratis
                  </>
                )}
              </button>
            </form>
          ) : view === 'confirm' && activeCode ? (
            /* VISTA CONFIRMACIÓN TRAS ESCANEAR QR O ABRIR ENLACE */
            <form onSubmit={handleConfirmSubmit} className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#1E212B] bg-[#0B0C10] text-[#FB7185]">
                  <QrCode className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">QR detectado</h2>
                  <p className="text-xs text-[#9CA3AF]">Activa tus 7 días en este móvil</p>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="confirm-name" className="block text-xs font-medium text-[#9CA3AF]">
                  Tu nombre en clase
                </label>
                <input
                  id="confirm-name"
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="Ej: Marc, Lucía, Álex..."
                  maxLength={32}
                  autoFocus
                  required
                  className="min-h-[50px] w-full rounded-2xl border border-[#1E212B] bg-[#0B0C10] px-4 text-sm text-white placeholder:text-[#6B7280] focus:border-[#F43F5E] focus:outline-none"
                />
              </div>

              {feedbackError && (
                <div className="space-y-2.5 rounded-2xl border border-[#F43F5E]/40 bg-[#F43F5E]/10 p-3.5 text-xs text-red-100">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FB7185]" />
                    <span>{feedbackError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFeedbackError(null);
                      setView('scanner');
                    }}
                    className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#F43F5E]/40 bg-[#0B0C10]/60 text-xs font-semibold text-white hover:bg-[#0B0C10]"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Volver a escanear QR en directo
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F43F5E] px-4 text-sm font-bold text-white shadow-[0_10px_24px_-8px_rgba(244,63,94,0.65)] transition hover:bg-[#FB7185] active:scale-[0.98] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Activando pase...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Activar mis 7 días gratis
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveCode('');
                  setFeedbackError(null);
                  setView('landing');
                }}
                className="flex min-h-[44px] w-full items-center justify-center text-xs font-medium text-[#9CA3AF] hover:text-white"
              >
                Usar otro método
              </button>
            </form>
          ) : (
            /* VISTA DE ENTRADA PRINCIPAL CON CTA CLARO + ALTERNATIVA MANUAL */
            <div className="space-y-5">
              <div className="flex flex-col items-center text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#1E212B] bg-[#0B0C10] text-[#FB7185]">
                  {isExpired ? (
                    <Clock className="h-7 w-7" />
                  ) : isRevoked ? (
                    <Lock className="h-7 w-7" />
                  ) : (
                    <QrCode className="h-7 w-7" />
                  )}
                </div>

                <h2 className="mt-3.5 text-lg font-bold text-white">
                  {isExpired
                    ? 'Tu prueba de 7 días terminó'
                    : isRevoked
                      ? 'Acceso desactivado'
                      : 'Escanea el QR de clase'}
                </h2>

                <p className="mt-1 text-sm text-[#9CA3AF]">
                  {isExpired
                    ? 'Habla con David para renovar tu acceso.'
                    : isRevoked
                      ? 'Contacta con el creador para reactivarlo.'
                      : 'Apunta al proyector para desbloquear Reca.'}
                </p>
              </div>

              {/* Botones táctiles >= 48px al alcance del pulgar */}
              {!isExpired && !isRevoked && (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setFeedbackError(null);
                      setView('scanner');
                    }}
                    className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F43F5E] px-4 text-sm font-bold text-white shadow-[0_10px_24px_-8px_rgba(244,63,94,0.65)] transition hover:bg-[#FB7185] active:scale-[0.98]"
                  >
                    <Camera className="h-4 w-4" />
                    Abrir cámara para escanear
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setFeedbackError(null);
                      setView('manual');
                    }}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[#1E212B] bg-[#0B0C10] px-4 text-sm font-semibold text-[#D1D5DB] transition hover:border-[#2E3342] hover:text-white active:scale-[0.98]"
                  >
                    <Keyboard className="h-4 w-4" />
                    Introducir código manual
                  </button>
                </div>
              )}

              {/* Badges cortos y legibles (máximo 6-8 palabras) */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="flex items-center gap-2 rounded-xl border border-[#1E212B] bg-[#0B0C10] px-3 py-2.5 text-xs text-[#D1D5DB]">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#FB7185]" />
                  <span>QR en directo</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-[#1E212B] bg-[#0B0C10] px-3 py-2.5 text-xs text-[#D1D5DB]">
                  <Clock className="h-4 w-4 shrink-0 text-[#FB7185]" />
                  <span>7 días por móvil</span>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Footer discreto: separación total del rol de creador */}
      <footer className="relative z-10 mx-auto mt-6 w-full max-w-[400px] text-center">
        {!showAdminPin ? (
          <button
            type="button"
            onClick={() => setShowAdminPin(true)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-xs font-medium text-[#9CA3AF] transition hover:bg-[#14161D] hover:text-white"
          >
            <KeyRound className="h-3.5 w-3.5" />
            Proyector QR (solo creador)
          </button>
        ) : (
          <form
            onSubmit={handleAdminSubmit}
            className="rounded-2xl border border-[#1E212B] bg-[#14161D] p-4 text-left space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white">Acceso de creador</span>
              <button
                type="button"
                onClick={() => {
                  setShowAdminPin(false);
                  setPinError(null);
                }}
                className="text-xs text-[#9CA3AF] hover:text-white"
              >
                Cancelar
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="password"
                inputMode="numeric"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="PIN"
                autoFocus
                className="min-h-[48px] flex-1 rounded-xl border border-[#1E212B] bg-[#0B0C10] px-3.5 text-sm text-white placeholder:text-[#6B7280] focus:border-[#F43F5E] focus:outline-none"
              />
              <button
                type="submit"
                disabled={pinLoading}
                className="min-h-[48px] rounded-xl bg-[#F43F5E] px-5 text-sm font-bold text-white transition hover:bg-[#FB7185] disabled:opacity-60"
              >
                {pinLoading ? '...' : 'Entrar'}
              </button>
            </div>
            {pinError && <p className="text-xs text-[#FB7185]">{pinError}</p>}
          </form>
        )}
      </footer>
    </div>
  );
}
