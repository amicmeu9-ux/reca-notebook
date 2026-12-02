import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BRAND_CONFIG, formatCurrencyAmount } from '../config/brand';
import { getFirebaseIdToken, observeAuthProfile } from '../services/firebase/authService';
import { isFirebaseConfigured } from '../services/firebase/config';
import {
  redeemReferralOnServer,
  verifyStripeCheckoutSession,
} from '../services/payments/paymentClient';
import {
  createRepositoryForUser,
  type NotebookSnapshot,
} from '../services/repository/notebookRepository';
import {
  MODULE_MAP,
  detectModuleForTask,
  getDayBeforeNextClassISO,
  type ModuleId,
} from '../config/classroomData';
import type {
  AppUserProfile,
  ExtractedTaskDraft,
  NotebookTask,
  SparkTransactionType,
  TaskProgressStatus,
  TaskSource,
} from '../types/notebook';
import { addDaysISO, getTodayISO } from '../utils/dateUtils';
import { playFeedbackTone } from '../utils/mediaUtils';
import { canRedeemPendingReferral, normalizeReferralCode } from '../utils/referralUtils';
import { formatShortDateEs } from '../utils/taskPriority';

const PROGRESS_STORAGE_KEY = 'reca_task_progress_v1';
const MODULE_STORAGE_KEY = 'reca_task_modules_v1';
const DEMO_CLEARED_KEY = 'reca_demo_cleared_v1';

function isStarterDemoTask(task: NotebookTask): boolean {
  if (task.title === 'Ejercicios de Inglés' && task.notes === 'Vocabulario comercial · Unidad 4') {
    return true;
  }
  if (task.title === 'Examen de Marketing' && task.notes === 'Temas 1-3 · Aula Comercio') {
    return true;
  }
  if (task.title === 'Presupuesto de Compras' && task.notes === 'Comparativa de proveedores') {
    return true;
  }
  if (task.title === 'Cita dental' && !task.notes && task.dueTime === '17:30') {
    return true;
  }
  return false;
}

interface StoredProgressEntry {
  status: 'half' | 'skip_today';
  dateISO: string;
}

