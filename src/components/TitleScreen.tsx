import React from 'react';
import { canFullscreen, FullscreenButton } from './FullscreenButton';
import { Volume2, VolumeX } from 'lucide-react';
import { SureButton } from './SureButton';
import { Credits } from './Credits';
import { DIFFICULTY_META } from '../game/rules';
import type { DifficultyId } from '../game/types';

interface TitleScreenProps {
  onStart: () => void;
  onResist: () => void;
  onContinue: () => void;
  onOpenCreator: () => void;
  onOnline: () => void;
  /** Sala que ya está abierta. */
  roomCode: string;
  /** Carga, de 0 a 1. */
  ready: number;
  hasSavedGame: boolean;
  difficulty: DifficultyId;
  onSelectDifficulty: (d: DifficultyId) => void;
  bestScore: number;
  bestWave: number;
  muted: boolean;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStart,
  onResist,
  onContinue,
  onOpenCreator,
  onOnline,
  roomCode,
  ready,
  hasSavedGame,
  difficulty,
  onSelectDifficulty,
  bestScore,
  bestWave,
  muted,
  onToggleMute,
}) => {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between gap-3 p-8 md:p-14 short:px-10 short:py-4 overflow-y-auto pointer-coarse:pointer-events-auto">
      {/* Subtle left-side scrim so title lockup reads effortlessly over live Bogotá 3D vista */}
      <div
        className="fixed inset-0 -z-10 pointer-events-none"
        style={{
          background:
            'linear-gradient(95deg, rgba(13,15,13,0.88) 0%, rgba(13,15,13,0.52) 42%, rgba(13,15,13,0.08) 76%, rgba(13,15,13,0.28) 100%)',
        }}
      />

      {/* Top row: quiet audio utility only */}
      <div className="flex justify-end gap-2 pointer-events-auto short:absolute short:right-6 short:top-4">
        <FullscreenButton label className="h-10 px-4 flex items-center gap-2 rounded hud-panel text-sm text-[#e6dfd1] hover:text-[#f5c156] transition-colors cursor-pointer" />
        <button
          type="button"
          onClick={(e) => {
            onToggleMute();
            e.currentTarget.blur();
          }}
          aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
          className="h-10 w-10 flex items-center justify-center rounded hud-panel text-[#e6dfd1] hover:text-[#f5c156] transition-colors cursor-pointer"
        >
          {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </button>
      </div>

      {/* Main Asymmetric Left Lockup over calm negative space */}
      <div className="max-w-xl pointer-events-auto">
        {/* Bespoke inline SVG Title Emblem */}
        <svg
          viewBox="0 0 460 132"
          className="w-full max-w-[440px] short:max-w-[270px] h-auto mb-3 short:mb-1 drop-shadow-[0_6px_18px_rgba(0,0,0,0.65)]"
          role="img"
          aria-label="Cerros de Ceniza"
        >
          {/* Mountain ridge & Monserrate silhouette line */}
          <path
            d="M4 34 L48 16 L84 26 L132 7 L148 14 L196 29 L246 21 L298 31 L456 31"
            fill="none"
            stroke="#d99f38"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.9"
          />
          <rect x="128" y="0" width="8" height="10" fill="#f0ede6" opacity="0.85" />
          <text
            x="2"
            y="84"
            fill="#f4efe3"
            fontFamily="Barlow Condensed, sans-serif"
            fontWeight="700"
            fontSize="66"
            letterSpacing="2"
          >
            CERROS DE
          </text>
          <text
            x="2"
            y="124"
            fill="#e0a63b"
            fontFamily="Barlow Condensed, sans-serif"
            fontWeight="700"
            fontSize="52"
            letterSpacing="4.5"
          >
            CENIZA
          </text>
        </svg>

        <p className="text-[15px] text-[#d6cfc0] leading-relaxed mb-7 short:mb-3 short:text-[13px] max-w-md hud-text-shadow">
          Alguien pide ayuda por radio. Recorre cuatro barrios, arma la antena de Monserrate y aguanta la noche en que toda Bogotá escuche.
        </p>

        {/* Difficulty Selector */}
        <div className="mb-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['explorador', 'superviviente', 'realista'] as DifficultyId[]).map((d) => {
              const active = difficulty === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => onSelectDifficulty(d)}
                  className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#e0a63b] text-[#141512]'
                      : 'hud-panel text-[#d6cfc0] hover:text-[#f5d27b]'
                  }`}
                >
                  {DIFFICULTY_META[d].label}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-[#bdb6a6] mt-1.5 hud-text-shadow">
            {DIFFICULTY_META[difficulty].description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={hasSavedGame ? onContinue : onStart}
            disabled={ready < 1}
            className="disabled:opacity-60 disabled:cursor-wait px-7 py-3 bg-[#d99f38] hover:bg-[#eab34a] text-[#141512] font-semibold text-sm tracking-wide rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            {ready < 1 ? `Cargando ${Math.round(ready * 100)} %` : hasSavedGame ? 'Continuar la historia' : 'Jugar la historia'}
          </button>
          {hasSavedGame && (
            <SureButton
              ask
              sure="¿Borrar lo guardado?"
              onClick={onStart}
              disabled={ready < 1}
              className="disabled:opacity-60 disabled:cursor-wait px-6 py-3 hud-panel hover:bg-[#2a2d28] text-[#f0ede6] font-medium text-sm rounded transition-colors cursor-pointer whitespace-nowrap"
            >
              Nueva partida
            </SureButton>
          )}
          <button
            type="button"
            onClick={onResist}
            disabled={ready < 1}
            title="Cinco oleadas de una sentada; no toca tu historia guardada"
            className="disabled:opacity-60 disabled:cursor-wait px-6 py-3 bg-[#2a4a47] hover:bg-[#355e5a] border border-[#67cfc5]/55 text-[#eafaf8] font-semibold text-sm rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            Resistencia: 5 oleadas
          </button>
          <button
            type="button"
            onClick={onOnline}
            className="px-6 py-3 hud-panel hover:bg-[#2a2d28] border border-[#67cfc5]/45 text-[#eafaf8] font-medium text-sm rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            {roomCode ? `Sala ${roomCode}` : 'Jugar con alguien'}
          </button>
          <button
            type="button"
            onClick={onOpenCreator}
            className="px-6 py-3 hud-panel hover:bg-[#2a2d28] text-[#f0ede6] font-medium text-sm rounded transition-colors cursor-pointer whitespace-nowrap"
          >
            Personalizar personaje
          </button>
          <Credits className="px-6 py-3 hud-panel hover:bg-[#2a2d28] text-[#f0ede6] font-medium text-sm rounded transition-colors cursor-pointer whitespace-nowrap" />
        </div>

        {(bestScore > 0 || bestWave > 1) && (
          <div className="mt-5 flex items-center gap-2 text-xs text-[#bfb8a8] font-mono-num">
            <span>Mejor marca: {bestScore}</span>
            <span aria-hidden="true">·</span>
            <span>Oleada máxima: {bestWave}</span>
          </div>
        )}
      </div>

      {/* Bottom clean borderless control hint */}
      <div className="hidden pointer-coarse:block text-xs text-[#cfc8b9] hud-text-shadow">
        Izquierda: mover, y correr si pasas del borde · Derecha: mirar · Toca el arma que llevas para recargar
        {!canFullscreen() && !window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches && ' · En iPhone, para pantalla completa: Compartir → Agregar a inicio'}
      </div>
      <div className="pointer-coarse:hidden text-xs text-[#cfc8b9] hud-text-shadow tracking-wide">
        WASD Mover · Espacio Parkour/Escapar · 1-3 Armas · E Tirolesa/Notas/Usar · J Diario · O Habilidades · I Esporas · X Humo · Y Botella · H Vendaje/Sangrado
      </div>
    </div>
  );
};
