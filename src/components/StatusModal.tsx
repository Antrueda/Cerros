import React from 'react';
import type { HudSnapshot } from '../game/types';
import type { QualityChoice } from '../game/quality';
import { padText } from '../game/pad';
import { RoomInvite } from './OnlinePanel';
import { SureButton } from './SureButton';
import { FullscreenButton } from './FullscreenButton';

const QUALITY_LABELS: Record<QualityChoice, string> = { auto: 'Automática', baja: 'Baja', media: 'Media', alta: 'Alta' };

const PAD_CONTROLS: Array<[button: string, does: string]> = [
  ['[Espacio]', 'Saltar, trepar'], ['[C]', 'Agacharse, deslizarse'], ['[R]', 'Recargar, bloquear'], ['[E]', 'Usar, rematar'],
  ['[Q]', 'Esquivar'], ['LT / RT', 'Apuntar / atacar'], ['L3', 'Correr'], ['[L]', 'Escuchar'],
  ['◀ ▶', 'Cambiar de arma'], ['[H]', 'Vendaje'], ['[K]', 'Mateo o señalar'], ['[Tab]', 'Mesa y morral'],
  ['[X] [Y] [T] [G]', 'Humo, botella, ladrillo y molotov'], ['[Z]', 'Linterna'], ['[B]', 'Construir'], ['[U]', 'Reparar'], ['[N]', 'Llamar la horda'],
];

const PadHelp: React.FC<{ sony: boolean }> = ({ sony }) => (
  <details className="mt-4 text-left text-xs text-[#c2bbb0]">
  <summary className="cursor-pointer">Controles del mando</summary>
  <dl className="mt-2 text-[11px] grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
    {PAD_CONTROLS.map(([button, does]) => (
      <React.Fragment key={does}>
        <dt className="font-semibold text-[#f0c05e]">{padText(sony ? button.replace('LT / RT', 'L2 / R2') : button, sony).replace(/[[\]]/g, '')}</dt>
        <dd>{does}</dd>
      </React.Fragment>
    ))}
  </dl>
  </details>
);

interface StatusModalProps {
  hud: HudSnapshot;
  mode: 'paused' | 'gameover';
  onResume: () => void;
  onSensitivityChange: (value: number) => void;
  onQualityChange: (value: QualityChoice) => void;
  onVibrationChange: (on: boolean) => void;
  /** Empieza la guía, o la salta si está en curso. */
  onGuide: () => void;
  onRestart: () => void;
  /** Sigue desde lo guardado. */
  onRetry: () => void;
  onOpenCreator: () => void;
  onTitle: () => void;
  onInvite: () => void;
  onLeaveRoom: () => void;
}

