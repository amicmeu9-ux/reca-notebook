import {
  AlertTriangle,
  Calendar,
  Check,
  ChevronDown,
  CircleDot,
  Clock,
  Share2,
  SkipForward,
  Trash2,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  CYCLE_MODULES,
  detectModuleForTask,
  getNextClassDateForModule,
  type ModuleId,
} from '../../config/classroomData';
import type { NotebookTask, TaskProgressStatus } from '../../types/notebook';
import { addDaysISO, getTodayISO } from '../../utils/dateUtils';
import { formatNeutralDueLabel, getTomorrowUrgencyInfo } from '../../utils/taskPriority';

interface AntiAgendaTaskCardProps {
  task: NotebookTask;
  onSetProgress: (taskId: string, status: TaskProgressStatus) => void;
  onChangeModule: (taskId: string, moduleId: ModuleId) => void;
  onChangeDate: (taskId: string, dueDate: string | null) => void;
  onQuickRename: (taskId: string, title: string) => void;
  onShare: (task: NotebookTask) => void;
  onDelete: (taskId: string) => void;
}

export function AntiAgendaTaskCard({
  task,
  onSetProgress,
  onChangeModule,
  onChangeDate,
  onQuickRename,
  onShare,
  onDelete,
}: AntiAgendaTaskCardProps) {
  const [editingInline, setEditingInline] = useState(false);
  const [pickingModule, setPickingModule] = useState(false);
  const [pickingDate, setPickingDate] = useState(false);
  const [draftTitle, setDraftTitle] = useState(task.title);

  const todayISO = getTodayISO();
  const tomorrowISO = addDaysISO(todayISO, 1);

  const status: TaskProgressStatus = task.completed
    ? 'done'
    : task.progressStatus || 'pending';

  const moduleInfo = detectModuleForTask(task);
  const nextClass = getNextClassDateForModule(moduleInfo.id, todayISO);
  const tomorrowInfo = getTomorrowUrgencyInfo(task, todayISO);
  const isCoralCritical = Boolean(tomorrowInfo?.isCoralCritical);
  const dueLabel = formatNeutralDueLabel(task, todayISO);

  const handleRenameSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = draftTitle.trim();
    if (clean && clean !== task.title) {
      onQuickRename(task.id, clean);
    }
    setEditingInline(false);
  };

  return (
    <article
      className={`rounded-2xl border p-3.5 transition-all duration-150 ${
        isCoralCritical
          ? 'border-[#FF4545]/55 bg-[#FF4545]/[0.05]'
          : tomorrowInfo
            ? 'border-[#3F3F46] bg-[#121215]'
            : 'border-[#27272A] bg-[#121215] hover:border-[#3F3F46]'
      } ${status === 'done' ? 'opacity-50' : status === 'skip_today' ? 'opacity-70' : ''}`}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          {/* Única píldora de urgencia (sin doble caja envolvente) */}
          {tomorrowInfo && (
            <div
              className={`mb-1.5 inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                isCoralCritical
                  ? 'border-[#FF4545]/45 bg-[#FF4545]/12 text-[#FF4545]'
                  : 'border-[#27272A] bg-[#09090B] text-[#FAFAFA]'
              }`}
            >
              {isCoralCritical && (
                <AlertTriangle className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>{tomorrowInfo.label}</span>
            </div>
          )}

          {editingInline ? (
            <form onSubmit={handleRenameSubmit}>
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                onBlur={() => setEditingInline(false)}
                autoFocus
                maxLength={120}
                className="w-full rounded-lg border border-[#FFFFFF] bg-[#09090B] px-2.5 py-1 text-sm font-medium text-[#FAFAFA] focus:outline-none"
              />
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setDraftTitle(task.title);
                setEditingInline(true);
              }}
              title="Toca para editar en una línea"
              className={`block w-full text-left text-sm font-medium leading-snug tracking-[-0.01em] ${
                status === 'done' ? 'text-[#A1A1AA] line-through' : 'text-[#FAFAFA]'
              }`}
            >
              {task.title}
            </button>
          )}

          {/* Metadatos: Módulo clicable + fecha clicable + examen */}
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#A1A1AA]">
            <button
              type="button"
              onClick={() => {
                setPickingDate(false);
                setPickingModule((v) => !v);
              }}
              title="Toca para cambiar de asignatura"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#27272A] bg-[#09090B] px-2 py-0.5 text-[11px] font-medium text-[#FAFAFA] transition hover:border-[#3F3F46]"
            >
              <span
                aria-hidden="true"
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: moduleInfo.color }}
              />
              <span>{moduleInfo.label}</span>
              <ChevronDown className="h-2.5 w-2.5 text-[#A1A1AA]" strokeWidth={1.75} aria-hidden="true" />
            </button>

            {task.isExam && (
              <span className="rounded border border-[#27272A] bg-[#09090B] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wide text-[#FAFAFA]">
                Examen
              </span>
            )}

            <button
              type="button"
              onClick={() => {
                setPickingModule(false);
                setPickingDate((v) => !v);
              }}
              title="Toca para cambiar la fecha"
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[11px] transition ${
                pickingDate
                  ? 'border-[#FFFFFF] bg-[#FFFFFF] text-[#09090B]'
                  : 'border-transparent text-[#A1A1AA] hover:border-[#27272A] hover:bg-[#09090B] hover:text-[#FAFAFA]'
              }`}
            >
              <Clock className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              <span>{dueLabel}</span>
              <ChevronDown className="h-2.5 w-2.5 opacity-70" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>

          {task.notes && (
            <p className="mt-1.5 text-xs leading-relaxed text-[#A1A1AA]">{task.notes}</p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => onShare(task)}
            title="Copiar / enviar por WhatsApp"
            aria-label={`Compartir ${task.title}`}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#A1A1AA] transition hover:bg-[#09090B] hover:text-[#FAFAFA]"
          >
            <Share2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onDelete(task.id)}
            aria-label={`Eliminar ${task.title}`}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#A1A1AA] transition hover:bg-[#09090B] hover:text-[#FAFAFA]"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Selector rápido de fecha en 1 toque */}
      {pickingDate && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 rounded-xl border border-[#27272A] bg-[#09090B] p-2">
          <button
            type="button"
            onClick={() => {
              onChangeDate(task.id, todayISO);
              setPickingDate(false);
            }}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
              task.dueDate === todayISO
                ? 'border-[#FFFFFF] bg-[#FFFFFF] text-[#09090B]'
                : 'border-[#27272A] bg-[#121215] text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeDate(task.id, tomorrowISO);
              setPickingDate(false);
            }}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
              task.dueDate === tomorrowISO
                ? 'border-[#FFFFFF] bg-[#FFFFFF] text-[#09090B]'
                : 'border-[#27272A] bg-[#121215] text-[#A1A1AA] hover:text-[#FAFAFA]'
            }`}
          >
            Mañana
          </button>
          {nextClass && (
            <button
              type="button"
              onClick={() => {
                onChangeDate(task.id, nextClass.dateISO);
                setPickingDate(false);
              }}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                task.dueDate === nextClass.dateISO
                  ? 'border-[#FFFFFF] bg-[#FFFFFF] text-[#09090B]'
                  : 'border-[#27272A] bg-[#121215] text-[#A1A1AA] hover:text-[#FAFAFA]'
              }`}
            >
              Próx. clase ({nextClass.dayName.slice(0, 3)})
            </button>
          )}
          <label className="inline-flex items-center gap-1 rounded-full border border-[#27272A] bg-[#121215] px-2.5 py-1 text-[11px] font-medium text-[#FAFAFA] transition hover:border-[#3F3F46]">
            <Calendar className="h-3 w-3 text-[#A1A1AA]" strokeWidth={1.75} aria-hidden="true" />
            <input
              type="date"
              value={task.dueDate || ''}
              onChange={(e) => {
                if (e.target.value) {
                  onChangeDate(task.id, e.target.value);
                  setPickingDate(false);
                }
              }}
              style={{ colorScheme: 'dark' }}
              aria-label="Elegir fecha personalizada"
              className="w-[106px] cursor-pointer bg-transparent font-mono text-[11px] text-[#FAFAFA] focus:outline-none"
            />
          </label>
          {task.dueDate && (
            <button
              type="button"
              onClick={() => {
                onChangeDate(task.id, null);
                setPickingDate(false);
              }}
              className="rounded-full border border-[#27272A] bg-transparent px-2.5 py-1 text-[11px] text-[#A1A1AA] transition hover:text-[#FAFAFA]"
            >
              Sin fecha
            </button>
          )}
        </div>
      )}

      {/* Selector rápido de asignatura en 1 toque */}
      {pickingModule && (
        <div className="mt-2.5 flex flex-wrap gap-1.5 rounded-xl border border-[#27272A] bg-[#09090B] p-2">
          {CYCLE_MODULES.map((mod) => {
            const active = mod.id === moduleInfo.id;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => {
                  onChangeModule(task.id, mod.id);
                  setPickingModule(false);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                  active
                    ? 'border-[#FFFFFF] bg-[#FFFFFF] text-[#09090B]'
                    : 'border-[#27272A] bg-[#121215] text-[#A1A1AA] hover:text-[#FAFAFA]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: mod.color }}
                />
                <span>{mod.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Botonera ligera y compacta (sin bloques pesados a todo el ancho) */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 pt-1">
        <button
          type="button"
          onClick={() => onSetProgress(task.id, status === 'done' ? 'pending' : 'done')}
          className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-medium transition active:scale-[0.97] ${
            status === 'done'
              ? 'border-[#FFFFFF] bg-[#FFFFFF] text-[#09090B]'
              : 'border-[#27272A] bg-[#09090B] text-[#FAFAFA] hover:border-[#3F3F46]'
          }`}
        >
          <Check className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
          <span>Hecho</span>
        </button>

        {!task.isExam && (
          <button
            type="button"
            onClick={() => onSetProgress(task.id, status === 'half' ? 'pending' : 'half')}
            className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-medium transition active:scale-[0.97] ${
              status === 'half'
                ? 'border-[#FAFAFA] bg-[#27272A] text-[#FAFAFA]'
                : 'border-[#27272A] bg-transparent text-[#A1A1AA] hover:border-[#3F3F46] hover:text-[#FAFAFA]'
            }`}
          >
            <CircleDot className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
            <span>A medias</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onSetProgress(task.id, status === 'skip_today' ? 'pending' : 'skip_today')}
          title={
            task.isExam
              ? 'Oculta el aviso hoy sin alterar la fecha oficial del examen'
              : 'Posponer a mañana'
          }
          className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-medium transition active:scale-[0.97] ${
            status === 'skip_today'
              ? 'border-[#FAFAFA] bg-[#27272A] text-[#FAFAFA]'
              : 'border-[#27272A] bg-transparent text-[#A1A1AA] hover:border-[#3F3F46] hover:text-[#FAFAFA]'
          }`}
        >
          <SkipForward className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
          <span>Paso hoy</span>
        </button>
      </div>
    </article>
  );
}
