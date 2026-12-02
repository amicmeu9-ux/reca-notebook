import { ArrowUp, Camera, CheckCircle2, Loader2, Mic, Square } from 'lucide-react';
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import type {
  RecordedAudioPayload,
  StartRecordingOptions,
} from '../../hooks/useVoiceCapture';
import {
  processBrainDumpAi,
  processQuickVoiceAi,
  scanWhiteboardImageAi,
} from '../../services/ai/geminiClient';
import type {
  AiExtractionResponse,
  ExtractedTaskDraft,
  NotebookTask,
  TaskSource,
} from '../../types/notebook';
import { compressImageToJpeg } from '../../utils/mediaUtils';

interface CapturePanelProps {
  compact?: boolean;
  isRecording: boolean;
  elapsedSec: number;
  audioLevel: number;
  frequencyBands?: number[];
  liveTranscript: string;
  micError: string | null;
  onStartRecording: (options?: StartRecordingOptions) => Promise<void>;
  onStopRecording: () => Promise<RecordedAudioPayload | null>;
  onClearMicError: () => void;
  onAddTasks: (drafts: ExtractedTaskDraft[], source: TaskSource) => Promise<NotebookTask[]>;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

function shouldSplitTasks(text: string): boolean {
  const clean = text.trim();
  if (!clean) return false;
  if (clean.length > 55) return true;
  return /\b(y\s+(?:el\s+|la\s+|mañana|hoy|pasado|también|luego|examen|parcial|entrega|tengo|hacer|acabar|terminar|estudiar|repasar|ir|pedir|comprar|llamar)|también|además|luego|por otro lado)\b|[,;\n]/i.test(
    clean
  );
}

export function CapturePanel({
  compact = false,
  isRecording,
  elapsedSec,
  audioLevel,
  frequencyBands = [],
  liveTranscript,
  micError,
  onStartRecording,
  onStopRecording,
  onClearMicError,
  onAddTasks,
  onNotify,
}: CapturePanelProps) {
  const [processing, setProcessing] = useState(false);
  const [processingLabel, setProcessingLabel] = useState('Analizando...');
  const [quickLine, setQuickLine] = useState('');
  const [latestResult, setLatestResult] = useState<AiExtractionResponse | null>(null);
  const stoppingRef = useRef(false);
  const stopAndProcessRef = useRef<() => Promise<void>>(async () => {});
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const executeCapture = async (payload: {
    text?: string;
    audioBase64?: string;
    mimeType?: string;
  }) => {
    setProcessing(true);
    setProcessingLabel('Analizando...');
    try {
      const text = payload.text?.trim() || '';
      const isMulti = text ? shouldSplitTasks(text) : true;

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
            : `Separadas y guardadas ${res.tasks.length} tareas.`,
          'success'
        );
      } else {
        onNotify('No se detectó ninguna tarea clara.', 'warning');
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
        onNotify('No se captó suficiente voz. Inténtalo de nuevo.', 'warning');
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

  const handlePhotoSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || processing) return;

    setProcessing(true);
    setProcessingLabel('Leyendo pizarra o apuntes...');
    try {
      const compressed = await compressImageToJpeg(file);
      const res = await scanWhiteboardImageAi({
        imageBase64: compressed.base64,
        mimeType: compressed.mimeType,
      });
      if (res.tasks.length > 0) {
        await onAddTasks(res.tasks, 'scanner');
        setLatestResult(res);
        onNotify(
          res.tasks.length === 1
            ? `Extraído de la foto: ${res.tasks[0].title}`
            : `Extraídas ${res.tasks.length} tareas de la foto.`,
          'success'
        );
      } else {
        onNotify('No se encontraron fechas ni tareas legibles en la foto.', 'warning');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'No se pudo analizar la foto.', 'error');
    } finally {
      setProcessing(false);
    }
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

  const hasTypedText = quickLine.trim().length > 0;

  return (
    <section
      className={
        compact
          ? 'space-y-4 rounded-2xl border border-[#27272A] bg-[#121215] p-4'
          : 'flex min-h-full flex-col justify-between space-y-5 bg-[#09090B] px-5 pb-32 pt-4'
      }
    >
      {/* Título limpio sin caja explicativa larga */}
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-semibold tracking-tight text-[#FAFAFA]">
          Capturar
        </h2>
        <span className="font-mono text-[11px] text-[#A1A1AA]">Voz · Texto · Foto</span>
      </div>

      {/* Área de grabación activa / micrófono principal */}
      <div className={`flex flex-col items-center justify-center ${compact ? 'py-2' : 'my-auto py-6'}`}>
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

        {/* Ecualizador de 12 bandas */}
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
            ? processingLabel
            : isRecording
              ? `${formatTimer(elapsedSec)} · Escuchando`
              : 'Pulsa para hablar'}
        </p>

        {liveTranscript && isRecording && (
          <p className="mt-2 max-w-xs text-center text-xs text-[#FAFAFA]">"{liveTranscript}"</p>
        )}

        {micError && (
          <p className="mt-2 max-w-xs text-center text-xs text-[#A1A1AA]">{micError}</p>
        )}
      </div>

      {/* Barra universal tipo WhatsApp: Foto pizarra + Texto 1 línea + Enviar/Mic */}
      <div className="space-y-3">
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handlePhotoSelected}
          className="hidden"
        />

        <form
          onSubmit={handleQuickLineSubmit}
          className="flex items-center gap-1.5 rounded-2xl border border-[#27272A] bg-[#09090B] p-1.5 focus-within:border-[#FFFFFF]"
        >
          <button
            type="button"
            disabled={processing || isRecording}
            onClick={() => photoInputRef.current?.click()}
            title="Subir foto de pizarra o apuntes"
            aria-label="Subir foto de pizarra o apuntes"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#A1A1AA] transition hover:bg-[#121215] hover:text-[#FAFAFA] active:scale-95 disabled:opacity-40"
          >
            <Camera className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>

          <input
            type="text"
            value={quickLine}
            onChange={(e) => setQuickLine(e.target.value)}
            disabled={processing || isRecording}
            placeholder="Escribe en silencio o dicta..."
            className="min-h-[44px] min-w-0 flex-1 bg-transparent px-1.5 text-sm text-[#FAFAFA] placeholder:text-[#A1A1AA]/70 focus:outline-none"
          />

          {hasTypedText ? (
            <button
              type="submit"
              disabled={processing}
              aria-label="Enviar captura"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFFFFF] text-[#09090B] transition hover:bg-[#E4E4E7] active:scale-95 disabled:opacity-40"
            >
              <ArrowUp className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              disabled={processing}
              onClick={() => void handleMicPress()}
              aria-label={isRecording ? 'Parar micrófono' : 'Dictar por voz'}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition active:scale-95 disabled:opacity-40 ${
                isRecording
                  ? 'bg-[#FF4545] text-[#FFFFFF]'
                  : 'bg-[#FFFFFF] text-[#09090B] hover:bg-[#E4E4E7]'
              }`}
            >
              {isRecording ? (
                <Square className="h-4 w-4 fill-current" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Mic className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          )}
        </form>

        {/* Última captura guardada */}
        {latestResult && latestResult.tasks.length > 0 && (
          <div className="rounded-xl border border-[#27272A] bg-[#09090B] p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#A1A1AA]">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#FAFAFA]" strokeWidth={1.75} aria-hidden="true" />
              <span>Guardado</span>
            </div>
            <ul className="mt-1.5 space-y-1">
              {latestResult.tasks.map((t, i) => (
                <li key={`${t.title}-${i}`} className="flex items-center justify-between text-xs text-[#FAFAFA]">
                  <span className="truncate font-medium">{t.title}</span>
                  {t.dueDate && <span className="ml-2 font-mono text-[11px] text-[#A1A1AA]">{t.dueDate}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
