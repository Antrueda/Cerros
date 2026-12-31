import React from 'react';
import type { HudSnapshot } from '../game/types';
import { FullscreenButton } from './FullscreenButton';

interface StatusModalProps {
  hud: HudSnapshot;
  mode: 'paused' | 'gameover';
  onResume: () => void;
  onSensitivityChange: (value: number) => void;
  onRestart: () => void;
  onOpenCreator: () => void;
  onTitle: () => void;
}

export const StatusModal: React.FC<StatusModalProps> = ({
  hud,
  mode,
  onResume,
  onSensitivityChange,
  onRestart,
  onOpenCreator,
  onTitle,
}) => {
  const isVictory = mode === 'gameover' && hud.victory;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/62">
      <div className="w-full max-w-md max-h-full overflow-y-auto hud-panel-solid rounded-lg p-6 short:py-3 text-center">
        <h2 className="font-display text-4xl font-bold tracking-wide text-[#f4efe3]">
          {mode === 'paused' ? 'Juego en pausa' : isVictory ? 'Refugio asegurado' : 'Refugio caído'}
        </h2>
        <p className="text-sm text-[#c2bbb0] mt-1.5">
          {mode === 'paused'
            ? 'Respira un segundo antes de volver a las calles de Bogotá.'
            : isVictory
              ? 'Resististe las 5 oleadas y aseguraste La Loma.'
              : hud.shelter.integrity <= 0
                ? 'La horda derribó el portón y entró al refugio.'
                : 'No lograste sobrevivir al ataque en las calles de ceniza.'}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-2.5 text-center">
          <div className="p-2.5 rounded bg-[#141614] border border-white/10">
            <div className="text-[10px] text-[#a8a193]">Oleada</div>
            <div className="font-mono-num text-xl font-bold text-[#f0c05e]">
              {hud.wave}/{hud.maxWaves}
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

        <div className="mt-6 flex flex-col gap-2">
          {mode === 'paused' ? (
            <button
              type="button"
              onClick={onResume}
              className="w-full py-2.5 rounded bg-[#d99f38] hover:bg-[#eab34a] text-[#141512] font-semibold text-sm cursor-pointer"
            >
              Reanudar
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="w-full py-2.5 rounded bg-[#d99f38] hover:bg-[#eab34a] text-[#141512] font-semibold text-sm cursor-pointer"
            >
              Intentar de nuevo
            </button>
          )}
          <FullscreenButton label className="w-full py-2 rounded bg-[#232622] hover:bg-[#31352f] text-[#ece5d5] text-xs font-medium cursor-pointer flex items-center justify-center gap-2" />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenCreator}
              className="py-2 rounded bg-[#232622] hover:bg-[#31352f] text-[#ece5d5] text-xs font-medium cursor-pointer"
            >
              Personaje
            </button>
            <button
              type="button"
              onClick={mode === 'paused' ? onRestart : onTitle}
              className="py-2 rounded bg-[#232622] hover:bg-[#31352f] text-[#ece5d5] text-xs font-medium cursor-pointer"
            >
              {mode === 'paused' ? 'Reiniciar' : 'Menú principal'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
