import { SureButton } from './SureButton';
import React, { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import type { HudSnapshot } from '../game/types';
import { cleanCode, CODE_LENGTH } from '../game/net/room';

const PRIMARY = 'w-full py-3 rounded bg-[#d99f38] hover:bg-[#eab34a] disabled:bg-[#3a3a33] disabled:text-[#a8a193] text-[#141512] font-semibold text-sm cursor-pointer disabled:cursor-default';
const SECOND = 'w-full py-2.5 rounded bg-[#232622] hover:bg-[#31352f] text-[#ece5d5] text-sm font-medium cursor-pointer';
const FIELD = 'min-w-0 flex-1 w-full rounded bg-[#141614] border border-white/15 px-3 py-2 text-sm text-[#f4efe3]';

/** Código y enlace de la sala abierta. */
export const RoomInvite: React.FC<{ code: string }> = ({ code }) => {
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}${window.location.pathname}?sala=${code}`;
  return (
    <div className="space-y-2.5 text-center">
      <p className="text-xs text-[#c2bbb0]">Código de la sala</p>
      <p data-testid="room-code" className="font-display text-4xl font-bold tracking-[0.22em] text-[#f0c05e]">{code}</p>
      <div className="flex gap-2">
        <input readOnly aria-label="Enlace de la sala" value={link} onFocus={(e) => e.target.select()} className={FIELD} />
        <button
          type="button"
          onClick={(e) => {
            const field = e.currentTarget.previousElementSibling as HTMLInputElement;
            const byHand = () => { field.select(); setCopied(document.execCommand('copy')); };
            if (navigator.clipboard) void navigator.clipboard.writeText(link).then(() => setCopied(true), byHand);
            else byHand();
          }}
          className="px-3 rounded bg-[#232622] hover:bg-[#31352f] text-[#ece5d5] text-xs font-medium cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
        >
          {copied ? <Check className="w-4 h-4 text-[#9fe08a]" /> : <Copy className="w-4 h-4" />}
          {copied ? 'Copiado' : 'Copiar enlace'}
        </button>
      </div>
    </div>
  );
};

interface OnlinePanelProps {
  hud: HudSnapshot;
  /** Código que venía en el enlace. */
  invited: string;
  onCreate: () => void;
  onJoin: (code: string) => void;
  onLeave: () => void;
  onStart: () => void;
  onContinue: () => void;
  onOpenCreator: () => void;
  onClose: () => void;
}

/** Jugar con alguien: crear una sala o entrar a la de otro. */
export const OnlinePanel: React.FC<OnlinePanelProps> = ({ hud, invited, onCreate, onJoin, onLeave, onStart, onContinue, onOpenCreator, onClose }) => {
  const [typed, setTyped] = useState(invited);
  const code = cleanCode(typed);
  const room = hud.room;
  const open = room && room.status !== 'closed';
  const name = hud.mate?.name ?? 'Tu compañero';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/62">
      <div role="dialog" aria-label="Jugar con alguien" className="w-full max-w-md max-h-full overflow-y-auto hud-panel-solid rounded-lg p-6 short:py-3 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-3xl font-bold text-[#f4efe3]">Jugar con alguien</h2>
          <button type="button" data-back="true" onClick={onClose} aria-label="Cerrar" className="h-10 w-10 rounded flex items-center justify-center text-[#ece5d5] hover:bg-[#31352f] cursor-pointer"><X className="w-5 h-5" /></button>
        </div>

        {!open && (
          <>
            {room?.error && <p role="alert" className="rounded border border-[#e84838]/60 bg-[#361818] px-3 py-2 text-sm text-[#ffd4cc]">{room.error}</p>}
            <form className="space-y-2.5" onSubmit={(e) => { e.preventDefault(); onJoin(code); }}>
              <label htmlFor="room-code" className="block text-sm text-[#d6cfc0]">{invited ? 'Te invitaron a una partida' : 'Entrar a la partida de alguien'}</label>
              <input id="room-code" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Código, por ejemplo K7M2P" autoComplete="off" autoCapitalize="characters" className={`${FIELD} uppercase tracking-widest`} />
              <button type="submit" disabled={code.length !== CODE_LENGTH} className={invited ? PRIMARY : SECOND}>Entrar</button>
            </form>
            <div className="pt-3 border-t border-white/10 space-y-2.5">
              <p className="text-sm text-[#d6cfc0]">O invita tú: se juega en tu partida, con tus armas y mejoras, y cada uno con su personaje.</p>
              <button type="button" onClick={onCreate} className={invited ? SECOND : PRIMARY}>Crear una sala</button>
            </div>
          </>
        )}

        {open && (room.status === 'opening' || room.status === 'joining') && (
          <p role="status" className="py-8 text-center text-sm text-[#d6cfc0]">{room.status === 'opening' ? 'Creando la sala…' : `Entrando a la sala ${room.code}…`}</p>
        )}

        {open && room.host && room.status !== 'opening' && (
          <>
            {room.status === 'waiting' && <RoomInvite code={room.code} />}
            <p role="status" className="text-center text-sm text-[#d6cfc0]">
              {room.status === 'connected' ? `${name} ya está en la sala.` : 'Manda el enlace. Puedes empezar ya: tu compañero entra cuando llegue. Deja esta página abierta.'}
            </p>
            <SureButton ask={hud.hasSavedGame} sure="¿Borrar lo guardado?" data-start="true" onClick={onStart} disabled={hud.ready < 1} className={PRIMARY}>
              {hud.ready < 1 ? `Cargando ${Math.round(hud.ready * 100)} %` : hud.hasSavedGame ? 'Nueva partida' : 'Empezar'}
            </SureButton>
            {hud.hasSavedGame && <button type="button" onClick={onContinue} disabled={hud.ready < 1} className={SECOND}>Continuar mi partida</button>}
          </>
        )}

        {open && !room.host && room.status === 'connected' && (
          <>
            <p role="status" className="py-4 text-center text-sm text-[#f4efe3]">{hud.ready < 1 ? `Cargando ${Math.round(hud.ready * 100)} %` : `Listo. Esperando a que ${name} empiece la partida…`}</p>
            <button type="button" onClick={onOpenCreator} className={SECOND}>Personalizar mi personaje</button>
          </>
        )}

        {open && <button type="button" onClick={onLeave} className="w-full py-2 text-xs text-[#c2bbb0] hover:text-[#f4efe3] underline cursor-pointer">{room.host ? 'Cerrar la sala' : 'Salir de la sala'}</button>}
      </div>
    </div>
  );
};
