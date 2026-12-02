import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { AccessGateScreen } from './components/access/AccessGateScreen';
import { AdminProjectorModal } from './components/access/AdminProjectorModal';
import { CapturePanel } from './components/capture/CapturePanel';
import { LiveSchedulePanel } from './components/classroom/LiveSchedulePanel';
import { BottomNav } from './components/layout/BottomNav';
import { TopHeader } from './components/layout/TopHeader';
import { SettingsAuthModal } from './components/modals/SettingsAuthModal';
import { AllTasksView } from './components/views/AllTasksView';
import { TodayView } from './components/views/TodayView';
import { BRAND_CONFIG } from './config/brand';
import { useNotebookStore } from './hooks/useNotebookStore';
import { useVoiceCapture } from './hooks/useVoiceCapture';
import {
  fetchAccessStatus,
  formatRemainingTrial,
  type AccessStatusResponse,
} from './services/accessClient';
import {
  fetchAiStatus,
  processBrainDumpAi,
  processQuickVoiceAi,
} from './services/ai/geminiClient';
import type { AiExtractionResponse, ExtractedTaskDraft } from './types/notebook';
import { playFeedbackTone } from './utils/mediaUtils';
import {
  findDueReminders,
  formatReminderMessage,
  loadRemindersEnabled,
  loadSentReminderIds,
  markReminderSent,
  saveRemindersEnabled,
} from './utils/reminderUtils';

