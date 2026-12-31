import React from 'react';
import { BookOpen, Lock, MapPin, X } from 'lucide-react';
import { STORY_NOTES } from '../game/rules';

interface JournalModalProps {
  foundNotes: string[];
  onClose: () => void;
}

export const JournalModal: React.FC<JournalModalProps> = ({ foundNotes, onClose }) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/55">
      <div className="w-full max-w-3xl max-h-[86vh] short:max-h-full hud-panel-solid rounded-lg flex flex-col overflow-hidden short:block short:overflow-y-auto">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-bold text-[#f2ece0] flex items-center gap-2">
              <BookOpen className="w-6 h-6 text-[#7ae3d8]" />
              <span>Diario de Bogotá</span>
            </h2>
            <p className="text-xs text-[#b8b1a2]">
              Notas y grabaciones recuperadas en la ciudad ({foundNotes.length}/{STORY_NOTES.length}).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar diario de Bogotá"
            className="h-9 w-9 rounded bg-[#232622] hover:bg-[#31352f] flex items-center justify-center text-[#e6dfd1] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto short:overflow-visible px-6 py-4 grid sm:grid-cols-2 gap-3.5">
          {STORY_NOTES.map((note) => {
            const found = foundNotes.includes(note.id);
            return (
              <div
                key={note.id}
                className={`p-4 rounded border flex flex-col gap-2 ${
                  found
                    ? 'bg-[#182122] border-[#5cc4ba]/50'
                    : 'bg-[#161916] border-white/10 opacity-85'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#f4efe3]">
                    {found ? note.title : 'Registro sin recuperar'}
                  </h3>
                  {!found && <Lock className="w-3.5 h-3.5 text-[#8f8a7d] shrink-0 mt-0.5" />}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-[#9ec4c0]">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span>{note.zone}</span>
                  {found && <span className="text-[#8e887a]">· {note.date}</span>}
                </div>
                {found ? (
                  <>
                    <p className="text-xs text-[#dcd5c6] leading-relaxed italic mt-1">
                      {note.text}
                    </p>
                    <span className="text-[10.5px] font-medium text-[#7ae3d8] mt-auto pt-1">
                      — {note.author}
                    </span>
                  </>
                ) : (
                  <p className="text-xs text-[#918b7e] mt-1">
                    Explora esta zona de Bogotá y busca la grabadora brillante [E] para obtener +1 PH.
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="px-6 py-3 border-t border-white/10 flex justify-between items-center text-xs text-[#b8b1a2]">
          <span>Cada grabación encontrada otorga +1 PH y se guarda automáticamente.</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[#2a2e29] hover:bg-[#383d36] text-[#f0ede6] font-medium cursor-pointer"
          >
            Volver al juego [J]
          </button>
        </div>
      </div>
    </div>
  );
};
