import React from 'react';
import { RadioTower } from 'lucide-react';
import { ENDINGS, type Ending } from '../game/story';

/** Lo último que decide la historia: qué se dice por radio. */
export const TransmitPanel: React.FC<{ onChoose: (kind: Ending) => void; onClose: () => void }> = ({ onChoose, onClose }) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/62">
    <div role="dialog" aria-labelledby="transmitir" className="w-full max-w-2xl max-h-full overflow-y-auto hud-panel-solid rounded-lg p-6 short:p-4">
      <h2 id="transmitir" className="font-display text-3xl font-bold text-[#f4efe3] flex items-center gap-2">
        <RadioTower className="w-6 h-6 text-[#f0c05e]" /> Toda Bogotá escucha
      </h2>
      <p className="text-sm text-[#c2bbb0] mt-1">¿Qué vas a decir?</p>
      <div className="mt-4 grid sm:grid-cols-2 gap-3">
        {(Object.keys(ENDINGS) as Ending[]).map((k) => (
          <button key={k} type="button" onClick={() => onChoose(k)} className="p-4 text-left rounded bg-[#232622] border border-[#d99f38]/45 hover:bg-[#31352f] cursor-pointer">
            <span className="block text-base font-bold text-[#f0c05e]">{ENDINGS[k].title}</span>
            <span className="block mt-1.5 text-[13px] leading-snug text-[#ece5d5]">{ENDINGS[k].offer}</span>
          </button>
        ))}
      </div>
      <button type="button" onClick={onClose} className="mt-4 w-full py-2.5 rounded bg-[#232622] hover:bg-[#31352f] text-[#ece5d5] text-sm cursor-pointer">Todavía no</button>
    </div>
  </div>
);
