import React from 'react';
import { HeartPulse, MapPin } from 'lucide-react';
import { padText } from '../game/pad';
import type { HudSnapshot } from '../game/types';

/** Que el letrero no se corte en el borde. */
const inside = (x: number) => `clamp(3.5rem, ${x}%, calc(100% - 3.5rem))`;

/** El compañero, lo que se señalan y la caída, encima del juego. */
export const CoopOverlay: React.FC<{ hud: HudSnapshot; touch: boolean }> = ({ hud, touch }) => {
  const { room, mate } = hud;
  return (
    <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
      {hud.points.map((p) => (
        <div key={p.id} className="absolute -translate-x-1/2 -translate-y-full flex flex-col items-center" style={{ left: inside(p.x), top: `${p.y}%` }}>
          <span className={`px-1.5 py-0.5 rounded bg-[#141614]/85 text-[11px] font-semibold whitespace-nowrap ${p.mine ? 'text-[#ffd36b]' : 'text-[#8fe2d9]'}`}>{p.label} · {p.dist} m</span>
          <MapPin className={`w-6 h-6 ${p.mine ? 'text-[#ffd36b]' : 'text-[#8fe2d9]'}`} fill="#141614" />
        </div>
      ))}

      {mate?.inside && (mate.down > 0 || mate.edge || mate.dist > 6) && (
        <div className="absolute -translate-x-1/2 -translate-y-full text-center whitespace-nowrap hud-text-shadow" style={{ left: inside(mate.x), top: `${mate.y}%` }}>
          <div className={`text-xs font-semibold ${mate.down > 0 ? 'text-[#ff9a80]' : 'text-[#8fe2d9]'}`}>{mate.name} · {mate.dist} m</div>
          {mate.down > 0 && <div className="mt-0.5 px-1.5 py-0.5 rounded bg-[#4a1816]/94 text-[11px] font-bold text-[#ffd4ce] flex items-center justify-center gap-1"><HeartPulse className="w-3.5 h-3.5" /> Levantar · {mate.down}s</div>}
        </div>
      )}

      {room?.host && room.status === 'waiting' && (
        <div className={`absolute left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-[#141614]/85 text-[11px] text-[#d6cfc0] whitespace-nowrap ${touch ? 'top-3' : 'bottom-28'}`}>Sala <b className="text-[#f0c05e] tracking-wider">{room.code}</b> · esperando</div>
      )}

      {hud.down > 0 && (
        <div role="status" className="absolute inset-0 flex flex-col items-center justify-start pt-[24vh] gap-2 text-center" style={{ boxShadow: 'inset 0 0 160px rgba(150, 20, 16, 0.75)' }}>
          <div className="font-display text-5xl font-bold text-[#ffd4ce] hud-text-shadow">Caíste</div>
          <div className="text-sm text-[#f4efe3] hud-text-shadow">{mate?.name} tiene <b className="font-mono-num">{hud.down}s</b> para levantarte{hud.pad ? padText(' · [K] pedir ayuda', hud.pad === 'sony') : !touch && ' · [K] pedir ayuda'}</div>
        </div>
      )}
    </div>
  );
};
