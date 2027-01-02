import React from 'react';
import type { HudSnapshot } from '../game/types';
import { ENDINGS, neighbors } from '../game/story';

/** El final: abajo el relato, arriba se ve la calle. */
export const EndingPanel: React.FC<{ hud: HudSnapshot; onBack: () => void; onTitle: () => void }> = ({ hud, onBack, onTitle }) => {
  const e = ENDINGS[hud.ending!];
  const guest = Boolean(hud.room && !hud.room.host);
  const folk = neighbors(new Set(hud.done)).map((s) => s.name);
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 p-4 pt-20 flex justify-center bg-gradient-to-t from-black/90 via-black/65 to-transparent">
      <section aria-labelledby="final" className="w-full max-w-2xl text-center hud-text-shadow">
        <h2 id="final" className="font-display text-4xl short:text-3xl font-bold text-[#f0c05e]">{e.title}</h2>
        <p className="mt-2 text-[15px] short:text-[13px] leading-relaxed text-[#f4efe3]">{e.epilogue}</p>
        {folk.length > 0 && <p className="mt-2 text-[13px] text-[#d6cfc0]">{e.names}: {folk.join(', ')}.</p>}
        <p className="mt-2 text-xs text-[#bdb6a6] font-mono-num">{hud.kills} bajas · {hud.score} puntos</p>
        {guest ? <p role="status" className="mt-3 text-sm text-[#f4efe3]">Esperando a {hud.mate?.name ?? 'tu compañero'}…</p> : (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button type="button" data-start="true" onClick={onBack} className="px-6 py-2.5 rounded bg-[#d99f38] hover:bg-[#eab34a] text-[#141512] text-sm font-semibold cursor-pointer">
              {hud.ending === 'barrio' ? 'Seguir en el barrio' : 'Volver a antes de transmitir'}
            </button>
            <button type="button" onClick={onTitle} className="px-6 py-2.5 rounded bg-[#232622] hover:bg-[#31352f] text-[#ece5d5] text-sm cursor-pointer">Menú principal</button>
          </div>
        )}
      </section>
    </div>
  );
};
