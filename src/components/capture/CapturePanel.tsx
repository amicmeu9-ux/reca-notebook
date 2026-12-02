import { ArrowUp, CheckCircle2, Loader2, Mic, Radio, Square } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import type {
  HandsFreeStatus,
  RecordedAudioPayload,
  StartRecordingOptions,
} from '../../hooks/useVoiceCapture';
import { processBrainDumpAi, processQuickVoiceAi } from '../../services/ai/geminiClient';
import type {
  AiExtractionResponse,
  ExtractedTaskDraft,
  NotebookTask,
  TaskSource,
} from '../../types/notebook';

interface CapturePanelProps {
  compact?: boolean;
  isRecording: boolean;
  elapsedSec: number;
  audioLevel: number;
  frequencyBands?: number[];
  liveTranscript: string;
  micError: string | null;
  speechSupported: boolean;
  handsFreeEnabled: boolean;
  handsFreeStatus: HandsFreeStatus;
  handsFreeBuffer: string;
  lastWakeResult: AiExtractionResponse | null;
  onStartRecording: (options?: StartRecordingOptions) => Promise<void>;
  onStopRecording: () => Promise<RecordedAudioPayload | null>;
  onToggleHandsFree: (next?: boolean) => void;
  onClearMicError: () => void;
  onAddTasks: (drafts: ExtractedTaskDraft[], source: TaskSource) => Promise<NotebookTask[]>;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

function looksLikeMultiTask(text: string): boolean {
  const clean = text.trim();
  if (clean.length > 70) return true;
  return /\b(y también|también|además|y luego|luego|por otro lado)\b|[,;\n]/i.test(clean);
}

export function CapturePanel({
  compact = false,
  isRecording,
  elapsedSec,
  audioLevel,
  frequencyBands = [],
  liveTranscript,
  micError,
  speechSupported,
  handsFreeEnabled,
  handsFreeStatus,
  handsFreeBuffer,
  lastWakeResult,
  onStartRecording,
  onStopRecording,
  onToggleHandsFree,
  onClearMicError,
  onAddTasks,
  onNotify,
}: CapturePanelProps) {
  const [processing, setProcessing] = useState(false);
  const [quickLine, setQuickLine] = useState('');
  const [latestResult, setLatestResult] = useState<AiExtractionResponse | null>(null);
  const stoppingRef = useRef(false);
  const stopAndProcessRef = useRef<() => Promise<void>>(async () => {});

  const displayedResult = latestResult || lastWakeResult;

  const executeCapture = async (payload: {
    text?: string;
    audioBase64?: string;
    mimeType?: string;
  }) => {
    setProcessing(true);
    try {
      const text = payload.text?.trim() || '';
      const isMulti = text ? looksLikeMultiTask(text) : false;

      const res = isMulti
        ? await processBrainDumpAi({
            transcript: text || undefined,
            audioBase64: payload.audioBase64,
            mimeType: payload.mimeType,
          })
        : await processQuickVoiceAi({
            text: text || undefined,
            audioBase64: payload.audioBase64,
            mimeType: payload.mimeType,
          });

      if (res.tasks.length > 0) {
        await onAddTasks(res.tasks, isMulti ? 'brain_dump' : 'voice_quick');
        setLatestResult(res);
        onNotify(
          res.tasks.length === 1
            ? `Guardado: ${res.tasks[0].title}`
            : `Guardadas ${res.tasks.length} tareas.`,
          'success'
        );
      } else {
        onNotify('No se detectó ninguna tarea clara. Inténtalo de nuevo.', 'warning');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error al analizar la captura.', 'error');
    } finally {
      setProcessing(false);
    }
  };

  const stopAndProcess = async () => {
    if (stoppingRef.current || processing) return;
    stoppingRef.current = true;
    try {
      const recorded = await onStopRecording();
      if (!recorded) return;

      const cleanText = recorded.transcript?.trim() || '';
      const hasLiveText = cleanText.length >= 4;

      if (!cleanText && !recorded.audioBase64) {
        onNotify('No se captó suficiente voz. Habla un poco más cerca.', 'warning');
        return;
      }

      await executeCapture({
        text: cleanText || undefined,
        audioBase64: hasLiveText ? undefined : recorded.audioBase64,
        mimeType: hasLiveText ? undefined : recorded.mimeType,
      });
    } finally {
      stoppingRef.current = false;
    }
  };
  stopAndProcessRef.current = stopAndProcess;

  const handleMicPress = async () => {
    onClearMicError();
    if (processing) return;

    if (!isRecording) {
      await onStartRecording({
        autoStopOnSilence: true,
        onAutoStop: () => {
          void stopAndProcessRef.current();
        },
      });
      return;
    }

    await stopAndProcess();
  };

  const handleQuickLineSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = quickLine.trim();
    if (!clean || processing) return;
    setQuickLine('');
    await executeCapture({ text: clean });
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const ringScale = 1 + audioLevel * 0.36;
  const waveformBands = Array.from({ length: 12 }, (_, idx) => {
    const raw = frequencyBands[idx] ?? 0;
    const centerBias = 1 - Math.abs(idx - 5.5) / 8.5;
    return Math.min(1, Math.max(0, raw * (0.75 + centerBias * 0.45)));
  });

  return (
    <section
      className={
        compact
          ? 'space-y-4 rounded-2xl border border-[#27272A] bg-[#121215] p-4'
          : 'flex min-h-full flex-col justify-between space-y-5 bg-[#09090B] px-5 pb-32 pt-4'
      }
    >
      {/* Cabecera compacta + manos libres */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold tracking-tight text-[#FAFAFA]">
            Captura rápida
          </h2>
          <p className="text-xs text-[#A1A1AA]">
            Habla natural o escribe en una línea. Sin formularios.
          </p>
        </div>

        {speechSupported && (
          <button
            type="button"
            onClick={() => onToggleHandsFree()}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition ${
              handsFreeEnabled
                ? 'border-[#FFFFFF] bg-[#FFFFFF] text-[#09090B]'
                : 'border-[#27272A] bg-[#09090B] text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            <Radio className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Oye Reca</span>
          </button>
        )}
      </div>

      {/* Estado manos libres si está armado */}
      {handsFreeEnabled && (
        <div className="rounded-xl border border-[#27272A] bg-[#09090B] px-3 py-2 text-xs text-[#A1A1AA]">
          <span className="font-mono text-[#FAFAFA]">
            {handsFreeStatus === 'capturing' ? 'Escuchando frase...' : 'Esperando "Oye Reca"'}
          </span>
          {handsFreeBuffer && <p className="mt-1 text-[#FAFAFA]">"{handsFreeBuffer}"</p>}
        </div>
      )}

      {/* Botón central de micrófono (#FF4545 exclusivo cuando activo / principal) */}
      <div className={`flex flex-col items-center justify-center ${compact ? 'py-3' : 'my-auto py-6'}`}>
        <div className="relative flex items-center justify-center">
          {isRecording && (
            <span
              aria-hidden="true"
              style={{ transform: `scale(${ringScale})` }}
              className="pointer-events-none absolute h-32 w-32 rounded-full bg-[#FF4545]/20 transition-transform duration-100"
            />
          )}

          <button
            type="button"
            onClick={() => void handleMicPress()}
            disabled={processing}
            aria-label={isRecording ? 'Detener grabación y guardar' : 'Pulsar para hablar'}
            className={`relative flex items-center justify-center rounded-full transition-all duration-150 active:scale-95 disabled:opacity-60 ${
              compact ? 'h-20 w-20' : 'h-28 w-28'
            } ${
              isRecording
                ? 'bg-[#FF4545] text-[#FFFFFF] shadow-[0_0_32px_rgba(255,69,69,0.5)]'
                : 'border border-[#27272A] bg-[#121215] text-[#FAFAFA] hover:border-[#FF4545] hover:bg-[#FF4545] hover:text-[#FFFFFF]'
            }`}
          >
            {processing ? (
              <Loader2 className="h-7 w-7 animate-spin" strokeWidth={1.75} aria-hidden="true" />
            ) : isRecording ? (
              <Square className="h-6 w-6 fill-current" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Mic className={compact ? 'h-7 w-7' : 'h-9 w-9'} strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Ecualizador técnico de 12 bandas */}
        <div className="mt-4 flex h-5 items-center gap-1" aria-hidden="true">
          {waveformBands.map((band, idx) => (
            <span
              key={idx}
              style={{
                height: `${isRecording ? Math.max(4, Math.round(band * 20)) : 4}px`,
              }}
              className={`w-1 rounded-full transition-all duration-75 ${
                isRecording ? 'bg-[#FF4545]' : 'bg-[#27272A]'
              }`}
            />
          ))}
        </div>

        <p className="mt-2 font-mono text-xs text-[#A1A1AA]">
          {processing
            ? 'Analizando...'
            : isRecording
              ? `${formatTimer(elapsedSec)} · Se guarda sola al callarte`
              : 'Pulsa para dictar una o varias tareas'}
        </p>

        {liveTranscript && isRecording && (
          <p className="mt-2 max-w-xs text-center text-xs text-[#FAFAFA]">"{liveTranscript}"</p>
        )}

        {micError && (
          <p className="mt-2 max-w-xs text-center text-xs text-[#A1A1AA]">{micError}</p>
        )}
      </div>

      {/* Entrada en 1 sola línea de texto natural (sin formularios largos) */}
      <form onSubmit={handleQuickLineSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={quickLine}
          onChange={(e) => setQuickLine(e.target.value)}
          disabled={processing}
          placeholder="Ej: Examen 1229-Compres mañana a las 8:00..."
          className="min-h-[48px] flex-1 rounded-2xl border border-[#27272A] bg-[#09090B] px-4 text-sm text-[#FAFAFA] placeholder:text-[#A1A1AA]/70 focus:border-[#FFFFFF] focus:outline-none"
        />
        <button
          type="submit"
          disabled={processing || !quickLine.trim()}
          aria-label="Guardar nota rápida"
          className="flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-2xl bg-[#FFFFFF] text-[#09090B] transition hover:bg-[#E4E4E7] active:scale-95 disabled:opacity-40"
        >
          <ArrowUp className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </form>

      {/* Confirmación sobria de última captura */}
      {displayedResult && displayedResult.tasks.length > 0 && (
        <div className="rounded-xl border border-[#27272A] bg-[#09090B] p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#A1A1AA]">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#FAFAFA]" strokeWidth={1.75} aria-hidden="true" />
            <span>Última captura guardada</span>
          </div>
          <ul className="mt-1.5 space-y-1">
            {displayedResult.tasks.map((t, i) => (
              <li key={`${t.title}-${i}`} className="flex items-center justify-between text-xs text-[#FAFAFA]">
                <span className="truncate font-medium">{t.title}</span>
                {t.dueDate && <span className="ml-2 font-mono text-[11px] text-[#A1A1AA]">{t.dueDate}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
