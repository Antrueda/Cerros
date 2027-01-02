import React from 'react';
import { BookOpen, Check, HandHeart, Lock, MapPin, RadioTower, X } from 'lucide-react';
import { STORY_NOTES } from '../game/rules';
import { MISSIONS, pointId, SURVIVORS } from '../game/survivors';
import { chapter, PIECE_LIST, PIECES } from '../game/story';
import type { DistrictId } from '../game/types';

const PLACE: Record<DistrictId, string> = { centro: 'Centro', chapinero: 'Chapinero', monserrate: 'Monserrate', bolivar: 'Ciudad Bolívar' };

interface JournalModalProps {
  foundNotes: string[];
  done: string[];
  story: boolean;
  onClose: () => void;
}

export const JournalModal: React.FC<JournalModalProps> = ({ foundNotes, done, story, onClose }) => {
  const c = chapter(new Set(done));
  const steps: Array<[string, boolean]> = [
    ['Contestar la voz en el radio del refugio', done.includes('his_voz')],
    ...PIECE_LIST.map((d): [string, boolean] => [`Conseguir ${PIECES[d].name} en ${PLACE[d]}: ${MISSIONS[d].title.toLowerCase()}`, done.includes(`pie_${d}`)]),
    ['Encender las fogatas y armar la antena en Monserrate', done.includes('his_antena')],
    ['Aguantar la última noche con la señal al aire', done.includes('his_noche')],
    ['Elegir qué transmitir', c === 'libre'],
  ];
  const met = SURVIVORS.filter((s) => done.includes(`hab_${s.id}`));
  const home = SURVIVORS.filter((s) => done.includes(`sob_${s.id}`)).length;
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
          {story && <>
            <h3 className="sm:col-span-2 text-sm font-bold text-[#f4efe3] flex items-center gap-2"><RadioTower className="w-4 h-4 text-[#f0c05e]" /> La señal</h3>
            <ol className="sm:col-span-2 p-3 rounded border bg-[#221e16] border-[#d99f38]/50 text-xs text-[#dcd5c6] space-y-1">
              {steps.map(([text, ok]) => <li key={text} className="flex items-center gap-2"><Check className={`w-3.5 h-3.5 shrink-0 ${ok ? 'text-[#9fe08a]' : 'opacity-15'}`} /><span className="sr-only">{ok ? 'Hecho:' : 'Pendiente:'}</span>{text}</li>)}
            </ol>
          </>}
          <h3 className="sm:col-span-2 text-sm font-bold text-[#f4efe3] flex items-center gap-2">
            <HandHeart className="w-4 h-4 text-[#9fe08a]" /> Encargos · {home} de {SURVIVORS.length} personas en el refugio
          </h3>
          {met.length === 0 && <p className="sm:col-span-2 text-xs text-[#b8b1a2]">Todavía no has ayudado a nadie. Hay gente pidiendo auxilio en cada barrio.</p>}
          {met.map((s) => {
            const lives = done.includes(`sob_${s.id}`);
            return (
              <div key={s.id} className={`p-3 rounded border ${lives ? 'bg-[#18221a] border-[#77c278]/50' : 'bg-[#221e16] border-[#d99f38]/50'}`}>
                <div className="text-sm font-bold text-[#f4efe3]">{s.name} <span className="font-normal text-[11px] text-[#b8b1a2]">· {s.trade} · {PLACE[s.district]}</span></div>
                <p className="text-xs text-[#dcd5c6] mt-1">{lives ? `Vive en el refugio. ${s.perk}.` : done.includes(`enc_${s.id}`) ? 'Encargo cumplido: vuelve a hablar.' : `${s.task}.`}</p>
              </div>
            );
          })}
          {(Object.keys(MISSIONS) as DistrictId[]).map((d) => {
            const m = MISSIONS[d];
            const n = m.points.filter((_, i) => done.includes(pointId(d, i))).length;
            return (
              <div key={d} className="p-3 rounded border bg-[#161916] border-white/15">
                <div className="text-sm font-bold text-[#f4efe3] flex items-center justify-between gap-2">
                  <span>{m.title} <span className="font-normal text-[11px] text-[#b8b1a2]">· {PLACE[d]}</span></span>
                  {n === m.points.length ? <Check className="w-4 h-4 text-[#9fe08a]" /> : <span className="font-mono-num text-xs">{n}/{m.points.length}</span>}
                </div>
                <p className="text-xs text-[#dcd5c6] mt-1">{n === m.points.length ? m.done : `${m.verb} en ${m.points.length} lugares del barrio. El ruido atrae infectados.`}</p>
              </div>
            );
          })}
          <h3 className="sm:col-span-2 text-sm font-bold text-[#f4efe3] flex items-center gap-2 mt-1">
            <BookOpen className="w-4 h-4 text-[#7ae3d8]" /> Notas y grabaciones
          </h3>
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