export const StatusModal: React.FC<StatusModalProps> = ({
  hud,
  mode,
  onResume,
  onSensitivityChange,
  onQualityChange,
  onVibrationChange,
  onGuide,
  onRestart,
  onRetry,
  onOpenCreator,
  onTitle,
  onInvite,
  onLeaveRoom,
}) => {
  const room = hud.room && (hud.room.host || hud.room.status === 'connected') ? hud.room : null;
  const guest = Boolean(room && !room.host);
  const isVictory = mode === 'gameover' && hud.victory;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/62">
      <div className="w-full max-w-md max-h-full overflow-y-auto hud-panel-solid rounded-lg p-6 short:py-3 text-center">
        <h2 className="font-display text-4xl font-bold tracking-wide text-[#f4efe3]">
          {mode === 'paused' ? (hud.mate ? 'El juego sigue' : 'Juego en pausa') : isVictory ? 'Refugio asegurado' : 'Refugio caído'}
        </h2>
        <p className="text-sm text-[#c2bbb0] mt-1.5">
          {mode === 'paused'
            ? hud.mate ? `Con ${hud.mate.name} en la partida no se puede pausar: busca un lugar seguro.` : 'Respira un segundo antes de volver a las calles de Bogotá.'
            : isVictory
              ? hud.mate ? 'Resistieron las 5 oleadas y aseguraron La Loma.' : 'Resististe las 5 oleadas y aseguraste La Loma.'
              : hud.shelter.integrity <= 0
                ? 'La horda derribó el portón y entró al refugio.'
                : hud.mate ? 'Cayeron los dos en las calles de ceniza.' : 'No lograste sobrevivir al ataque en las calles de ceniza.'}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-2.5 text-center">
          <div className="p-2.5 rounded bg-[#141614] border border-white/10">
            <div className="text-[10px] text-[#a8a193]">Oleada</div>
            <div className="font-mono-num text-xl font-bold text-[#f0c05e]">
              {hud.wave}{hud.maxWaves ? `/${hud.maxWaves}` : ''}
            </div>
          </div>
          <div className="p-2.5 rounded bg-[#141614] border border-white/10">
            <div className="text-[10px] text-[#a8a193]">Bajas</div>
            <div className="font-mono-num text-xl font-bold text-[#f4efe3]">{hud.kills}</div>
          </div>
          <div className="p-2.5 rounded bg-[#141614] border border-white/10">
            <div className="text-[10px] text-[#a8a193]">Puntos</div>
            <div className="font-mono-num text-xl font-bold text-[#f4efe3]">{hud.score}</div>
          </div>
        </div>

        {mode === 'paused' && (
          <label className="mt-5 flex items-center gap-3 text-xs text-[#c2bbb0]">
            <span className="whitespace-nowrap">Sensibilidad de la cámara</span>
            <input
              type="range"
              min={0.2}
              max={3}
              step={0.1}
              value={hud.mouseSensitivity}
              onChange={(e) => onSensitivityChange(Number(e.target.value))}
              className="flex-1 accent-[#d99f38]"
            />
            <span className="font-mono-num w-7 text-right">{hud.mouseSensitivity.toFixed(1)}</span>
          </label>
        )}

        {mode === 'paused' && (
          <div className="mt-4 flex items-center gap-3 text-xs text-[#c2bbb0]" role="group" aria-label="Calidad de imagen">
            <span>Imagen</span>
            <div className="flex-1 grid grid-cols-4 gap-1">
              {(Object.keys(QUALITY_LABELS) as QualityChoice[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  aria-pressed={hud.qualityChoice === q}
                  onClick={() => onQualityChange(q)}
                  className={`py-1.5 rounded text-[11px] cursor-pointer ${hud.qualityChoice === q ? 'bg-[#d99f38] text-[#141512] font-semibold' : 'bg-[#232622] hover:bg-[#31352f] text-[#ece5d5]'}`}
                >
                  {QUALITY_LABELS[q]}
                </button>
              ))}
            </div>
          </div>
        )}
        {mode === 'paused' && hud.qualityChoice === 'auto' && (
          <p className="mt-1.5 text-[11px] text-[#a8a193]">El juego usa ahora calidad {QUALITY_LABELS[hud.quality].toLowerCase()}, según la fluidez de tu equipo.</p>
        )}

        {mode === 'paused' && hud.vibration !== null && (
          <label className="mt-4 flex items-center justify-between gap-3 text-xs text-[#c2bbb0] cursor-pointer">
            Vibración
            <input type="checkbox" checked={hud.vibration} onChange={(e) => onVibrationChange(e.target.checked)} className="w-5 h-5 accent-[#d99f38]" />
          </label>
        )}
        {mode === 'paused' && hud.pad && <PadHelp sony={hud.pad === 'sony'} />}

        {!guest && (
          <div className="mt-5 pt-4 border-t border-white/10 space-y-2">
            {!room || room.status === 'closed' ? (
              <>
                {room?.error && <p role="alert" className="text-xs text-[#ffb4a6]">{room.error}</p>}
                <button type="button" onClick={onInvite} className="w-full py-2 rounded bg-[#2a4a47] hover:bg-[#355e5a] text-[#eafaf8] text-xs font-semibold cursor-pointer">Invitar a alguien a tu partida</button>
              </>
            ) : room.status === 'waiting' ? <RoomInvite code={room.code} /> : (
              <p role="status" className="text-xs text-[#c2bbb0]">{room.status === 'opening' ? 'Creando la sala…' : `${hud.mate?.name ?? 'Tu compañero'} está en tu partida.`}</p>
            )}
            {room && room.status !== 'closed' && <button type="button" onClick={onLeaveRoom} className="text-xs text-[#c2bbb0] hover:text-[#f4efe3] underline cursor-pointer">Cerrar la sala</button>}
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2">
          {mode === 'paused' ? (
            <button
              type="button"
              data-start="true"
              onClick={onResume}
              className="w-full py-2.5 rounded bg-[#d99f38] hover:bg-[#eab34a] text-[#141512] font-semibold text-sm cursor-pointer"
            >
              {hud.mate ? 'Volver al juego' : 'Reanudar'}
            </button>
          ) : guest ? (
            <p role="status" className="py-2 text-sm text-[#f4efe3]">Esperando a que {hud.mate?.name ?? 'tu compañero'} vuelva a empezar…</p>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRetry}
              className="w-full py-2.5 rounded bg-[#d99f38] hover:bg-[#eab34a] text-[#141512] font-semibold text-sm cursor-pointer"
            >
              {hud.mode === 'historia' ? 'Seguir desde lo guardado' : 'Intentar de nuevo'}
            </button>
          )}
          {mode === 'paused' && (hud.guide || hud.canGuide) && (
            <button type="button" onClick={onGuide} className="w-full py-2 rounded bg-[#232622] hover:bg-[#31352f] text-[#ece5d5] text-xs font-medium cursor-pointer">{hud.guide ? 'Saltar la guía' : 'Repetir la guía de los primeros minutos'}</button>
          )}
          <FullscreenButton label className="w-full py-2 rounded bg-[#232622] hover:bg-[#31352f] text-[#ece5d5] text-xs font-medium cursor-pointer flex items-center justify-center gap-2" />
          {guest ? (
            <button type="button" onClick={onLeaveRoom} className="py-2 rounded bg-[#232622] hover:bg-[#31352f] text-[#ece5d5] text-xs font-medium cursor-pointer">Salir de la sala</button>
          ) : <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={Boolean(hud.mate)}
              title={hud.mate ? 'Con alguien en la partida, cámbiate en el armario del refugio' : undefined}
              onClick={onOpenCreator}
              className="py-2 rounded bg-[#232622] hover:bg-[#31352f] text-[#ece5d5] text-xs font-medium cursor-pointer disabled:opacity-40 disabled:cursor-default"
            >
              Personaje
            </button>
            <SureButton
              ask={mode === 'paused' && hud.mode === 'historia'}
              sure="¿Borrar lo guardado?"
              onClick={mode === 'paused' ? onRestart : onTitle}
              className="py-2 rounded bg-[#232622] hover:bg-[#31352f] text-[#ece5d5] text-xs font-medium cursor-pointer"
            >
              {mode === 'paused' ? 'Empezar de cero' : 'Menú principal'}
            </SureButton>
          </div>}
        </div>
      </div>
    </div>
  );
};