export function App() {
  const {
    user,
    isFirebaseConfigured,
    tasks,
    loading,
    toast,
    showToast,
    dismissToast,
    addTasks,
    setTaskProgress,
    updateTask,
    deleteTask,
    clearCompletedTasks,
  } = useNotebookStore();

  // Móvil (< 768px): 3 vistas -> 0: Hoy | 1: Capturar (inicio por defecto) | 2: Todo
  const [activeIndex, setActiveIndex] = useState(1);
  const [swipeProgress, setSwipeProgress] = useState(1);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [serverGeminiReady, setServerGeminiReady] = useState(false);
  const [lastWakeResult, setLastWakeResult] = useState<AiExtractionResponse | null>(null);
  const [remindersEnabled, setRemindersEnabled] = useState(() => loadRemindersEnabled());

  // Control de acceso de clase (prueba 7 días + Proyector QR anti-foto)
  const [accessChecking, setAccessChecking] = useState(true);
  const [accessState, setAccessState] = useState<AccessStatusResponse>({
    authorized: false,
    role: 'guest',
    status: 'required',
    expiresAt: null,
    remainingMs: 0,
  });
  const [inviteCode, setInviteCode] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('invite');
  });
  const [projectorOpen, setProjectorOpen] = useState(false);

  const pagerRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startScrollLeft: number;
    pointerId: number;
  } | null>(null);

  const refreshAccess = useCallback(async () => {
    const status = await fetchAccessStatus();
    setAccessState(status);
    setAccessChecking(false);
    return status;
  }, []);

  useEffect(() => {
    let active = true;
    void refreshAccess().then((status) => {
      if (!active) return;
      if (status.authorized && inviteCode) {
        if (typeof window !== 'undefined') {
          window.history.replaceState({}, '', `${window.location.pathname}${window.location.hash}`);
        }
        setInviteCode(null);
        if (status.role === 'student') {
          showToast(
            `Tu prueba de 7 días ya está activa (te quedan ${formatRemainingTrial(status.remainingMs)}).`,
            'info'
          );
        }
      }
      if (
        status.role === 'admin' &&
        typeof window !== 'undefined' &&
        (window.location.hash === '#proyector' ||
          new URLSearchParams(window.location.search).get('proyector') === '1')
      ) {
        setProjectorOpen(true);
      }
    });
    const recheckTimer = window.setInterval(() => {
      void refreshAccess();
    }, 60_000);
    return () => {
      active = false;
      window.clearInterval(recheckTimer);
    };
  }, [inviteCode, refreshAccess, showToast]);

  const refreshAiStatus = useCallback(async () => {
    const status = await fetchAiStatus();
    setServerGeminiReady(status.geminiConfigured);
  }, []);

  useEffect(() => {
    void refreshAiStatus();
  }, [refreshAiStatus]);

  const handleToggleReminders = useCallback(async () => {
    if (remindersEnabled) {
      setRemindersEnabled(false);
      saveRemindersEnabled(false);
      showToast('Recordatorios desactivados.', 'info');
      return;
    }

    let browserGranted = false;
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        browserGranted = true;
      } else if (Notification.permission !== 'denied') {
        try {
          const perm = await Notification.requestPermission();
          browserGranted = perm === 'granted';
        } catch {
          browserGranted = false;
        }
      }
    }

    setRemindersEnabled(true);
    saveRemindersEnabled(true);
    showToast(
      browserGranted
        ? 'Recordatorios activados.'
        : 'Recordatorios activados dentro de la app.',
      'success'
    );
  }, [remindersEnabled, showToast]);

  const handleImportBackupTasks = useCallback(
    async (drafts: ExtractedTaskDraft[]) => {
      const created = await addTasks(drafts, 'manual');
      return created.length;
    },
    [addTasks]
  );

  const handleQuickRename = useCallback(
    (taskId: string, title: string) => {
      void updateTask(taskId, { title });
    },
    [updateTask]
  );

  useEffect(() => {
    if (!remindersEnabled || loading) return;

    const checkDueReminders = () => {
      const sent = loadSentReminderIds();
      const due = findDueReminders(tasks, Date.now(), sent);
      if (due.length === 0) return;

      for (const item of due) {
        markReminderSent(item.key);
        const body = formatReminderMessage(item);
        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          try {
            new Notification(BRAND_CONFIG.appName, { body, icon: '/icon.svg' });
          } catch {
            // ignore
          }
        }
      }

      showToast(formatReminderMessage(due[0]), 'info');
      playFeedbackTone('wake');
    };

    checkDueReminders();
    const timer = window.setInterval(checkDueReminders, 30_000);
    return () => window.clearInterval(timer);
  }, [loading, remindersEnabled, showToast, tasks]);

  const handleWakeCaptureComplete = useCallback(
    async (transcript: string) => {
      try {
        const isMulti =
          transcript.length > 70 ||
          /\b(y también|también|además|y luego|luego)\b|[,;\n]/i.test(transcript);
        const res = isMulti
          ? await processBrainDumpAi({ transcript })
          : await processQuickVoiceAi({ text: transcript });

        if (res.tasks.length > 0) {
          await addTasks(res.tasks, isMulti ? 'brain_dump' : 'voice_quick');
          setLastWakeResult(res);
          showToast(
            res.tasks.length === 1
              ? `Guardado: ${res.tasks[0].title}`
              : `Guardadas ${res.tasks.length} tareas por voz.`,
            'success'
          );
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Error procesando manos libres.', 'error');
      }
    },
    [addTasks, showToast]
  );

  const voice = useVoiceCapture({
    onWakeCaptureComplete: handleWakeCaptureComplete,
  });

  const navigateToTab = useCallback((index: number) => {
    const clamped = Math.max(0, Math.min(2, index));
    setActiveIndex(clamped);
    const el = pagerRef.current;
    if (!el) return;
    el.scrollTo({
      left: clamped * el.clientWidth,
      behavior: 'smooth',
    });
  }, []);

  useEffect(() => {
    if (!accessState.authorized) return;
    const el = pagerRef.current;
    if (!el) return;
    const initialTimer = setTimeout(() => {
      el.scrollTo({
        left: 1 * el.clientWidth,
        behavior: 'auto',
      });
    }, 50);
    return () => clearTimeout(initialTimer);
  }, [accessState.authorized]);

  const handlePagerScroll = useCallback(() => {
    const el = pagerRef.current;
    if (!el || el.clientWidth <= 0) return;
    const ratio = el.scrollLeft / el.clientWidth;
    setSwipeProgress(Math.max(0, Math.min(2, ratio)));
    const nearest = Math.round(ratio);
    if (nearest !== activeIndex && nearest >= 0 && nearest <= 2) {
      setActiveIndex(nearest);
    }
  }, [activeIndex]);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, input, textarea, select, a, label')) return;
    const el = pagerRef.current;
    if (!el) return;
    dragStateRef.current = {
      active: false,
      startX: e.clientX,
      startY: e.clientY,
      startScrollLeft: el.scrollLeft,
      pointerId: e.pointerId,
    };
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    const el = pagerRef.current;
    if (!drag || !el) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;

    if (!drag.active) {
      if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy) * 2.0) {
        drag.active = true;
        el.style.scrollSnapType = 'none';
      } else if (Math.abs(dy) > 18) {
        dragStateRef.current = null;
        return;
      }
    }

    if (drag.active) {
      el.scrollLeft = drag.startScrollLeft - dx;
    }
  };

  const handlePointerEnd = () => {
    const drag = dragStateRef.current;
    const el = pagerRef.current;
    dragStateRef.current = null;
    if (!drag || !el || !drag.active) return;

    el.style.scrollSnapType = '';
    const target = Math.max(0, Math.min(2, Math.round(el.scrollLeft / Math.max(1, el.clientWidth))));
    navigateToTab(target);
  };

  useEffect(() => {
    const onResize = () => {
      const el = pagerRef.current;
      if (!el) return;
      el.scrollTo({ left: activeIndex * el.clientWidth, behavior: 'auto' });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [activeIndex]);

  const pendingCount = tasks.filter((t) => !t.completed).length;

  if (accessChecking) {
    return (
      <div className="flex h-[100dvh] w-full items-center justify-center bg-[#09090B] text-xs text-[#A1A1AA]">
        Verificando acceso a {BRAND_CONFIG.appName}...
      </div>
    );
  }

  if (!accessState.authorized) {
    return (
      <AccessGateScreen
        access={accessState}
        inviteCode={inviteCode}
        onUnlocked={async (openProjector) => {
          setInviteCode(null);
          const next = await refreshAccess();
          if (openProjector && next.role === 'admin') {
            setProjectorOpen(true);
          } else if (next.role === 'student') {
            showToast('Prueba gratuita de 7 días activada.', 'success');
          }
        }}
      />
    );
  }

  const trialLabel =
    accessState.role === 'student' && accessState.remainingMs
      ? formatRemainingTrial(accessState.remainingMs)
      : null;

  const ToastIcon =
    toast?.tone === 'success'
      ? CheckCircle2
      : toast?.tone === 'warning'
        ? AlertTriangle
        : toast?.tone === 'error'
          ? XCircle
          : Info;

  return (
    <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[#09090B] text-[#FAFAFA]">
      <TopHeader
        isAdmin={accessState.role === 'admin'}
        trialLabel={trialLabel}
        onOpenProjector={() => setProjectorOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* Toast flotante */}
      {toast && (
        <div className="pointer-events-none fixed inset-x-4 top-16 z-40 flex justify-center">
          <div className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-[#27272A] bg-[#121215] px-4 py-2.5 text-xs text-[#FAFAFA] shadow-xl">
            <ToastIcon
              aria-hidden="true"
              strokeWidth={1.75}
              className="h-4 w-4 shrink-0 text-[#A1A1AA]"
            />
            <span>{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  toast.action?.onClick();
                  dismissToast();
                }}
                className="ml-1 rounded-full bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-semibold text-[#09090B] transition hover:bg-[#E4E4E7]"
              >
                {toast.action.label}
              </button>
            )}
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex flex-1 items-center justify-center text-xs text-[#A1A1AA]">
          Cargando {BRAND_CONFIG.appName}...
        </div>
      ) : (
        <>
          {/* ============================================================== */}
          {/* LAYOUT ESCRITORIO (>= 768px): 2 COLUMNAS REALES (NO MÓVIL)     */}
          {/* Izquierda: Captura rápida + Horario en vivo                    */}
          {/* Derecha: Enfoque actual + Pendientes                           */}
          {/* ============================================================== */}
          <div className="mx-auto hidden min-h-0 w-full max-w-[1380px] flex-1 md:grid md:grid-cols-[390px_1fr] lg:grid-cols-[430px_1fr]">
            <aside className="no-scrollbar flex flex-col gap-5 overflow-y-auto border-r border-[#27272A] p-6">
              <CapturePanel
                compact
                isRecording={voice.isRecording}
                elapsedSec={voice.elapsedSec}
                audioLevel={voice.audioLevel}
                frequencyBands={voice.frequencyBands}
                liveTranscript={voice.liveTranscript}
                micError={voice.micError}
                speechSupported={voice.speechSupported}
                handsFreeEnabled={voice.handsFreeEnabled}
                handsFreeStatus={voice.handsFreeStatus}
                handsFreeBuffer={voice.handsFreeBuffer}
                lastWakeResult={lastWakeResult}
                onStartRecording={voice.startRecording}
                onStopRecording={voice.stopRecording}
                onToggleHandsFree={voice.toggleHandsFree}
                onClearMicError={voice.clearMicError}
                onAddTasks={addTasks}
                onNotify={showToast}
              />

              <LiveSchedulePanel tasks={tasks} compact />
            </aside>

            <main className="no-scrollbar space-y-8 overflow-y-auto p-6 lg:p-8">
              <TodayView
                tasks={tasks}
                showSchedule={false}
                onSetProgress={(id, st) => void setTaskProgress(id, st)}
                onQuickRename={handleQuickRename}
                onDeleteTask={(id) => void deleteTask(id)}
              />

              <div className="border-t border-[#27272A] pt-6">
                <AllTasksView
                  tasks={tasks}
                  showInlineAdd={false}
                  onSetProgress={(id, st) => void setTaskProgress(id, st)}
                  onQuickRename={handleQuickRename}
                  onDeleteTask={(id) => void deleteTask(id)}
                  onAddTasks={addTasks}
                  onClearCompleted={clearCompletedTasks}
                  onNotify={showToast}
                />
              </div>
            </main>
          </div>

          {/* ============================================================== */}
          {/* LAYOUT MÓVIL (< 768px): 3 VISTAS (Hoy · Capturar · Todo)       */}
          {/* ============================================================== */}
          <div className="relative flex min-h-0 flex-1 flex-col md:hidden">
            <main
              ref={pagerRef}
              onScroll={handlePagerScroll}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerEnd}
              onPointerCancel={handlePointerEnd}
              className="no-scrollbar relative flex flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden scroll-smooth"
            >
              {/* Vista 0: Hoy */}
              <div
                style={{ opacity: Math.max(0.55, 1 - Math.abs(swipeProgress - 0) * 0.4) }}
                className="no-scrollbar h-full w-full shrink-0 snap-center overflow-y-auto overscroll-y-contain transition-opacity duration-150"
              >
                <TodayView
                  tasks={tasks}
                  showSchedule
                  onSetProgress={(id, st) => void setTaskProgress(id, st)}
                  onQuickRename={handleQuickRename}
                  onDeleteTask={(id) => void deleteTask(id)}
                />
              </div>

              {/* Vista 1: Capturar (inicio por defecto) */}
              <div
                style={{ opacity: Math.max(0.55, 1 - Math.abs(swipeProgress - 1) * 0.4) }}
                className="no-scrollbar h-full w-full shrink-0 snap-center overflow-y-auto overscroll-y-contain transition-opacity duration-150"
              >
                <CapturePanel
                  isRecording={voice.isRecording}
                  elapsedSec={voice.elapsedSec}
                  audioLevel={voice.audioLevel}
                  frequencyBands={voice.frequencyBands}
                  liveTranscript={voice.liveTranscript}
                  micError={voice.micError}
                  speechSupported={voice.speechSupported}
                  handsFreeEnabled={voice.handsFreeEnabled}
                  handsFreeStatus={voice.handsFreeStatus}
                  handsFreeBuffer={voice.handsFreeBuffer}
                  lastWakeResult={lastWakeResult}
                  onStartRecording={voice.startRecording}
                  onStopRecording={voice.stopRecording}
                  onToggleHandsFree={voice.toggleHandsFree}
                  onClearMicError={voice.clearMicError}
                  onAddTasks={addTasks}
                  onNotify={showToast}
                />
              </div>

              {/* Vista 2: Todo */}
              <div
                style={{ opacity: Math.max(0.55, 1 - Math.abs(swipeProgress - 2) * 0.4) }}
                className="no-scrollbar h-full w-full shrink-0 snap-center overflow-y-auto overscroll-y-contain transition-opacity duration-150"
              >
                <AllTasksView
                  tasks={tasks}
                  showInlineAdd
                  onSetProgress={(id, st) => void setTaskProgress(id, st)}
                  onQuickRename={handleQuickRename}
                  onDeleteTask={(id) => void deleteTask(id)}
                  onAddTasks={addTasks}
                  onClearCompleted={clearCompletedTasks}
                  onNotify={showToast}
                />
              </div>
            </main>

            <BottomNav
              activeIndex={activeIndex}
              swipeProgress={swipeProgress}
              pendingCount={pendingCount}
              isRecording={voice.isRecording}
              handsFreeArmed={voice.handsFreeEnabled}
              onSelectTab={navigateToTab}
            />
          </div>
        </>
      )}

      <AdminProjectorModal
        open={projectorOpen}
        onClose={() => setProjectorOpen(false)}
        onNotify={showToast}
      />

      <SettingsAuthModal
        open={settingsOpen}
        user={user}
        tasks={tasks}
        firebaseReady={isFirebaseConfigured}
        serverGeminiReady={serverGeminiReady}
        remindersEnabled={remindersEnabled}
        onToggleReminders={handleToggleReminders}
        onImportTasks={handleImportBackupTasks}
        onClose={() => setSettingsOpen(false)}
        onGeminiKeyUpdated={() => void refreshAiStatus()}
        onNotify={showToast}
      />
    </div>
  );
}

export default App;
