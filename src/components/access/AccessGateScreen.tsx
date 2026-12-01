import {
  AlertCircle,
  CheckCircle2,
  Clock,
  KeyRound,
  Loader2,
  Lock,
  QrCode,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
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

export function AccessGateScreen({ access, inviteCode, onUnlocked }: AccessGateScreenProps) {
  const [studentName, setStudentName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showAdminPin, setShowAdminPin] = useState(false);
  const [pin, setPin] = useState('');
  const [pinLoading, setPinLoading] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  const handleRedeem = async (e: FormEvent) => {
    e.preventDefault();
    if (!inviteCode || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await redeemInvite({
        code: inviteCode,
        studentName: studentName.trim() || 'Alumno 1r Comerç',
      });
      // Limpia ?invite=... de la barra de direcciones para evitar que copien/peguen el enlace
      if (typeof window !== 'undefined') {
        const cleanUrl = `${window.location.pathname}${window.location.hash}`;
        window.history.replaceState({}, '', cleanUrl);
      }
      await onUnlocked(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo activar la prueba de 7 días.');
    } finally {
      setSubmitting(false);
    }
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
    <div className="relative flex min-h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#0D0D0F] px-4 py-8 text-[#F5F5F7]">
      {/* Luz roja sutil superior */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-80"
        style={{
          background:
            'radial-gradient(ellipse 75% 55% at 50% -10%, rgba(255, 46, 67, 0.16), transparent 72%)',
        }}
      />

      <div className="relative z-10 w-full max-w-[400px] space-y-5">
        {/* Cabecera de marca */}
        <div className="text-center">
          <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full border border-[#FF2E43]/30 bg-[#FF2E43]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#FF2E43]">
            <span className="h-2 w-2 rounded-full bg-[#FF2E43] animate-pulse" />
            Salesians · 1r Comerç
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-white">Reca</h1>
          <p className="mt-1 text-xs text-white/50">
            Tu horario, exámenes y notas por voz al instante
          </p>
        </div>

        {/* Tarjeta principal: Canje de QR o Puerta privada */}
        <div className="rounded-[28px] border border-white/10 bg-[#14161A]/95 p-6 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.85)] backdrop-blur-xl">
          {inviteCode ? (
            <form onSubmit={handleRedeem} className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FF2E43]/15 border border-[#FF2E43]/30 text-[#FF2E43]">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">Invitación de clase detectada</h2>
                  <p className="mt-0.5 text-xs text-white/60 leading-relaxed">
                    Activa tu <span className="text-white font-semibold">prueba gratuita de 7 días</span> vinculada a este dispositivo.
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reca-student-name" className="block text-[11px] font-semibold uppercase tracking-wider text-white/50">
                  Tu nombre en clase
                </label>
                <input
                  id="reca-student-name"
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="Ej: Marc, Lucía, Álex..."
                  maxLength={32}
                  required
                  autoFocus
                  className="w-full rounded-xl border border-white/10 bg-[#0D0D0F] px-3.5 py-3 text-sm text-white placeholder:text-white/35 focus:border-[#FF2E43] focus:outline-none"
                />
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-[#FF2E43]/35 bg-[#FF2E43]/10 p-3 text-xs text-red-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF2E43]" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#FF4659] to-[#FF2E43] py-3.5 text-sm font-bold text-white shadow-[0_10px_24px_-6px_rgba(255,46,67,0.6)] transition hover:brightness-105 active:scale-[0.98] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Verificando QR en directo...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Activar mis 7 días gratis
                  </>
                )}
              </button>

              <div className="flex items-center justify-center gap-2 pt-1 text-[11px] text-white/45">
                <ShieldCheck className="h-3.5 w-3.5 text-[#FF2E43]" />
                <span>QR dinámico anti-foto · 1 pase de 7 días por móvil</span>
              </div>
            </form>
          ) : (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-[#FF2E43]">
                {isExpired ? (
                  <Clock className="h-7 w-7" />
                ) : isRevoked ? (
                  <Lock className="h-7 w-7" />
                ) : (
                  <QrCode className="h-7 w-7" />
                )}
              </div>

              <div>
                <h2 className="text-lg font-bold text-white">
                  {isExpired
                    ? 'Tu prueba de 7 días ha terminado'
                    : isRevoked
                      ? 'Acceso desactivado'
                      : 'Acceso exclusivo con QR de clase'}
                </h2>
                <p className="mt-1.5 text-xs text-white/60 leading-relaxed">
                  {isExpired
                    ? 'Gracias por probar Reca en 1r Comerç. Habla con David si quieres continuar usando la app.'
                    : isRevoked
                      ? 'El administrador ha revocado el pase de este dispositivo.'
                      : 'Escanea con tu cámara el código QR en directo que proyecta David en clase para desbloquear tu prueba gratis de 7 días.'}
                </p>
              </div>

              <div className="rounded-2xl border border-white/5 bg-[#0D0D0F]/80 p-3.5 text-left text-[11px] text-white/55 space-y-1.5">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#FF2E43]" />
                  <span>El QR cambia cada 25 segundos (las fotos caducan)</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-[#FF2E43]" />
                  <span>7 días exactos controlados desde el servidor</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Acceso discreto para el creador (David) */}
        <div className="text-center">
          {!showAdminPin ? (
            <button
              type="button"
              onClick={() => setShowAdminPin(true)}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-white/40 transition hover:bg-white/5 hover:text-white/80"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Soy el creador (Abrir Proyector QR)
            </button>
          ) : (
            <form
              onSubmit={handleAdminSubmit}
              className="rounded-2xl border border-white/10 bg-[#14161A] p-4 text-left space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">Acceso de creador</span>
                <button
                  type="button"
                  onClick={() => {
                    setShowAdminPin(false);
                    setPinError(null);
                  }}
                  className="text-[11px] text-white/45 hover:text-white"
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
                  placeholder="PIN de creador"
                  autoFocus
                  className="flex-1 rounded-xl border border-white/10 bg-[#0D0D0F] px-3 py-2 text-sm text-white placeholder:text-white/35 focus:border-[#FF2E43] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={pinLoading}
                  className="rounded-xl bg-[#FF2E43] px-4 py-2 text-xs font-bold text-white transition hover:brightness-110 disabled:opacity-60"
                >
                  {pinLoading ? '...' : 'Entrar'}
                </button>
              </div>
              {pinError && <p className="text-[11px] text-[#FF4659]">{pinError}</p>}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
