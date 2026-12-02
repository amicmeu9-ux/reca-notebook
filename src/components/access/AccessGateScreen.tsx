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

  const [cameraStatus, setCameraStatus] = useState<'starting' | 'scanning' | 'denied' | 'unsupported'>('starting');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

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
    <div className="relative flex min-h-[100dvh] w-full flex-col justify-between overflow-x-hidden bg-[#09090B] px-4 py-6 text-[#F5F5F7]">
      <main className="relative z-10 mx-auto my-auto flex w-full max-w-[400px] flex-col gap-5">
        {/* Cabecera minimalista */}
        <div className="text-center">
          <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full border border-[#27272A] bg-[#121215] px-3 py-1 text-[11px] font-medium tracking-wide text-[#D4D4D8]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#FFFFFF]" />
            Salesians · 1º Comercio
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#FFFFFF]">Reca</h1>
          <p className="mt-1 text-sm text-[#9CA3AF]">
            Prueba gratuita de 7 días para clase
          </p>
        </div>

        {/* Tarjeta principal (#121215 + borde 1px solid #27272A) */}
        <section className="rounded-[24px] border border-[#27272A] bg-[#121215] p-5">
          {granted ? (
            <div className="flex flex-col items-center py-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#27272A] bg-[#09090B] text-[#FFFFFF]">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <h2 className="mt-3 text-lg font-bold text-[#FFFFFF]">Acceso concedido</h2>
              <p className="mt-1 text-sm text-[#9CA3AF]">Abriendo tu prueba de 7 días...</p>
            </div>
          ) : view === 'scanner' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Camera className="h-4 w-4 text-[#D4D4D8]" />
                  <h2 className="text-sm font-semibold text-[#FFFFFF]">Escanea el QR de la pantalla</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setView('landing')}
                  aria-label="Cerrar cámara"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#27272A] bg-[#09090B] text-[#9CA3AF] hover:text-[#FFFFFF]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {cameraStatus === 'denied' || cameraStatus === 'unsupported' ? (
                <div className="space-y-3 rounded-2xl border border-[#FF4545]/40 bg-[#FF4545]/10 p-4 text-center">
                  <AlertCircle className="mx-auto h-7 w-7 text-[#FF4545]" />
                  <p className="text-sm font-semibold text-[#FFFFFF]">
                    {cameraStatus === 'denied'
                      ? 'Permiso de cámara denegado'
                      : 'Cámara no disponible aquí'}
                  </p>
                  <p className="text-xs text-[#D4D4D8]">
                    Usa el código de 6 dígitos que sale debajo del QR.
                  </p>
                  <button
                    type="button"
                    onClick={() => setView('manual')}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#FFFFFF] px-4 text-sm font-semibold text-[#09090B] transition hover:bg-[#E4E4E7] active:scale-[0.98]"
                  >
                    <Keyboard className="h-4 w-4" />
                    Introducir código manual
                  </button>
                </div>
              ) : (
                <>
                  <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-[#27272A] bg-[#09090B]">
                    <video
                      ref={videoRef}
                      muted
                      playsInline
                      className="h-full w-full object-cover"
                    />
                    <canvas ref={canvasRef} className="hidden" />

                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div className="h-52 w-52 rounded-2xl border-2 border-[#FFFFFF] shadow-[0_0_0_9999px_rgba(9,9,11,0.5)]" />
                    </div>

                    {cameraStatus === 'starting' && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#09090B]/85 text-xs text-[#D4D4D8]">
                        <Loader2 className="h-6 w-6 animate-spin text-[#FFFFFF]" />
                        <span>Abriendo cámara...</span>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setView('manual')}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[#27272A] bg-[#09090B] px-4 text-sm font-semibold text-[#D4D4D8] transition hover:border-[#3F3F46] hover:text-[#FFFFFF] active:scale-[0.98]"
                  >
                    <Keyboard className="h-4 w-4" />
                    Prefiero escribir el código manual
                  </button>
                </>
              )}
            </div>
          ) : view === 'manual' ? (
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Keyboard className="h-4 w-4 text-[#D4D4D8]" />
                  <h2 className="text-base font-semibold text-[#FFFFFF]">Código de clase</h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFeedbackError(null);
                    setView('landing');
                  }}
                  aria-label="Volver"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#27272A] bg-[#09090B] text-[#9CA3AF] hover:text-[#FFFFFF]"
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
                    className="min-h-[50px] w-full rounded-2xl border border-[#27272A] bg-[#09090B] px-4 font-mono text-base tracking-widest text-[#FFFFFF] placeholder:font-sans placeholder:tracking-normal placeholder:text-[#71717A] focus:border-[#FFFFFF] focus:outline-none"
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
                    className="min-h-[48px] w-full rounded-2xl border border-[#27272A] bg-[#09090B] px-4 text-sm text-[#FFFFFF] placeholder:text-[#71717A] focus:border-[#FFFFFF] focus:outline-none"
                  />
                </div>
              </div>

              {feedbackError && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-[#FF4545]/40 bg-[#FF4545]/10 p-3 text-xs text-[#FFFFFF]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF4545]" />
                  <span>{feedbackError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#FFFFFF] px-4 text-sm font-semibold text-[#09090B] transition hover:bg-[#E4E4E7] active:scale-[0.98] disabled:opacity-60"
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
            <form onSubmit={handleConfirmSubmit} className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#27272A] bg-[#09090B] text-[#FFFFFF]">
                  <QrCode className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-[#FFFFFF]">QR detectado</h2>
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
                  className="min-h-[50px] w-full rounded-2xl border border-[#27272A] bg-[#09090B] px-4 text-sm text-[#FFFFFF] placeholder:text-[#71717A] focus:border-[#FFFFFF] focus:outline-none"
                />
              </div>

              {feedbackError && (
                <div className="space-y-2.5 rounded-2xl border border-[#FF4545]/40 bg-[#FF4545]/10 p-3.5 text-xs text-[#FFFFFF]">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF4545]" />
                    <span>{feedbackError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFeedbackError(null);
                      setView('scanner');
                    }}
                    className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#27272A] bg-[#09090B] text-xs font-semibold text-[#FFFFFF] hover:border-[#3F3F46]"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Volver a escanear QR en directo
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#FFFFFF] px-4 text-sm font-semibold text-[#09090B] transition hover:bg-[#E4E4E7] active:scale-[0.98] disabled:opacity-60"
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
                className="flex min-h-[44px] w-full items-center justify-center text-xs font-medium text-[#9CA3AF] hover:text-[#FFFFFF]"
              >
                Usar otro método
              </button>
            </form>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-col items-center text-center">
                <div
                  className={`flex h-14 w-14 items-center justify-center rounded-2xl border bg-[#09090B] ${
                    isExpired || isRevoked
                      ? 'border-[#FF4545]/40 text-[#FF4545]'
                      : 'border-[#27272A] text-[#FFFFFF]'
                  }`}
                >
                  {isExpired ? (
                    <Clock className="h-7 w-7" />
                  ) : isRevoked ? (
                    <Lock className="h-7 w-7" />
                  ) : (
                    <QrCode className="h-7 w-7" />
                  )}
                </div>

                <h2 className="mt-3.5 text-lg font-bold text-[#FFFFFF]">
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

              {!isExpired && !isRevoked && (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setFeedbackError(null);
                      setView('scanner');
                    }}
                    className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#FFFFFF] px-4 text-sm font-semibold text-[#09090B] transition hover:bg-[#E4E4E7] active:scale-[0.98]"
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
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[#27272A] bg-[#09090B] px-4 text-sm font-semibold text-[#D4D4D8] transition hover:border-[#3F3F46] hover:text-[#FFFFFF] active:scale-[0.98]"
                  >
                    <Keyboard className="h-4 w-4" />
                    Introducir código manual
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="flex items-center gap-2 rounded-xl border border-[#27272A] bg-[#09090B] px-3 py-2.5 text-xs text-[#D4D4D8]">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#A1A1AA]" />
                  <span>QR en directo</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-[#27272A] bg-[#09090B] px-3 py-2.5 text-xs text-[#D4D4D8]">
                  <Clock className="h-4 w-4 shrink-0 text-[#A1A1AA]" />
                  <span>7 días por móvil</span>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Footer discreto de creador */}
      <footer className="relative z-10 mx-auto mt-6 w-full max-w-[400px] text-center">
        {!showAdminPin ? (
          <button
            type="button"
            onClick={() => setShowAdminPin(true)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-xs font-medium text-[#9CA3AF] transition hover:bg-[#121215] hover:text-[#FFFFFF]"
          >
            <KeyRound className="h-3.5 w-3.5" />
            Proyector QR (solo creador)
          </button>
        ) : (
          <form
            onSubmit={handleAdminSubmit}
            className="space-y-3 rounded-2xl border border-[#27272A] bg-[#121215] p-4 text-left"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#FFFFFF]">Acceso de creador</span>
              <button
                type="button"
                onClick={() => {
                  setShowAdminPin(false);
                  setPinError(null);
                }}
                className="text-xs text-[#9CA3AF] hover:text-[#FFFFFF]"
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
                className="min-h-[48px] flex-1 rounded-xl border border-[#27272A] bg-[#09090B] px-3.5 text-sm text-[#FFFFFF] placeholder:text-[#71717A] focus:border-[#FFFFFF] focus:outline-none"
              />
              <button
                type="submit"
                disabled={pinLoading}
                className="min-h-[48px] rounded-xl bg-[#FFFFFF] px-5 text-sm font-semibold text-[#09090B] transition hover:bg-[#E4E4E7] disabled:opacity-60"
              >
                {pinLoading ? '...' : 'Entrar'}
              </button>
            </div>
            {pinError && <p className="text-xs text-[#FF4545]">{pinError}</p>}
          </form>
        )}
      </footer>
    </div>
  );
}
