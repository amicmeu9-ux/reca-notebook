import type { NotebookTask } from '../types/notebook';
import { addDaysISO, getTodayISO } from './dateUtils';

/**
 * Determina si una tarea o examen corresponde al aviso crítico
 * "Mañana a primera hora" (único aviso que usa rojo coral #FF4545).
 */
export function isTomorrowFirstThing(task: NotebookTask, todayISO = getTodayISO()): boolean {
  if (task.completed || task.progressStatus === 'done') return false;
  const tomorrowISO = addDaysISO(todayISO, 1);
  if (task.dueDate !== tomorrowISO) return false;
  if (task.isExam) return true;
  if (!task.dueTime) return true;
  return task.dueTime <= '10:30';
}

export function formatNeutralDueLabel(task: NotebookTask, todayISO = getTodayISO()): string {
  if (!task.dueDate) return 'Sin fecha';
  const tomorrowISO = addDaysISO(todayISO, 1);
  if (task.dueDate === todayISO) {
    return task.dueTime ? `Hoy · ${task.dueTime}` : 'Hoy';
  }
  if (task.dueDate === tomorrowISO) {
    return task.dueTime ? `Mañana · ${task.dueTime}` : 'Mañana';
  }
  // Fechas anteriores: nunca etiquetadas como "Vencida" ni en rojo
  if (task.dueDate < todayISO) {
    return 'En curso';
  }
  try {
    const d = new Date(`${task.dueDate}T12:00:00`);
    const label = d.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
    return task.dueTime ? `${label} · ${task.dueTime}` : label;
  } catch {
    return task.dueDate;
  }
}
