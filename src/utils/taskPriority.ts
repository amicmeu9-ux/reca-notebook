import type { NotebookTask } from '../types/notebook';
import { addDaysISO, getTodayISO } from './dateUtils';

export interface TomorrowUrgencyInfo {
  label: 'Mañana a primera hora' | 'Examen mañana' | 'Prioridad para mañana';
  /** Solo true para primera hora (08:00–09:00) o examen mañana */
  isCoralCritical: boolean;
}

/**
 * Regla real de urgencia para mañana:
 * - 08:00–09:00 -> "Mañana a primera hora" (rojo coral #FF4545)
 * - Resto de horas si es examen -> "Examen mañana" (rojo coral #FF4545)
 * - Resto de eventos de mañana -> "Prioridad para mañana" (destacado neutro)
 */
export function getTomorrowUrgencyInfo(
  task: NotebookTask,
  todayISO = getTodayISO()
): TomorrowUrgencyInfo | null {
  if (task.completed || task.progressStatus === 'done') return null;
  const tomorrowISO = addDaysISO(todayISO, 1);
  if (task.dueDate !== tomorrowISO) return null;

  const isFirstHour =
    Boolean(task.dueTime) && task.dueTime! >= '07:00' && task.dueTime! <= '09:00';

  if (isFirstHour) {
    return { label: 'Mañana a primera hora', isCoralCritical: true };
  }
  if (task.isExam) {
    return { label: 'Examen mañana', isCoralCritical: true };
  }
  return { label: 'Prioridad para mañana', isCoralCritical: false };
}

export function isTomorrowFirstThing(task: NotebookTask, todayISO = getTodayISO()): boolean {
  const info = getTomorrowUrgencyInfo(task, todayISO);
  return Boolean(info?.isCoralCritical);
}

export function formatShortDateEs(
  dueDate: string | null | undefined,
  dueTime?: string | null,
  todayISO = getTodayISO()
): string {
  if (!dueDate) return 'Sin fecha';
  const tomorrowISO = addDaysISO(todayISO, 1);
  if (dueDate === todayISO) {
    return dueTime ? `Hoy · ${dueTime}` : 'Hoy';
  }
  if (dueDate === tomorrowISO) {
    return dueTime ? `Mañana · ${dueTime}` : 'Mañana';
  }
  try {
    const d = new Date(`${dueDate}T12:00:00`);
    const label = d.toLocaleDateString('es-ES', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
    return dueTime ? `${label} · ${dueTime}` : label;
  } catch {
    return dueDate;
  }
}

export function formatNeutralDueLabel(task: NotebookTask, todayISO = getTodayISO()): string {
  if (!task.dueDate) return 'Sin fecha';
  if (task.dueDate < todayISO) {
    return 'En curso';
  }
  return formatShortDateEs(task.dueDate, task.dueTime, todayISO);
}
