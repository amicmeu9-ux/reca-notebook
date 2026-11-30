import { useState } from 'react';
import { 
  MapPin, 
  Clock, 
  AlertCircle,
  GraduationCap
} from 'lucide-react';
import { SALESIANS_1_COMERCIO, type DaySchedule } from '../../config/classroomData';
import type { NotebookTask } from '../../types/notebook';

interface ClassroomViewProps {
  tasks: NotebookTask[];
}

export function ClassroomView({ tasks }: ClassroomViewProps) {
  // Determine current day of week (1=Monday, 5=Friday)
  const today = new Date().getDay();
  const defaultShort: 'DL' | 'DT' | 'DM' | 'DJ' | 'DV' = 
    today === 1 ? 'DL' :
    today === 2 ? 'DT' :
    today === 3 ? 'DM' :
    today === 4 ? 'DJ' :
    today === 5 ? 'DV' : 'DL';

  const [selectedDayShort, setSelectedDayShort] = useState<'DL' | 'DT' | 'DM' | 'DJ' | 'DV'>(defaultShort);

  const currentDaySchedule: DaySchedule = 
    SALESIANS_1_COMERCIO.schedule.find(d => d.dayShort === selectedDayShort) || 
    SALESIANS_1_COMERCIO.schedule[0];

  // Filter tasks that might correspond to subjects
  const studyTasks = tasks.filter(t => t.category === 'Estudios' || t.title.toLowerCase().includes('examen') || t.title.toLowerCase().includes('entrega'));

  return (
    <div className="flex flex-col h-full bg-[#0d0f12] text-white overflow-y-auto pb-28 pt-4 px-4 select-none">
      {/* Header Institución & Ciclo */}
      <div className="flex items-center justify-between pb-4 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF2E43] animate-pulse" />
            <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-1.5">
              <span>{SALESIANS_1_COMERCIO.institute}</span>
              <span className="text-[#FF2E43] text-sm font-semibold uppercase tracking-wider px-2 py-0.5 bg-[#FF2E43]/10 rounded-full border border-[#FF2E43]/20">
                {SALESIANS_1_COMERCIO.shortName}
              </span>
            </h1>
          </div>
          <p className="text-xs text-white/50 mt-0.5">{SALESIANS_1_COMERCIO.name}</p>
        </div>

        <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-medium text-white/80">
          <MapPin className="w-3.5 h-3.5 text-[#FF2E43]" />
          <span>Aula Comerç</span>
        </div>
      </div>

      {/* Selector de Días: DL, DT, DM, DJ, DV */}
      <div className="my-4">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-white/40 mb-2 flex items-center justify-between">
          <span>Horari Setmanal</span>
          <span className="text-[#FF2E43] font-mono">{currentDaySchedule.dayName}</span>
        </div>
        <div className="grid grid-cols-5 gap-2">
          {SALESIANS_1_COMERCIO.schedule.map((day) => {
            const isSelected = selectedDayShort === day.dayShort;
            return (
              <button
                key={day.dayShort}
                type="button"
                onClick={() => setSelectedDayShort(day.dayShort)}
                className={`flex flex-col items-center py-2.5 px-1 rounded-2xl transition-all duration-200 border ${
                  isSelected
                    ? 'bg-[#FF2E43] text-white border-[#FF2E43] shadow-[0_0_16px_rgba(255,46,67,0.35)] scale-[1.02]'
                    : 'bg-white/5 text-white/70 border-white/5 hover:bg-white/10'
                }`}
              >
                <span className="text-sm font-bold tracking-wide">{day.dayShort}</span>
                <span className={`text-[10px] mt-0.5 ${isSelected ? 'text-white/90 font-medium' : 'text-white/40'}`}>
                  {day.periods.length}h
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Lista de Clases del Día Seleccionado */}
      <div className="flex-1 space-y-2.5">
        <div className="flex items-center justify-between text-xs text-white/50 px-1">
          <span className="flex items-center gap-1 font-medium">
            <Clock className="w-3.5 h-3.5 text-[#FF2E43]" />
            Sessions de {currentDaySchedule.dayName}
          </span>
          <span className="text-[11px]">{currentDaySchedule.periods.length} matèries</span>
        </div>

        {currentDaySchedule.periods.map((period, idx) => {
          // Check if there is an exam/task matching this subject
          const matchingTasks = studyTasks.filter(t => 
            t.title.toLowerCase().includes(period.code.toLowerCase()) || 
            t.title.toLowerCase().includes(period.name.toLowerCase())
          );

          return (
            <div
              key={`${selectedDayShort}-${period.code}-${idx}`}
              className="group relative p-3.5 rounded-2xl bg-[#14171d] border border-white/5 hover:border-white/15 transition-all duration-200 shadow-sm"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3">
                  {/* Punto con el color personalizado de la asignatura de Salesians */}
                  <div 
                    className="w-3.5 h-3.5 rounded-full mt-1 shrink-0 shadow-sm"
                    style={{ backgroundColor: period.color }}
                  />
                  <div>
                    <h3 className="text-sm font-bold text-white group-hover:text-white/90">
                      {period.code}
                    </h3>
                    <div className="flex items-center gap-2 mt-0.5 text-xs text-white/50">
                      <span className="text-white/70">
                        {period.name}
                      </span>
                      {period.classroom && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-white/40" />
                          {period.classroom}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Horario */}
                <div className="flex items-center gap-1 text-xs font-mono font-medium text-white/70 px-2 py-1 rounded-lg bg-white/5">
                  <Clock className="w-3 h-3 text-[#FF2E43]" />
                  <span>{period.start} - {period.end}</span>
                </div>
              </div>

              {/* Tareas o Exámenes pendientes para esta materia */}
              {matchingTasks.length > 0 && (
                <div className="mt-3 pt-2.5 border-t border-white/5 space-y-1.5">
                  {matchingTasks.map(t => (
                    <div 
                      key={t.id}
                      className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-[#FF2E43]/10 border border-[#FF2E43]/20 text-white"
                    >
                      <div className="flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 text-[#FF2E43] shrink-0" />
                        <span className="font-medium text-white/90">{t.title}</span>
                      </div>
                      {t.dueDate && (
                        <span className="text-[10px] font-mono text-[#FF2E43] bg-[#FF2E43]/20 px-1.5 py-0.5 rounded">
                          {t.dueDate}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {currentDaySchedule.periods.length === 0 && (
          <div className="p-8 text-center rounded-2xl bg-white/5 border border-dashed border-white/10 text-white/40 text-xs">
            No hi ha classes programades per a aquest dia.
          </div>
        )}
      </div>

      {/* Info complementaria */}
      <div className="mt-6 p-4 rounded-2xl bg-[#14171d] border border-white/5">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-white/80">
            <GraduationCap className="w-4 h-4 text-[#FF2E43]" />
            <span>Salesians Sarrià</span>
          </div>
          <span className="text-[11px] text-[#FF2E43] font-medium">1r Comerç</span>
        </div>
        <p className="text-xs text-white/40 leading-relaxed">
          Horari oficial de 1r de Comerç a Salesians. Pots utilitzar la veu des de la pestanya "Grabar" per afegir tasques, apunts o avisos d'exàmens directament a cadascuna d'aquestes matèries.
        </p>
      </div>
    </div>
  );
}