function loadProgressMap(): Record<string, StoredProgressEntry> {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, StoredProgressEntry>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveProgressMap(map: Record<string, StoredProgressEntry>): void {
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function loadModuleMap(): Record<string, ModuleId> {
  try {
    const raw = localStorage.getItem(MODULE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, ModuleId>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveModuleMap(map: Record<string, ModuleId>): void {
  try {
    localStorage.setItem(MODULE_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export interface ToastNotice {
  id: number;
  tone: 'info' | 'success' | 'warning' | 'error';
  message: string;
  action?: {
    label: string;
    onClick: () => void;
  };
}

const PENDING_REF_KEY = 'reca_pending_ref';
const REDEEMED_REF_PREFIX = 'reca_redeemed_ref_v1_';
const PENDING_CHECKOUT_KEY = 'reca_pending_checkout_session';
const PROCESSED_CHECKOUT_PREFIX = 'reca_processed_checkout_v1_';

export function useNotebookStore() {
  const [user, setUser] = useState<AppUserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [snapshot, setSnapshot] = useState<NotebookSnapshot>({
    tasks: [],
    wallet: {
      balance: BRAND_CONFIG.currency.initialBalance,
      lastDailyClaimAt: null,
      referralCode: 'RC-100',
      referralCount: 0,
      transactions: [],
    },
    loading: true,
  });
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const [progressMap, setProgressMap] = useState<Record<string, StoredProgressEntry>>(() =>
    typeof window !== 'undefined' ? loadProgressMap() : {}
  );
  const [moduleMap, setModuleMap] = useState<Record<string, ModuleId>>(() =>
    typeof window !== 'undefined' ? loadModuleMap() : {}
  );
  const [demoCleared, setDemoCleared] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem(DEMO_CLEARED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const tasksRef = useRef<NotebookTask[]>([]);
  const redeemingRef = useRef(false);
  const verifyingCheckoutRef = useRef(false);
  tasksRef.current = snapshot.tasks;

  const showToast = useCallback(
    (
      message: string,
      tone: ToastNotice['tone'] = 'info',
      action?: ToastNotice['action']
    ) => {
      setToast({ id: Date.now(), tone, message, action });
    },
    []
  );

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      let dirty = false;

      const rawRef = normalizeReferralCode(url.searchParams.get('ref'));
      if (rawRef) {
        localStorage.setItem(PENDING_REF_KEY, rawRef);
        url.searchParams.delete('ref');
        dirty = true;
      }

      const checkoutState = url.searchParams.get('checkout');
      const sessionId = url.searchParams.get('session_id')?.trim();
      if (checkoutState === 'success' && sessionId) {
        localStorage.setItem(PENDING_CHECKOUT_KEY, sessionId);
        url.searchParams.delete('checkout');
        url.searchParams.delete('session_id');
        dirty = true;
      } else if (checkoutState === 'cancelled') {
        url.searchParams.delete('checkout');
        dirty = true;
        showToast('Pago cancelado. No se realizó ningún cargo.', 'info');
      }

      if (dirty) {
        const cleaned = `${url.pathname}${url.search}${url.hash}`;
        window.history.replaceState({}, '', cleaned || '/');
      }
    } catch {
      // Ignorar URL inválida
    }
  }, [showToast]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      setToast(null);
    }, 4200);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const unsub = observeAuthProfile((profile) => {
      setUser(profile);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const repository = useMemo(() => {
    if (user) {
      return createRepositoryForUser(user.uid, user.provider);
    }
    return createRepositoryForUser('local-student', 'local');
  }, [user]);

  useEffect(() => {
    if (!authReady) return;
    const unsub = repository.subscribe((next) => {
      setSnapshot(next);
    });
    return unsub;
  }, [authReady, repository]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!authReady || snapshot.loading || redeemingRef.current) return;
    if (isFirebaseConfigured && !user) return;

    const uidKey = user?.uid || 'local-student';
    const redeemedKey = `${REDEEMED_REF_PREFIX}${uidKey}`;
    const pendingCode = localStorage.getItem(PENDING_REF_KEY);
    if (!pendingCode) return;

    const decision = canRedeemPendingReferral({
      pendingCode,
      ownReferralCode: snapshot.wallet.referralCode,
      alreadyRedeemedCode: localStorage.getItem(redeemedKey),
    });

    if (!decision.eligible || !decision.code) {
      localStorage.removeItem(PENDING_REF_KEY);
      if (decision.reason === 'self' && decision.code) {
        showToast(`No puedes canjear tu propio código ${decision.code}.`, 'warning');
      }
      return;
    }

    const code = decision.code;
    redeemingRef.current = true;
    localStorage.setItem(redeemedKey, code);
    localStorage.removeItem(PENDING_REF_KEY);

    const creditReferral = async () => {
      if (user?.provider === 'firebase') {
        const idToken = await getFirebaseIdToken();
        if (idToken) {
          const serverRes = await redeemReferralOnServer({ referralCode: code, idToken });
          if (serverRes.mode === 'server') {
            if (serverRes.inviteeCredited) {
              playFeedbackTone('spark');
              const extra = serverRes.inviterCredited ? ' ¡Tu amigo también recibió su bono!' : '';
              showToast(
                `¡Invitación ${code} canjeada! +${formatCurrencyAmount(serverRes.amount || BRAND_CONFIG.currency.referralBonus)}.${extra}`,
                'success'
              );
            }
            return;
          }
        }
      }

      const gained = await repository.creditReferralBonus(`Invitación canjeada (${code})`);
      playFeedbackTone('spark');
      showToast(`¡Invitación ${code} canjeada! +${formatCurrencyAmount(gained)}.`, 'success');
    };

    void creditReferral()
      .catch((err) => {
        localStorage.removeItem(redeemedKey);
        if (err instanceof Error && /no existe|propio código/i.test(err.message)) {
          showToast(err.message, 'warning');
          return;
        }
        localStorage.setItem(PENDING_REF_KEY, code);
      })
      .finally(() => {
        redeemingRef.current = false;
      });
  }, [authReady, repository, showToast, snapshot.loading, snapshot.wallet.referralCode, user]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!authReady || snapshot.loading || verifyingCheckoutRef.current) return;
    if (isFirebaseConfigured && !user) return;

    const sessionId = localStorage.getItem(PENDING_CHECKOUT_KEY);
    if (!sessionId) return;

    const processedKey = `${PROCESSED_CHECKOUT_PREFIX}${sessionId}`;
    if (localStorage.getItem(processedKey)) {
      localStorage.removeItem(PENDING_CHECKOUT_KEY);
      return;
    }

    verifyingCheckoutRef.current = true;
    localStorage.removeItem(PENDING_CHECKOUT_KEY);

    const verifyPayment = async () => {
      const idToken = user?.provider === 'firebase' ? await getFirebaseIdToken() : null;
      const result = await verifyStripeCheckoutSession({ sessionId, idToken });
      if (result.paid) {
        localStorage.setItem(processedKey, '1');
        if (!result.cloudCredited && !result.alreadyProcessed) {
          await repository.purchasePack(result.packId);
        }
        playFeedbackTone('spark');
        showToast(
          `Recarga confirmada: +${formatCurrencyAmount(result.amount)}.`,
          'success'
        );
      }
    };

    void verifyPayment()
      .catch((err) => {
        showToast(
          err instanceof Error ? err.message : 'No se pudo verificar el pago de Stripe.',
          'warning'
        );
      })
      .finally(() => {
        verifyingCheckoutRef.current = false;
      });
  }, [authReady, repository, showToast, snapshot.loading, user]);

  const addTasks = useCallback(
    async (drafts: ExtractedTaskDraft[], source: TaskSource) => {
      const created = await repository.addTasks(drafts, source);
      playFeedbackTone('check');
      return created;
    },
    [repository]
  );

  const toggleTask = useCallback(
    async (taskId: string) => {
      await repository.toggleTask(taskId);
      playFeedbackTone('check');
    },
    [repository]
  );

  const updateTask = useCallback(
    async (
      taskId: string,
      patch: Partial<Pick<NotebookTask, 'title' | 'category' | 'dueDate' | 'dueTime' | 'isExam' | 'notes'>>
    ) => {
      await repository.updateTask(taskId, patch);
      showToast('Tarea actualizada.', 'success');
    },
    [repository, showToast]
  );

  const deleteTask = useCallback(
    async (taskId: string) => {
      const target = tasksRef.current.find((t) => t.id === taskId) || null;
      await repository.deleteTask(taskId);
      if (target) {
        showToast('Tarea eliminada.', 'info', {
          label: 'Deshacer',
          onClick: () => {
            void repository.restoreTask(target);
          },
        });
      } else {
        showToast('Tarea eliminada.', 'info');
      }
    },
    [repository, showToast]
  );

  const setTaskModule = useCallback(
    async (taskId: string, moduleId: ModuleId) => {
      const mod = MODULE_MAP[moduleId];
      if (!mod) return;
      setModuleMap((prev) => {
        const next = { ...prev, [taskId]: moduleId };
        saveModuleMap(next);
        return next;
      });
      await repository.updateTask(taskId, {
        category: mod.category === 'Personal' ? 'Personal' : 'Estudios',
      });
      showToast(`Asignado a ${mod.label}.`, 'info');
    },
    [repository, showToast]
  );

  const setTaskProgress = useCallback(
    async (taskId: string, nextStatus: TaskProgressStatus) => {
      const target = tasksRef.current.find((t) => t.id === taskId);
      if (!target) return;
      const todayISO = getTodayISO();

      if (nextStatus === 'done') {
        setProgressMap((prev) => {
          const next = { ...prev };
          delete next[taskId];
          saveProgressMap(next);
          return next;
        });
        if (!target.completed) {
          await repository.toggleTask(taskId);
        }
        playFeedbackTone('check');
        return;
      }

      if (target.completed) {
        await repository.toggleTask(taskId);
      }

      if (nextStatus === 'half') {
        if (target.isExam) {
          showToast('La fecha oficial de un examen no se mueve.', 'info');
          return;
        }
        const mod = detectModuleForTask(target, moduleMap[taskId]);
        const { targetISO, nextClassDayName } = getDayBeforeNextClassISO(mod.id, todayISO);
        await repository.updateTask(taskId, { dueDate: targetISO });
        setProgressMap((prev) => {
          const next = { ...prev, [taskId]: { status: 'half' as const, dateISO: todayISO } };
          saveProgressMap(next);
          return next;
        });
        playFeedbackTone('check');
        showToast(
          nextClassDayName
            ? `A medias · Reprogramado antes de ${mod.label} (${nextClassDayName}).`
            : 'A medias · Reprogramado para mañana.',
          'info'
        );
        return;
      }

      if (nextStatus === 'skip_today') {
        // Proteger fecha oficial de EXAMEN: solo oculta el recordatorio de estudio de hoy
        if (!target.isExam) {
          const tomorrowISO = addDaysISO(todayISO, 1);
          await repository.updateTask(taskId, { dueDate: tomorrowISO });
        }
        setProgressMap((prev) => {
          const next = { ...prev, [taskId]: { status: 'skip_today' as const, dateISO: todayISO } };
          saveProgressMap(next);
          return next;
        });
        playFeedbackTone('check');
        showToast(
          target.isExam
            ? 'Recordatorio oculto por hoy · Fecha del examen intacta.'
            : 'Movida a mañana sin estrés.',
          'info'
        );
        return;
      }

      setProgressMap((prev) => {
        const next = { ...prev };
        delete next[taskId];
        saveProgressMap(next);
        return next;
      });
      playFeedbackTone('check');
    },
    [moduleMap, repository, showToast]
  );

  const setTaskDate = useCallback(
    async (taskId: string, dueDate: string | null) => {
      await repository.updateTask(taskId, { dueDate });
      setProgressMap((prev) => {
        if (!prev[taskId]) return prev;
        const next = { ...prev };
        delete next[taskId];
        saveProgressMap(next);
        return next;
      });
      playFeedbackTone('check');
      showToast(
        dueDate ? `Fecha actualizada: ${formatShortDateEs(dueDate)}.` : 'Fecha eliminada.',
        'info'
      );
    },
    [repository, showToast]
  );

  const quickAddHalfFinishedForModule = useCallback(
    async (moduleId: ModuleId) => {
      const mod = MODULE_MAP[moduleId];
      if (!mod) return;
      const todayISO = getTodayISO();
      const { targetISO, nextClassDayName } = getDayBeforeNextClassISO(mod.id, todayISO);
      const created = await repository.addTasks(
        [
          {
            title: `Terminar pendiente de ${mod.label}`,
            category: mod.category === 'Personal' ? 'Personal' : 'Estudios',
            dueDate: targetISO,
            dueTime: null,
            isExam: false,
            notes: nextClassDayName ? `Antes de la clase del ${nextClassDayName}` : null,
          },
        ],
        'manual'
      );
      if (created[0]) {
        const newId = created[0].id;
        setModuleMap((prev) => {
          const next = { ...prev, [newId]: mod.id };
          saveModuleMap(next);
          return next;
        });
        setProgressMap((prev) => {
          const next = { ...prev, [newId]: { status: 'half' as const, dateISO: todayISO } };
          saveProgressMap(next);
          return next;
        });
      }
      playFeedbackTone('check');
      showToast(
        nextClassDayName
          ? `Apuntado ${mod.label} para antes del ${nextClassDayName}.`
          : `Apuntado pendiente de ${mod.label}.`,
        'success'
      );
    },
    [repository, showToast]
  );

  const enrichedTasks = useMemo<NotebookTask[]>(() => {
    const todayISO = getTodayISO();
    return snapshot.tasks.map((task) => {
      const resolvedMod = detectModuleForTask(task, moduleMap[task.id]);
      const baseWithMod = { ...task, moduleId: resolvedMod.id };
      if (task.completed) {
        return { ...baseWithMod, progressStatus: 'done' as const };
      }
      const entry = progressMap[task.id];
      if (!entry) {
        return { ...baseWithMod, progressStatus: 'pending' as const };
      }
      if (entry.status === 'skip_today' && entry.dateISO !== todayISO) {
        return { ...baseWithMod, progressStatus: 'pending' as const };
      }
      return { ...baseWithMod, progressStatus: entry.status };
    });
  }, [snapshot.tasks, progressMap, moduleMap]);

  const clearCompletedTasks = useCallback(async () => {
    const removed = await repository.clearCompletedTasks();
    if (removed > 0) {
      showToast(
        removed === 1 ? '1 tarea tachada eliminada.' : `${removed} tareas tachadas eliminadas.`,
        'info'
      );
    }
    return removed;
  }, [repository, showToast]);

  const demoTaskIds = useMemo(
    () => snapshot.tasks.filter(isStarterDemoTask).map((t) => t.id),
    [snapshot.tasks]
  );

  const hasDemoTasks = !demoCleared && demoTaskIds.length > 0;

  const clearDemoTasks = useCallback(async () => {
    const ids = tasksRef.current.filter(isStarterDemoTask).map((t) => t.id);
    for (const id of ids) {
      await repository.deleteTask(id);
    }
    setDemoCleared(true);
    try {
      localStorage.setItem(DEMO_CLEARED_KEY, '1');
    } catch {
      // ignore
    }
    playFeedbackTone('check');
    showToast('Ejemplos borrados. Ya puedes empezar de cero.', 'success');
  }, [repository, showToast]);

  const runWithSparkCharge = useCallback(
    async <T,>(
      cost: number,
      txType: SparkTransactionType,
      label: string,
      action: () => Promise<T>
    ): Promise<T> => {
      if (cost > 0) {
        await repository.spendSparks(cost, txType, label);
      }

      try {
        return await action();
      } catch (err) {
        if (cost > 0) {
          await repository.refundSparks(cost, `Reembolso: ${label}`);
        }
        throw err;
      }
    },
    [repository]
  );

  const claimDailyBonus = useCallback(async () => {
    const gained = await repository.claimDailyBonus();
    playFeedbackTone('spark');
    showToast(`+${formatCurrencyAmount(gained)} añadidas a tu saldo.`, 'success');
    return gained;
  }, [repository, showToast]);

  const purchasePack = useCallback(
    async (packId: string) => {
      const gained = await repository.purchasePack(packId);
      playFeedbackTone('spark');
      showToast(`Recarga completada: +${formatCurrencyAmount(gained)}.`, 'success');
      return gained;
    },
    [repository, showToast]
  );

  const creditReferralBonus = useCallback(async () => {
    const gained = await repository.creditReferralBonus();
    playFeedbackTone('spark');
    showToast(`¡Amigo unido! +${formatCurrencyAmount(gained)} acreditadas.`, 'success');
    return gained;
  }, [repository, showToast]);

  return {
    user,
    authReady,
    isFirebaseConfigured,
    tasks: enrichedTasks,
    wallet: snapshot.wallet,
    loading: snapshot.loading,
    toast,
    showToast,
    dismissToast,
    addTasks,
    toggleTask,
    setTaskProgress,
    setTaskModule,
    setTaskDate,
    quickAddHalfFinishedForModule,
    updateTask,
    deleteTask,
    clearCompletedTasks,
    hasDemoTasks,
    clearDemoTasks,
    runWithSparkCharge,
    claimDailyBonus,
    purchasePack,
    creditReferralBonus,
  };
}
