import React from 'react';
import {
  BookOpen,
  Box,
  CloudRain,
  Crosshair,
  Droplets,
  Ear,
  Eye,
  EyeOff,
  Flashlight,
  FlaskConical,
  Gamepad2,
  Hammer,
  Moon,
  Mountain,
  Pause,
  Radio,
  Shield,
  Skull,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  TriangleAlert,
  UserCheck,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { isMeleeWeapon, WEAPON_META, WEAPON_SLOTS } from '../game/rules';
import { padText } from '../game/pad';
import { FullscreenButton } from './FullscreenButton';
import type { BuildPieceId, FloatingCallout, HudSnapshot, WeaponId } from '../game/types';

interface PlayingHudProps {
  hud: HudSnapshot;
  onSelectWeapon: (w: WeaponId) => void;
  onOpenCrafting: () => void;
  onOpenSkills: () => void;
  onOpenJournal: () => void;
  onPause: () => void;
  onToggleMute: () => void;
  onUseBandage: () => void;
  onTriggerHorde: () => void;
  onToggleFlashlight: () => void;
  onToggleListen: () => void;
  onCycleTime: () => void;
  onToggleBuild: () => void;
  onSelectBuildPiece: (p: BuildPieceId) => void;
  onConfirmBuild: () => void;
  onToggleAlly: () => void;
  onRepairMelee: () => void;
  onThrowBottle: () => void;
  onThrowSmoke: () => void;
  onThrowSpore: () => void;
  onStruggleGrab: () => void;
  onSkipGuide: () => void;
  touchEnabled: boolean;
  onToggleTouch: () => void;
}

const CALLOUT_STYLES: Record<FloatingCallout['tone'], string> = {
  normal: 'text-[#f2ece0] text-xs font-semibold',
  crit: 'text-[#ff7c57] text-sm font-extrabold tracking-wide',
  exec: 'text-[#f5c864] text-sm font-extrabold tracking-wider',
  disarm: 'text-[#9ed0ff] text-xs font-extrabold tracking-wide',
  parry: 'text-[#ffe082] text-sm font-extrabold tracking-wide',
};

export const PlayingHud: React.FC<PlayingHudProps> = ({
  hud,
  onSelectWeapon,
  onOpenCrafting,
  onOpenSkills,
  onOpenJournal,
  onPause,
  onToggleMute,
  onUseBandage,
  onTriggerHorde,
  onToggleFlashlight,
  onToggleListen,
  onCycleTime,
  onToggleBuild,
  onSelectBuildPiece,
  onConfirmBuild,
  onToggleAlly,
  onRepairMelee,
  onThrowBottle,
  onThrowSmoke,
  onThrowSpore,
  onStruggleGrab,
  onSkipGuide,
  touchEnabled,
  onToggleTouch,
}) => {
  /** Con mando, los avisos nombran sus botones. */
  const k = (text: string) => (hud.pad ? padText(text, hud.pad === 'sony') : text);
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const ghostPct = Math.max(0, Math.min(100, (hud.hpGhost / Math.max(1, hud.maxHp)) * 100));
  const stamPct = Math.max(0, Math.min(100, (hud.stamina / Math.max(1, hud.maxStamina)) * 100));
  const posturePct = Math.max(0, Math.min(100, (hud.posture / Math.max(1, hud.maxPosture)) * 100));
  const gatePct = Math.max(0, Math.min(100, (hud.shelter.integrity / Math.max(1, hud.shelter.maxIntegrity)) * 100));
  const isRanged =
    hud.weapon === 'pistol' ||
    hud.weapon === 'shotgun' ||
    hud.weapon === 'bow' ||
    hud.weapon === 'ballesta';
  const activeIsMelee = isMeleeWeapon(hud.weapon);
  const durPct = Math.max(0, Math.min(100, hud.activeMeleeDurability));
  const buddy = hud.mate ?? hud.ally;
  const allyPct = Math.max(0, Math.min(100, (buddy.hp / Math.max(1, buddy.maxHp)) * 100));
  const missionPct = Math.max(
    0,
    Math.min(100, (hud.radioMission.progress / Math.max(1, hud.radioMission.goal)) * 100)
  );

  const weaponAmmoLabel = (w: WeaponId): string => {
    if (w === 'pistol') return `${hud.inventory.mag.pistol}/${hud.inventory.pistolAmmo}`;
    if (w === 'shotgun') return `${hud.inventory.mag.shotgun}/${hud.inventory.shotgunAmmo}`;
    if (w === 'bow') return `${hud.inventory.mag.bow}/${hud.inventory.arrows}`;
    if (w === 'ballesta') return `${hud.inventory.mag.ballesta}/${hud.inventory.crossbowBolts}`;
    return `Nv.${hud.meleeLevel}`;
  };

  const TimeIcon =
    hud.timeOfDayPhase === 'noche'
      ? Moon
      : hud.timeOfDayPhase === 'anochecer'
        ? Sunset
        : hud.timeOfDayPhase === 'amanecer'
          ? Sunrise
          : Sun;

  const parkourLabel: Record<HudSnapshot['parkourAction'], string | null> = {
    none: null,
    vault: 'Salto parkour',
    climb: 'Escalada',
    wallrun: 'Impulso en muro',
    roll: 'Rodar de caída',
    slide: 'Deslizando',
  };

  const activeParkourLabel = parkourLabel[hud.parkourAction];

  const statusTag = hud.buildMode
    ? 'Construcción'
    : hud.onZipline
      ? 'Tirolesa'
      : hud.isExecuting
        ? 'Ejecución'
        : hud.isReloading
          ? 'Recargando'
          : hud.parkourAction === 'wallrun'
            ? 'Impulso en muro'
            : hud.parkourAction === 'roll'
              ? 'Rodar de caída'
              : hud.isSliding
                ? 'Deslizando'
                : hud.isGuarding
                  ? 'Bloqueo'
                  : hud.inCover
                    ? 'Cobertura'
                    : hud.stealthLevel === 2
                      ? 'Detectado'
                      : hud.stealthLevel === 1
                        ? 'Alerta'
                        : hud.isCrouching
                          ? 'Oculto'
                          : hud.cameraHint;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 md:p-5">
      {/* Listen Mode peripheral acoustic vignette (zero backdrop-filter over WebGL) */}
      {hud.listenMode && (
        <div
          className="fixed inset-0 -z-10 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(16,22,20,0.04) 38%, rgba(8,14,14,0.58) 100%)',
            boxShadow: 'inset 0 0 110px rgba(108, 178, 174, 0.25)',
          }}
        />
      )}

      {/* Damage peripheral vignette */}
      {hud.damageFlash > 0.02 && (
        <div
          className="fixed inset-0 -z-10 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 110px rgba(185, 32, 24, ${Math.min(0.65, hud.damageFlash * 0.72)})`,
          }}
        />
      )}

      {/* Bleeding pulsing peripheral vignette */}
      {hud.bleeding > 0 && (
        <div
          className="fixed inset-0 -z-10 pointer-events-none animate-pulse"
          style={{
            boxShadow: 'inset 0 0 115px rgba(178, 22, 22, 0.56)',
          }}
        />
      )}

      {/* Toxic spores warning vignette */}
      {hud.inToxicZone && (
        <div
          className="fixed inset-0 -z-10 pointer-events-none"
          style={{ boxShadow: 'inset 0 0 90px rgba(132, 168, 42, 0.45)' }}
        />
      )}

      {/* Electric cable hazard edge warning */}
      {hud.inElectricHazard && (
        <div
          className="fixed inset-0 -z-10 pointer-events-none"
          style={{ boxShadow: 'inset 0 0 110px rgba(72, 168, 255, 0.52)' }}
        />
      )}

      {/* Smoke cloud concealment vignette */}
      {hud.inSmokeCloud && (
        <div
          className="fixed inset-0 -z-10 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(160,172,176,0.08) 28%, rgba(58,66,70,0.52) 100%)',
            boxShadow: 'inset 0 0 110px rgba(175, 190, 196, 0.32)',
          }}
        />
      )}

      {/* Thunderstorm lightning sky flash */}
      {hud.lightningFlash > 0.04 && (
        <div
          className="fixed inset-0 -z-10 pointer-events-none"
          style={{
            backgroundColor: `rgba(218, 232, 255, ${Math.min(0.42, hud.lightningFlash * 0.42)})`,
          }}
        />
      )}

      {/* World-projected enemy HP & posture bars */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        {hud.enemyBars.map((eb) => (
          <div
            key={eb.id}
            className="absolute -translate-x-1/2 -translate-y-full flex flex-col items-center gap-0.5"
            style={{ left: `${eb.x}%`, top: `${eb.y}%` }}
          >
            {(eb.staggered || eb.disarmed) && (
              <span
                className={`text-[9px] font-bold tracking-wider px-1 py-px rounded ${
                  eb.staggered
                    ? 'bg-[#d99f38]/95 text-[#141512]'
                    : 'bg-[#2a3b4c]/95 text-[#bfe3ff]'
                }`}
              >
                {eb.staggered ? 'ATURDIDO [E/F]' : 'DESARMADO'}
              </span>
            )}
            <div className="w-12 bg-black/70 rounded-xs p-px flex flex-col gap-px">
              <div className="h-1 w-full bg-black/60 overflow-hidden rounded-xs">
                <div
                  className={
                    eb.type === 'jefe'
                      ? 'h-full bg-[#ff6f3c]'
                      : eb.type === 'bruto'
                        ? 'h-full bg-[#e3563c]'
                        : 'h-full bg-[#d44a38]'
                  }
                  style={{ width: `${Math.max(0, Math.min(100, eb.hpPct))}%` }}
                />
              </div>
              <div className="h-0.5 w-full bg-black/60 overflow-hidden rounded-xs">
                <div
                  className="h-full bg-[#e5b84b]"
                  style={{ width: `${Math.max(0, Math.min(100, eb.posturePct))}%` }}
                />
              </div>
            </div>
          </div>
        ))}

        {/* Floating combat callouts (críticos, ejecuciones, desarmes, paradas) */}
        {hud.floatingCallouts.map((c) => (
          <div
            key={c.id}
            className={`absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap hud-text-shadow ${CALLOUT_STYLES[c.tone]}`}
            style={{ left: `${c.x}%`, top: `${c.y}%` }}
          >
            {c.text}
          </div>
        ))}
      </div>

      {/* Mira: se abre con la dispersión y muestra una X si algo tapa el tiro */}
      {(hud.isAiming || isRanged || hud.hitMarker > 0) && (
        <div className="fixed left-1/2 top-1/2 pointer-events-none" aria-hidden="true">
          <svg width="300" height="300" viewBox="-150 -150 300 300" className="-translate-x-1/2 -translate-y-1/2">
            {hud.aimBlocked ? (
              <path d="M-7 -7L7 7M7 -7L-7 7" stroke="#e8553c" strokeWidth="2.4" strokeLinecap="round" />
            ) : (
              <>
                <circle r="1.6" fill="#f4efe3" opacity="0.95" />
                {isRanged &&
                  [0, 90, 180, 270].map((a) => (
                    <path
                      key={a}
                      d={`M0 ${-hud.reticleGap - 2}v-7`}
                      transform={`rotate(${a})`}
                      stroke="#f4efe3"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      opacity={hud.isAiming ? 0.95 : 0.55}
                    />
                  ))}
              </>
            )}
            {hud.hitMarker > 0 && (
              <path
                d="M-10 -10l5 5M10 -10l-5 5M-10 10l5 -5M10 10l-5 -5"
                stroke={hud.hitMarkerCrit ? '#ff5f38' : '#e8a238'}
                strokeWidth={hud.hitMarkerCrit ? 2.6 : 1.8}
                strokeLinecap="round"
              />
            )}
          </svg>
        </div>
      )}

      {hud.needsMouseLock && !touchEnabled && (
        <div className="fixed left-1/2 top-[62%] -translate-x-1/2 px-4 py-2 rounded hud-panel text-sm text-[#f4efe3] text-center pointer-events-none">
          Haz clic en el juego para controlar la cámara
          <div className="text-[11px] text-[#bdb6a6] mt-0.5">
            Clic derecho apunta · R recarga · Clic central cambia de hombro · Esc libera el ratón
          </div>
        </div>
      )}

      {/* Clicker Grab Escape Interactive Struggle Overlay */}
      {hud.grabState && (
        <div className="fixed left-1/2 top-[58%] -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-auto w-[300px] hud-panel rounded border border-[#e84838]/80 px-4 py-3 text-center">
          <div className="flex items-center justify-between text-xs font-bold text-[#ffdfcf]">
            <span className="flex items-center gap-1.5">
              <TriangleAlert className="w-3.5 h-3.5 text-[#ff6647]" />
              ¡Agarre! {hud.grabState.enemyName}
            </span>
            <span className="font-mono-num text-[#ff9a80]">
              {hud.grabState.timeLeft.toFixed(1)}s
            </span>
          </div>
          <div className="mt-2 h-2.5 w-full bg-black/65 rounded-sm overflow-hidden">
            <div
              className="h-full bg-[#e0a63b] transition-all duration-75"
              style={{ width: `${Math.max(0, Math.min(100, hud.grabState.progress * 100))}%` }}
            />
          </div>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              onStruggleGrab();
              e.currentTarget.blur();
            }}
            className="mt-2.5 w-full py-1.5 rounded bg-[#d94d38] hover:bg-[#eb604a] text-[#fff6f0] text-xs font-extrabold tracking-wide cursor-pointer"
          >
            {k('Liberarse rápido [Espacio / E / F]')}
          </button>
        </div>
      )}

      {/* TOP BAR: Wave/Shelter/Weather left + Minimap/Utilities right */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left Stack: Zone/Shelter/Weather + Compact Ally & Radio Card */}
        <div className={touchEnabled ? 'w-40 shrink-0' : 'flex flex-col gap-2 w-[256px] shrink-0'}>
          {!touchEnabled && <>
          <div className="hud-panel rounded px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-4 text-[11px] text-[#c7bfb0]">
              <span className="truncate">{hud.zoneName}</span>
              <span className="font-mono-num text-[#e0a63b] shrink-0">
                Oleada {hud.wave}{hud.maxWaves ? `/${hud.maxWaves}` : ''}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 text-xs text-[#ece5d5]">
                <Shield className="w-3.5 h-3.5 text-[#d99f38]" />
                <span>{hud.shelter.integrity <= 0 ? 'Portón derribado' : hud.shelter.gateShut ? 'Portón cerrado' : 'Portón abierto'}</span>
              </div>
              <span className="font-mono-num text-xs font-bold text-[#f4efe3]">{Math.round(gatePct)}%</span>
            </div>
            <div className="mt-1 h-1.5 w-full bg-black/55 rounded-sm overflow-hidden">
              <div
                className="h-full bg-[#d99f38] transition-all duration-150"
                style={{ width: `${gatePct}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
              {!hud.hasShelter ? (
                <span className="text-[#c7bfb0]">Aquí no llega la horda</span>
              ) : hud.phase === 'explore' ? (
                <>
                  <span className="text-[#c7bfb0] font-mono-num">{hud.guide || hud.dynamicEvent?.waits ? 'La horda espera' : `Horda en ${hud.phaseTimer}s`}</span>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      onTriggerHorde();
                      e.currentTarget.blur();
                    }}
                    className="pointer-events-auto text-[#e0a63b] hover:text-[#f5c864] underline cursor-pointer"
                  >
                    {k('Iniciar [N]')}
                  </button>
                </>
              ) : (
                <span className="text-[#eb6b4b] font-mono-num font-semibold">
                  Horda activa · {hud.enemiesRemaining} enemigos
                </span>
              )}
            </div>
            {hud.objective && <div className={`mt-1 text-[11px] font-semibold ${hud.phase === 'explore' ? 'text-[#c7bfb0]' : 'text-[#ffd36b]'}`}>{hud.objective}</div>}
            <div className="mt-1.5 pt-1.5 border-t border-white/10 flex items-center justify-between gap-2 text-[11px] text-[#c7bfb0]">
              <div className="flex items-center gap-1.5 min-w-0">
                <TimeIcon className="w-3.5 h-3.5 text-[#e0a63b] shrink-0" />
                <span className="truncate">{hud.timeOfDayLabel}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {hud.rainIntensity > 0.18 && (
                  <span className="flex items-center gap-0.5 text-[#9bc4df] font-mono-num">
                    <CloudRain className="w-3 h-3" />
                    {Math.round(hud.rainIntensity * 100)}%
                  </span>
                )}
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    onCycleTime();
                    e.currentTarget.blur();
                  }}
                  title="Avanzar ciclo día/noche"
                  className="pointer-events-auto text-[10px] text-[#dcd5c6] hover:text-[#e0a63b] cursor-pointer underline"
                >
                  Hora
                </button>
              </div>
            </div>
          </div>

          {/* Compact Ally Mateo + Radio Mission Widget */}
          <div className="hud-panel rounded px-3 py-2 flex flex-col gap-1.5 text-[10.5px]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[#a5ebe3] min-w-0">
                <UserCheck className="w-3.5 h-3.5 shrink-0" />
                <span className="font-semibold truncate">{hud.mate?.name ?? hud.ally.name}</span>
                <span className="text-[9.5px] text-[#b8c6c4]">
                  ({hud.mate ? (!hud.mate.inside ? 'En el menú' : hud.mate.away ? 'Ausente' : hud.mate.down > 0 ? 'En el piso' : `a ${hud.mate.dist} m`) : hud.ally.doing})
                </span>
              </div>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  onToggleAlly();
                  e.currentTarget.blur();
                }}
                className="pointer-events-auto text-[9.5px] text-[#8fe2d9] hover:text-[#c7f5f0] underline cursor-pointer shrink-0"
              >
                {k('[K]')} {hud.mate ? 'Señalar' : hud.ally.mode === 'follow' ? 'Volver' : 'Llamar'}
              </button>
            </div>
            <div className="h-1 w-full bg-black/55 rounded-sm overflow-hidden">
              <div className="h-full bg-[#58b8ad]" style={{ width: `${allyPct}%` }} />
            </div>
            {hud.ally.callout && (
              <div className="text-[10px] italic text-[#cfeae6] truncate">
                {hud.mate && 'Mateo: '}«{hud.ally.callout}»
              </div>
            )}

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                onOpenSkills();
                e.currentTarget.blur();
              }}
              className="pointer-events-auto mt-0.5 pt-1.5 border-t border-white/10 text-left hover:text-[#f5d27b] cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2 text-[#e0a63b]">
                <span className="flex items-center gap-1 font-semibold truncate">
                  <Radio className="w-3 h-3 shrink-0" />
                  <span className="truncate">{hud.radioMission.title}</span>
                </span>
                <span className="font-mono-num shrink-0 text-[10px]">
                  {hud.radioMission.progress}/{hud.radioMission.goal}
                </span>
              </div>
              <div className="mt-1 h-1 w-full bg-black/55 rounded-sm overflow-hidden">
                <div className="h-full bg-[#d99f38]" style={{ width: `${missionPct}%` }} />
              </div>
            </button>
          </div>
          </>}
        </div>

        {/* Center Boss Bar + Transient Status Banner */}
        <div className={`flex-1 flex flex-col items-center gap-1.5 pt-1 min-w-0 ${touchEnabled ? 'portrait:fixed portrait:inset-x-3 portrait:top-40' : ''}`}>
          {hud.guide && !hud.grabState && (
            <div role="status" className="w-full max-w-md px-4 py-2.5 short:py-1.5 rounded bg-[#141614]/92 border-l-4 border-[#ffd36b] text-[#f4efe3]">
              <div className="flex items-baseline justify-between gap-3">
                <div className="text-sm font-bold text-[#ffd36b]">{hud.guide.title}</div>
                <span className="font-mono-num text-[11px] text-[#c7bfb0]">{hud.guide.n}/{hud.guide.of}</span>
              </div>
              <div className="flex items-end justify-between gap-3">
                <p className="text-[13px] short:text-xs leading-snug">{hud.pad ? k(hud.guide.how.mando) : hud.guide.how[touchEnabled ? 'tactil' : 'teclado']}</p>
                {!touchEnabled && !hud.pad && <button type="button" tabIndex={-1} onClick={(e) => { onSkipGuide(); e.currentTarget.blur(); }} className="pointer-events-auto shrink-0 text-[11px] text-[#c7bfb0] underline cursor-pointer whitespace-nowrap">Saltar [Enter]</button>}
              </div>
            </div>
          )}
          {hud.goal && (
            <div className="px-3 py-1 rounded-full bg-[#141614]/85 border border-[#d99f38]/55 text-[11px] font-medium text-[#f2e6cb] flex items-center gap-2 max-w-full">
              <svg viewBox="-8 -8 16 16" className="w-4 h-4 shrink-0" style={{ transform: `rotate(${hud.goal.angle}deg)` }} aria-hidden="true">
                <path d="M0 -7 L5.5 6 L0 3 L-5.5 6 Z" fill="#ffd36b" />
              </svg>
              <span className="truncate">{hud.goal.label}</span>
              <span className="font-mono-num text-[#ffd36b] shrink-0">{hud.goal.dist} m</span>
            </div>
          )}
          {hud.side && (
            <div className="px-2.5 py-0.5 rounded-full bg-[#141614]/75 text-[11px] text-[#cfe3c8] flex items-center gap-1.5 max-w-full">
              <svg viewBox="-8 -8 16 16" className="w-3 h-3 shrink-0" style={{ transform: `rotate(${hud.side.angle}deg)` }} aria-hidden="true">
                <path d="M0 -7 L5.5 6 L0 3 L-5.5 6 Z" fill="#9fe08a" />
              </svg>
              <span className="truncate">{hud.side.label}</span>
              <span className="font-mono-num shrink-0">{hud.side.dist} m</span>
            </div>
          )}
          {hud.talk && (
            <div role="status" className="w-full max-w-lg px-4 py-2.5 rounded bg-[#141614]/92 border-l-4 border-[#9fe08a] text-[#f4efe3]">
              <div className="text-xs font-bold text-[#9fe08a]">{hud.talk.name}</div>
              <p className="text-[13px] leading-snug">{hud.talk.text}</p>
            </div>
          )}
          {hud.bossBar && (
            <div className="w-full max-w-md px-3.5 py-2 rounded bg-[#1b1414]/92 border border-[#e3563c]/70">
              <div className="flex items-center justify-between text-xs font-bold text-[#ffdfcf]">
                <span className="flex items-center gap-1.5">
                  <Skull className="w-3.5 h-3.5 text-[#ff6f3c]" />
                  {hud.bossBar.name}
                </span>
                <span className="font-mono-num">{Math.round(hud.bossBar.hpPct)}%</span>
              </div>
              <div className="mt-1 h-2 w-full bg-black/65 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-[#e3563c] transition-all duration-100"
                  style={{ width: `${Math.max(0, Math.min(100, hud.bossBar.hpPct))}%` }}
                />
              </div>
              <div className="mt-1 h-1 w-full bg-black/65 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-[#f0c05e]"
                  style={{ width: `${Math.max(0, Math.min(100, hud.bossBar.posturePct))}%` }}
                />
              </div>
            </div>
          )}
          {hud.bleeding > 0 && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                onUseBandage();
                e.currentTarget.blur();
              }}
              className="pointer-events-auto px-3 py-1 rounded bg-[#4a1816]/94 border border-[#e84838]/75 text-[11px] font-semibold text-[#ffd4ce] flex items-center gap-1.5 cursor-pointer hover:bg-[#5e1f1c]"
            >
              <Droplets className="w-3.5 h-3.5 text-[#ff6b57]" />
              <span>Sangrando ({Math.ceil(hud.bleeding)}s) · {k('Vendaje [H]')}</span>
            </button>
          )}
          {hud.onZipline && (
            <div className="px-3 py-1 rounded bg-[#1b2421]/92 border border-[#e0a63b]/65 text-[11px] font-semibold text-[#f5d27b]">
              Colgado de la tirolesa
            </div>
          )}
          {hud.isReloading && (
            <div className="px-2.5 py-0.5 rounded bg-[#1e211d]/90 border border-[#c7bfb0]/45 text-[11px] font-medium text-[#f2ece0]">
              Recargando...
            </div>
          )}
          {hud.inFloodedPark && (
            <div className="px-3 py-1 rounded bg-[#162629]/90 border border-[#6cb8c2]/55 text-[11px] font-medium text-[#d4f0f4]">
              Parque Santander Inundado · Botín militar
            </div>
          )}
          {hud.dynamicEvent && (
            <div
              className={`px-3 py-1 rounded text-[11px] font-semibold flex items-center gap-1.5 ${
                hud.dynamicEvent.kind !== 'ambush' && hud.dynamicEvent.kind !== 'alcantarilla'
                  ? 'bg-[#362214]/92 border border-[#f09b43]/70 text-[#ffe0b8]'
                  : 'bg-[#361818]/92 border border-[#e3563c]/70 text-[#ffd4cc]'
              }`}
            >
              <TriangleAlert className="w-3.5 h-3.5 shrink-0" />
              <span>
                {hud.dynamicEvent.label}{hud.dynamicEvent.timer > 0 && ` · ${Math.ceil(hud.dynamicEvent.timer)}s`}
              </span>
            </div>
          )}
          {hud.inSmokeCloud && (
            <div className="px-3 py-1 rounded bg-[#232a2d]/92 border border-[#a9bcc2]/60 text-[11px] font-medium text-[#e1ecee]">
              Oculto en humo denso
            </div>
          )}
          {hud.listenMode && (
            <div className="px-3 py-1 rounded bg-[#162929]/90 border border-[#77c2bd]/60 text-[11px] font-medium text-[#d5f4f1] flex items-center gap-1.5">
              <Ear className="w-3.5 h-3.5" />
              <span>{k('Modo escucha activo · [L]')}</span>
            </div>
          )}
          {hud.inElectricHazard && (
            <div className="px-3 py-1 rounded bg-[#12263d]/92 border border-[#62b6ff]/70 text-xs font-medium text-[#d6ecff] flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-[#75c4ff]" />
              <span>Peligro eléctrico · {k('Salta o desliza [C]')}</span>
            </div>
          )}
          {hud.inTunnel && (
            <div className="px-3 py-1 rounded bg-[#231919]/92 border border-[#d6604d]/55 text-[11px] font-medium text-[#f2cec6] flex items-center gap-1.5">
              <TriangleAlert className="w-3.5 h-3.5 text-[#eb6b4b]" />
              <span>Estación Subterránea · {k('Usa linterna [Z]')}</span>
            </div>
          )}
          {hud.onMonserrate && (
            <div className="px-3 py-1 rounded bg-[#1e2620]/90 border border-[#9ac49b]/55 text-[11px] font-medium text-[#dcf2dc] flex items-center gap-1.5">
              <Mountain className="w-3.5 h-3.5 text-[#9fd4a1]" />
              <span>Cumbre de Monserrate · Vista panorámica</span>
            </div>
          )}
          {activeParkourLabel && (
            <div className="px-2.5 py-0.5 rounded bg-[#1a1f1c]/90 border border-[#e0a63b]/55 text-[11px] font-semibold text-[#f5d27b] tracking-wide">
              {activeParkourLabel}
            </div>
          )}
          {hud.inToxicZone && (
            <div className="px-3 py-1 rounded bg-[#384619]/90 border border-[#9cb842]/60 text-xs font-medium text-[#e4f0b2]">
              Zona de esporas tóxicas · Agáchate o sal del humo
            </div>
          )}
          {hud.statusBanner && (
            <div className="px-3.5 py-1.5 rounded hud-panel text-xs font-medium text-[#f2ece0] hud-text-shadow">
              {hud.pad ? k(hud.statusBanner) : touchEnabled ? hud.statusBanner.replace(/( · [^·[]*| con )?\[[^\]]*\]( \w+)?/g, '') : hud.statusBanner}
            </div>
          )}
        </div>

        {/* Top-Right: Radar Minimap + Utility Controls */}
        {touchEnabled ? <div className="w-40 shrink-0" /> : <div className="flex items-start gap-2">
          <div className="hud-panel rounded p-1.5 hidden sm:block">
            <svg width="92" height="92" viewBox="-46 -46 92 92" aria-label="Mapa de radar de Bogotá">
              <circle cx="0" cy="0" r="44" fill="#181c18" stroke="rgba(226,214,188,0.22)" strokeWidth="1" />
              <line x1="-44" y1="0" x2="44" y2="0" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
              <line x1="0" y1="-44" x2="0" y2="44" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
              <clipPath id="radar"><circle r="43.5" /></clipPath>
              <g clipPath="url(#radar)"><g transform={`translate(${-hud.playerX} ${-hud.playerZ})`}>
              {hud.hasShelter && <rect x="-11" y="13" width="22" height="19" fill="rgba(217,159,56,0.2)" stroke="#d99f38" strokeWidth="1" />}
              {hud.benchesMinimap.map((b, i) => (
                <path key={i} d={`M${b.x - 3.4} ${b.z - 2} h6.8 M${b.x - 2.4} ${b.z - 2} v4.4 M${b.x + 2.4} ${b.z - 2} v4.4`} stroke="#9ec5f5" strokeWidth="1.6" fill="none" />
              ))}
              {hud.lootMinimap.map((l, i) => (
                <circle key={i} cx={l.x} cy={l.z} r={l.rare ? 2.8 : 2} fill={l.rare ? '#ffe28a' : '#e5b84b'} opacity={l.rare ? 1 : 0.75} />
              ))}
              {hud.mate?.inside && <circle cx={hud.mate.mapX} cy={hud.mate.mapZ} r="3.4" fill="#67cfc5" stroke="#111" strokeWidth="0.8" />}
              {hud.enemiesMinimap.map((e, i) => (
                <circle
                  key={i}
                  cx={e.x}
                  cy={e.z}
                  r={e.type === 'bruto' ? 3.4 : 2.3}
                  fill={e.alert >= 0.99 ? '#e84838' : hud.listenMode ? '#74d1cb' : '#c98838'}
                />
              ))}
              </g></g>
              {hud.storyMinimap.map((p, i) => <circle key={i} cx={p.x - hud.playerX} cy={p.z - hud.playerZ} r="2.6" fill="none" stroke="#ffd36b" strokeWidth="1.4" clipPath="url(#radar)" />)}
              {/* Los pasos y la meta se quedan en el borde cuando están lejos. */}
              {[...hud.passagesMinimap.map((p) => ({ ...p, c: '#6fe0b0' })), ...(hud.side ? [{ ...hud.side, c: '#9fe08a' }] : []), ...(hud.goal ? [{ ...hud.goal, c: '#ffd36b' }] : [])].map((p, i) => {
                const dx = p.x - hud.playerX;
                const dz = p.z - hud.playerZ;
                const k = Math.min(1, 40 / Math.max(1, Math.hypot(dx, dz)));
                return <rect key={i} x="-3" y="-3" width="6" height="6" fill={p.c} stroke="#111" strokeWidth="0.8" transform={`translate(${dx * k} ${dz * k}) rotate(45)`} />;
              })}
              <path d="M0 -5 L3.6 4 L0 2 L-3.6 4 Z" fill="#f5f1e6" stroke="#111" strokeWidth="0.8" transform={`rotate(${180 - (hud.playerYaw * 180) / Math.PI})`} />
            </svg>
          </div>

          <div className="flex flex-col gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                onOpenSkills();
                e.currentTarget.blur();
              }}
              aria-label="Habilidades y radio [O]"
              title="Habilidades y radio [O]"
              className="relative h-8 w-8 rounded hud-panel flex items-center justify-center text-[#f0c05e] hover:bg-[#2a2e29] cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {hud.skillPoints > 0 && (
                <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-[#d99f38] text-[#141512] font-mono-num text-[9px] font-extrabold flex items-center justify-center leading-none">
                  {hud.skillPoints}
                </span>
              )}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                onOpenJournal();
                e.currentTarget.blur();
              }}
              aria-label="Diario de Bogotá [J]"
              title="Diario y grabaciones [J]"
              className="relative h-8 w-8 rounded hud-panel flex items-center justify-center text-[#e6d7b0] hover:bg-[#2a2e29] hover:text-[#f5c864] cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              {hud.foundNotes.length > 0 && (
                <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-[#6fb06d] text-[#111611] font-mono-num text-[9px] font-extrabold flex items-center justify-center leading-none">
                  {hud.foundNotes.length}
                </span>
              )}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                onToggleFlashlight();
                e.currentTarget.blur();
              }}
              aria-label="Linterna táctica [Z]"
              title="Linterna táctica [Z]"
              className={`h-8 w-8 rounded flex items-center justify-center cursor-pointer transition-colors ${
                hud.flashlightOn
                  ? 'bg-[#d99f38] text-[#141512]'
                  : 'hud-panel text-[#e6dfd1] hover:text-[#e0a63b]'
              }`}
            >
              <Flashlight className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                onToggleListen();
                e.currentTarget.blur();
              }}
              aria-label="Modo escucha [L]"
              title="Modo escucha [L]"
              className={`h-8 w-8 rounded flex items-center justify-center cursor-pointer transition-colors ${
                hud.listenMode
                  ? 'bg-[#4f9f9a] text-[#101818]'
                  : 'hud-panel text-[#e6dfd1] hover:text-[#8fd9d3]'
              }`}
            >
              <Ear className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                onToggleBuild();
                e.currentTarget.blur();
              }}
              aria-label="Modo construcción [B]"
              title="Construcción libre de defensas [B]"
              className={`h-8 w-8 rounded flex items-center justify-center cursor-pointer transition-colors ${
                hud.buildMode
                  ? 'bg-[#6fb06d] text-[#111611]'
                  : 'hud-panel text-[#e6dfd1] hover:text-[#98db96]'
              }`}
            >
              <Box className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                onOpenCrafting();
                e.currentTarget.blur();
              }}
              aria-label="Abrir banco de armas [Tab]"
              title="Banco de armas y defensas [Tab]"
              className="h-8 w-8 rounded hud-panel flex items-center justify-center text-[#e6dfd1] hover:text-[#e0a63b] cursor-pointer"
            >
              <Hammer className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                onToggleTouch();
                e.currentTarget.blur();
              }}
              aria-label="Controles táctiles en pantalla"
              title="Mostrar/ocultar controles táctiles"
              className={`h-8 w-8 rounded flex items-center justify-center cursor-pointer transition-colors ${
                touchEnabled
                  ? 'bg-[#5d8ec7] text-[#10161e]'
                  : 'hud-panel text-[#e6dfd1] hover:text-[#9ec5f5]'
              }`}
            >
              <Gamepad2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                onToggleMute();
                e.currentTarget.blur();
              }}
              aria-label={hud.muted ? 'Activar sonido' : 'Silenciar'}
              className="h-8 w-8 rounded hud-panel flex items-center justify-center text-[#e6dfd1] hover:text-[#e0a63b] cursor-pointer"
            >
              {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                onPause();
                e.currentTarget.blur();
              }}
              aria-label="Pausar juego [Esc]"
              className="h-8 w-8 rounded hud-panel flex items-center justify-center text-[#e6dfd1] hover:text-[#e0a63b] cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
            <FullscreenButton className="h-8 w-8 rounded hud-panel flex items-center justify-center text-[#e6dfd1] hover:text-[#e0a63b] cursor-pointer" />
          </div>
        </div>}
      </div>

      {/* Contextual World Action Prompt */}
      {!touchEnabled && <div className="flex flex-col items-center gap-2">
        {hud.contextPrompt && (
          <div className="px-4 py-1.5 rounded bg-[#141614]/92 border border-[#e0a63b]/60 text-sm font-semibold text-[#f5ecd9] hud-text-shadow">
            {k(hud.contextPrompt)}
          </div>
        )}

        {/* BOTTOM PERIMETER: Vitality + Weapons + Quick Items */}
        <div className="w-full flex flex-wrap xl:flex-nowrap items-end justify-between gap-2">
          {/* Bottom-Left: HP, Trailing Ghost, Stamina, Posture, Stealth */}
          <div className="hud-panel rounded px-3 py-2 min-w-[224px] shrink-0">
            <div className="flex items-center justify-between text-xs mb-1">
              <div className="flex items-center gap-1.5">
                {hud.isCrouching ? (
                  <EyeOff
                    className={`w-3.5 h-3.5 ${
                      hud.stealthLevel === 2
                        ? 'text-[#e84838]'
                        : hud.inCover
                          ? 'text-[#87d6b3]'
                          : 'text-[#87c783]'
                    }`}
                  />
                ) : (
                  <Eye
                    className={`w-3.5 h-3.5 ${
                      hud.stealthLevel === 2
                        ? 'text-[#e84838]'
                        : hud.inCover
                          ? 'text-[#87d6b3]'
                          : 'text-[#c7bfb0]'
                    }`}
                  />
                )}
                <span className="text-[#dcd5c6]">{statusTag}</span>
              </div>
              <span className="font-mono-num font-bold text-[#f4efe3]">
                {hud.hp}/{hud.maxHp}
              </span>
            </div>
            {/* Health bar with delayed damage ghost */}
            <div className="relative h-2.5 w-full bg-black/60 rounded-sm overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-[#e89d65]/70"
                style={{ width: `${ghostPct}%` }}
              />
              <div
                className={`absolute inset-y-0 left-0 transition-all duration-100 ${
                  hpPct < 30 ? 'bg-[#d63e30]' : 'bg-[#d89c3b]'
                }`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
            {/* Stamina + Posture dual bars */}
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              <div>
                <div className="flex justify-between text-[9px] text-[#9eb89c] mb-0.5">
                  <span>Energía</span>
                  <span className="font-mono-num">{Math.round(hud.stamina)}</span>
                </div>
                <div className="h-1.5 w-full bg-black/50 rounded-sm overflow-hidden">
                  <div className="h-full bg-[#7ca37a]" style={{ width: `${stamPct}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[9px] text-[#d9bd7a] mb-0.5">
                  <span>Postura</span>
                  <span className="font-mono-num">{Math.round(hud.posture)}</span>
                </div>
                <div className="h-1.5 w-full bg-black/50 rounded-sm overflow-hidden">
                  <div
                    className={`h-full ${posturePct < 30 ? 'bg-[#eb6b4b]' : 'bg-[#c9a145]'}`}
                    style={{ width: `${posturePct}%` }}
                  />
                </div>
              </div>
            </div>
            {activeIsMelee && (
              <div className="mt-1.5 pt-1.5 border-t border-white/10">
                <div className="flex items-center justify-between text-[10px] mb-0.5">
                  <span className="text-[#c7bfb0]">
                    Filo {WEAPON_META[hud.weapon].name}
                  </span>
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-mono-num font-semibold ${
                        durPct < 25 ? 'text-[#eb6b4b]' : durPct < 60 ? 'text-[#e5b84b]' : 'text-[#9fd4a1]'
                      }`}
                    >
                      {Math.round(durPct)}%
                    </span>
                    {durPct < 85 && (
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          onRepairMelee();
                          e.currentTarget.blur();
                        }}
                        className="pointer-events-auto text-[#9ec5f5] hover:text-[#cce3ff] underline cursor-pointer"
                      >
                        {k('[U] Reparar')}
                      </button>
                    )}
                  </div>
                </div>
                <div className="h-1 w-full bg-black/55 rounded-sm overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 ${
                      durPct < 25 ? 'bg-[#d63e30]' : durPct < 60 ? 'bg-[#d99f38]' : 'bg-[#6fb06d]'
                    }`}
                    style={{ width: `${durPct}%` }}
                  />
                </div>
              </div>
            )}
            <div className="mt-1.5 flex items-center gap-2.5 text-[11px] font-mono-num text-[#bfb8a8]">
              <span>Bajas: {hud.kills}</span>
              <span aria-hidden="true">·</span>
              <span>Puntos: {hud.score}</span>
              {hud.parryActive && <span className="text-[#f5c864] font-semibold">Parada!</span>}
            </div>
          </div>

          {/* Bottom-Center: Free-Placement Build Bar OR 3-Weapon Selection Strip */}
          {hud.buildMode ? (
            <div className="hud-panel rounded px-2.5 py-2 flex items-center gap-1.5 pointer-events-auto border border-[#72b570]/50">
              {(
                [
                  { id: 'barricade' as BuildPieceId, keyLabel: '1', name: 'Barricada', count: hud.inventory.barricadeKits, Icon: Shield },
                  { id: 'trap' as BuildPieceId, keyLabel: '2', name: 'Trampa', count: hud.inventory.traps, Icon: TriangleAlert },
                  { id: 'turret' as BuildPieceId, keyLabel: '3', name: 'Torreta', count: hud.inventory.turretKits, Icon: Crosshair },
                ]
              ).map(({ id, keyLabel, name, count, Icon }) => {
                const active = hud.buildPiece === id;
                return (
                  <button
                    key={id}
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      onSelectBuildPiece(id);
                      e.currentTarget.blur();
                    }}
                    className={`px-2.5 py-1.5 rounded text-left transition-colors cursor-pointer whitespace-nowrap min-w-[96px] ${
                      active
                        ? 'bg-[#6fb06d] text-[#111611]'
                        : 'bg-[#222622] text-[#e6dfd1] hover:bg-[#2c332c]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono-num opacity-85">
                      <span>[{keyLabel}]</span>
                      <span>×{count}</span>
                    </div>
                    <div className="text-[11px] font-semibold mt-0.5 flex items-center gap-1">
                      <Icon className="w-3 h-3" />
                      <span>{name}</span>
                    </div>
                  </button>
                );
              })}
              <div className="h-7 w-px bg-white/10 mx-0.5" />
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  onConfirmBuild();
                  e.currentTarget.blur();
                }}
                className={`px-3 py-1.5 rounded text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  hud.buildValid
                    ? 'bg-[#d99f38] hover:bg-[#e8b14e] text-[#141512]'
                    : 'bg-[#3d2624] text-[#e6a49d] border border-[#b54d41]/60'
                }`}
              >
                Colocar [Clic/E]
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  onToggleBuild();
                  e.currentTarget.blur();
                }}
                className="px-2.5 py-1.5 rounded bg-[#272b26] hover:bg-[#353a33] text-[11px] text-[#dcd5c6] whitespace-nowrap cursor-pointer"
              >
                {k('Salir [B]')}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1 pointer-events-auto">
              {WEAPON_SLOTS.map((slot, i) => {
                const wid = hud.loadout[slot.id];
                const meta = WEAPON_META[wid];
                const active = hud.weapon === wid;
                return (
                  <button
                    key={wid}
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      onSelectWeapon(wid);
                      e.currentTarget.blur();
                    }}
                    title={`${meta.name} · ${meta.role}`}
                    className={`px-2 py-1.5 rounded text-left transition-colors cursor-pointer min-w-[104px] whitespace-nowrap ${
                      active
                        ? 'bg-[#d99f38] text-[#141512]'
                        : 'hud-panel text-[#e6dfd1] hover:bg-[#2a2e29]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5 text-[9.5px] font-mono-num opacity-85">
                      <span>[{i + 1}]</span>
                      <span>{weaponAmmoLabel(wid)}</span>
                    </div>
                    <div className="text-[10.5px] font-semibold mt-0.5">{meta.name}</div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Bottom-Right: Quick Supplies + Crafting shortcut */}
          <div className="hud-panel rounded px-2 py-1.5 flex items-center gap-1.5 text-[10px] pointer-events-auto shrink-0">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                onUseBandage();
                e.currentTarget.blur();
              }}
              className={`text-left cursor-pointer whitespace-nowrap ${
                hud.bleeding > 0 ? 'text-[#ff9c8a] hover:text-[#ffd0c7]' : 'hover:text-[#f5c864]'
              }`}
              title="Usar vendaje [H]"
            >
              <div className={hud.bleeding > 0 ? 'text-[#ff9c8a]' : 'text-[#bfb8a8]'}>{k('[H] Ven.')}</div>
              <div className="font-mono-num text-xs font-bold text-[#f4efe3]">{hud.inventory.bandages}</div>
            </button>
            <div className="h-6 w-px bg-white/10" />
            <div className="whitespace-nowrap">
              <div className="text-[#bfb8a8]">{k('[G] Mol.')}</div>
              <div className="font-mono-num text-xs font-bold text-[#f4efe3]">{hud.inventory.molotovs}</div>
            </div>
            <div className="whitespace-nowrap">
              <div className="text-[#bfb8a8]">{k('[T] Lad.')}</div>
              <div className="font-mono-num text-xs font-bold text-[#f4efe3]">{hud.inventory.bricks}</div>
            </div>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                onThrowBottle();
                e.currentTarget.blur();
              }}
              className="text-left hover:text-[#f5c864] cursor-pointer whitespace-nowrap"
              title="Lanzar botella señuelo [Y]"
            >
              <div className="text-[#bfb8a8]">{k('[Y] Bot.')}</div>
              <div className="font-mono-num text-xs font-bold text-[#f4efe3]">{hud.inventory.bottles}</div>
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                onThrowSmoke();
                e.currentTarget.blur();
              }}
              className="text-left hover:text-[#cfe4eb] cursor-pointer whitespace-nowrap"
              title="Lanzar granada de humo [X]"
            >
              <div className="text-[#bfb8a8]">{k('[X] Hum.')}</div>
              <div className="font-mono-num text-xs font-bold text-[#f4efe3]">{hud.inventory.smokeGrenades}</div>
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                onThrowSpore();
                e.currentTarget.blur();
              }}
              className="text-left hover:text-[#b7e882] cursor-pointer whitespace-nowrap"
              title="Lanzar bomba de esporas [I]"
            >
              <div className="text-[#a9cc80] flex items-center gap-0.5">
                <FlaskConical className="w-2.5 h-2.5 shrink-0" />
                <span>{k('[I] Esp.')}</span>
              </div>
              <div className="font-mono-num text-xs font-bold text-[#e1f5c6]">{hud.inventory.sporeBombs}</div>
            </button>
            <div className="whitespace-nowrap">
              <div className="text-[#bfb8a8]">{k('[V] Tra.')}</div>
              <div className="font-mono-num text-xs font-bold text-[#f4efe3]">{hud.inventory.traps}</div>
            </div>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                onOpenCrafting();
                e.currentTarget.blur();
              }}
              className="ml-0.5 px-1.5 py-1.5 rounded bg-[#272b26] hover:bg-[#353a33] text-[#e0a63b] flex items-center gap-1 cursor-pointer whitespace-nowrap"
              title="Banco de armas [Tab]"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>[Tab]</span>
            </button>
          </div>
        </div>
      </div>}
    </div>
  );
};
