import React, { useRef, useState } from 'react';
import {
  ArrowUp, Axe, BookOpen, Box, ChevronsDown, Cloud, Crosshair, Ear, Flame, Flashlight, FlaskConical, Hammer, Hand, HeartPulse,
  LogOut, MapPin, Pause, Plus, Radio, RefreshCw, Shield, Sparkles, Square, Swords, Target, TriangleAlert, UserCheck, Volume2, VolumeX, Wine, Wind, X,
} from 'lucide-react';
import { isMeleeWeapon, WEAPON_META, WEAPON_SLOTS } from '../game/rules';
import type { BuildPieceId, HudSnapshot, WeaponId } from '../game/types';
import { touchPrompt, type MobileActionType } from '../game/touch';
import { padText } from '../game/pad';
import { FullscreenButton } from './FullscreenButton';

interface MobileTouchControlsProps {
  hud: HudSnapshot;
  onMove: (x: number, y: number, sprint: boolean) => void;
  onLook: (dx: number, dy: number) => void;
  onAction: (action: MobileActionType) => void;
  /** Apuntar, o cubrirse con un arma de golpe. */
  onAim: (on: boolean) => void;
  onSelectWeapon: (w: WeaponId) => void;
  onBandage: () => void;
  onPause: () => void;
  onOpen: (screen: 'crafting' | 'skills' | 'journal') => void;
  onFlashlight: () => void;
  onListen: () => void;
  onAlly: () => void;
  onMute: () => void;
  onHorde: () => void;
  onBuild: () => void;
  onBuildPiece: (p: BuildPieceId) => void;
  onHide: () => void;
  onSkipGuide: () => void;
}

const STICK = 56;
const ROUND = 'pointer-events-auto touch-none rounded-full flex items-center justify-center active:scale-95 border';
const DARK = 'bg-[#121512]/70 border-white/25 text-[#f2ece0]';
const SLOT_ICON = { golpe: Axe, corta: Target, larga: Crosshair } as const;

export const MobileTouchControls: React.FC<MobileTouchControlsProps> = (p) => {
  const { hud, onAction } = p;
  const [stick, setStick] = useState<{ x: number; y: number; kx: number; ky: number } | null>(null);
  const stickId = useRef<number | null>(null);
  const look = useRef<{ id: number; x: number; y: number } | null>(null);
  const [bag, setBag] = useState(false);

  const melee = isMeleeWeapon(hud.weapon);
  const running = hud.isSprinting;
  const prompt = touchPrompt(hud.contextPrompt);
  const hurt = hud.hp > 0 && hud.inventory.bandages > 0 && (hud.bleeding > 0 || hud.hp < hud.maxHp * 0.6);
  const ammo = (w: WeaponId): string | null => {
    const inv = hud.inventory;
    if (w === 'pistol') return `${inv.mag.pistol}/${inv.pistolAmmo}`;
    if (w === 'shotgun') return `${inv.mag.shotgun}/${inv.shotgunAmmo}`;
    if (w === 'bow') return `${inv.mag.bow}/${inv.arrows}`;
    if (w === 'ballesta') return `${inv.mag.ballesta}/${inv.crossbowBolts}`;
    return null;
  };

  /** Arrastrar mueve la cámara, también desde los botones de atacar y apuntar. */
  const lookDrag = {
    onPointerMove: (e: React.PointerEvent) => {
      const l = look.current;
      if (l?.id !== e.pointerId) return;
      p.onLook(e.clientX - l.x, e.clientY - l.y);
      look.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    },
    onLostPointerCapture: (e: React.PointerEvent) => { if (look.current?.id === e.pointerId) look.current = null; },
  };
  const grab = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    look.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };

  const moveStick = (x: number, y: number, cx: number, cy: number) => {
    const d = Math.hypot(x - cx, y - cy);
    const k = d > STICK ? STICK / d : 1;
    const kx = (x - cx) * k;
    const ky = (y - cy) * k;
    setStick({ x: cx, y: cy, kx, ky });
    // Pasarse del borde es correr.
    p.onMove(kx / STICK, -ky / STICK, d > STICK * 1.25);
  };
  const dropStick = (e: React.PointerEvent) => {
    if (stickId.current !== e.pointerId) return;
    stickId.current = null;
    setStick(null);
    p.onMove(0, 0, false);
  };

  const DuckIcon = hud.isCrouching ? ArrowUp : running ? Wind : ChevronsDown;
  const supplies: Array<[MobileActionType, string, number, typeof Flame]> = [
    ['molotov', 'Molotov', hud.inventory.molotovs, Flame],
    ['brick', 'Ladrillo', hud.inventory.bricks, Square],
    ['bottle', 'Botella', hud.inventory.bottles, Wine],
    ['smoke', 'Humo', hud.inventory.smokeGrenades, Cloud],
    ['spore', 'Esporas', hud.inventory.sporeBombs, FlaskConical],
    ['trap', 'Trampa', hud.inventory.traps, TriangleAlert],
  ];
  const tools: Array<[string, typeof Flame, () => void, boolean?]> = [
    ['Fabricar', Hammer, () => p.onOpen('crafting')],
    ['Habilidades', Sparkles, () => p.onOpen('skills')],
    ['Diario', BookOpen, () => p.onOpen('journal')],
    ['Construir', Box, p.onBuild],
    ['Linterna', Flashlight, p.onFlashlight, hud.flashlightOn],
    ['Escuchar', Ear, p.onListen, hud.listenMode],
    hud.mate ? ['Señalar', MapPin, p.onAlly] : [hud.ally.mode === 'follow' ? 'Mateo: volver' : 'Llamar a Mateo', UserCheck, p.onAlly],
    [hud.muted ? 'Activar sonido' : 'Silenciar', hud.muted ? VolumeX : Volume2, p.onMute],
    ...(hud.hasShelter && hud.phase === 'explore' ? [['Llamar horda', Radio, p.onHorde] as [string, typeof Flame, () => void]] : []),
    ['Ocultar botones', LogOut, p.onHide],
  ];

  return (
    <div className="touch-hud fixed inset-0 z-20 pointer-events-none select-none">
      {/* Con mando sobran la palanca y los botones del pulgar. */}
      {hud.pad && !hud.grabState && hud.contextPrompt && (
        <div className="absolute left-1/2 bottom-[4.75rem] -translate-x-1/2 px-3 py-1 rounded bg-[#141614]/85 text-xs font-semibold text-[#f5ecd9] whitespace-nowrap">{padText(hud.contextPrompt, hud.pad === 'sony')}</div>
      )}
      {/* Mitad derecha: mirar */}
      <div
        className={`absolute right-0 top-0 bottom-0 w-1/2 touch-none ${hud.grabState ? '' : 'pointer-events-auto'}`}
        onPointerDown={(e) => { if (!look.current) grab(e); }}
        {...lookDrag}
        aria-label="Área para mover la cámara"
      />
      {/* Mitad izquierda: la palanca nace donde se apoya el pulgar */}
      <div
        className={`absolute left-0 top-16 bottom-0 w-1/2 touch-none ${hud.grabState ? '' : 'pointer-events-auto'}`}
        onPointerDown={(e) => {
          if (stickId.current !== null) return;
          stickId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          setStick({ x: e.clientX, y: e.clientY, kx: 0, ky: 0 });
        }}
        onPointerMove={(e) => { if (stickId.current === e.pointerId && stick) moveStick(e.clientX, e.clientY, stick.x, stick.y); }}
        onLostPointerCapture={dropStick}
        aria-label="Área de movimiento"
      />
      {!hud.pad && <div
        className={`fixed w-28 h-28 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 flex items-center justify-center ${stick ? 'bg-[#121512]/55 border-[#e0a63b]/60' : 'bg-[#121512]/30 border-white/20'}`}
        style={stick ? { left: stick.x, top: stick.y } : { left: 'calc(5.75rem + env(safe-area-inset-left))', bottom: 'calc(-0.25rem + env(safe-area-inset-bottom))' }}
        aria-hidden="true"
      >
        <div className={`w-11 h-11 rounded-full ${running ? 'bg-[#f5d27b]' : stick ? 'bg-[#d99f38]/90' : 'bg-white/30'}`} style={{ transform: `translate(${stick?.kx ?? 0}px, ${stick?.ky ?? 0}px)` }} />
      </div>}

      {/* Arriba a la izquierda: vida, energía y lo urgente */}
      <div className="absolute left-3 top-3 w-40">
        <div className="relative h-2.5 bg-black/60 rounded-sm overflow-hidden" role="meter" aria-label="Vida" aria-valuenow={hud.hp} aria-valuemax={hud.maxHp}>
          <div className="absolute inset-y-0 left-0 bg-[#e89d65]/70" style={{ width: `${(hud.hpGhost / hud.maxHp) * 100}%` }} />
          <div className={`absolute inset-y-0 left-0 ${hud.hp < hud.maxHp * 0.3 ? 'bg-[#d63e30]' : 'bg-[#d89c3b]'}`} style={{ width: `${(hud.hp / hud.maxHp) * 100}%` }} />
        </div>
        <div className="mt-1 h-1 bg-black/50 rounded-sm overflow-hidden">
          <div className="h-full bg-[#7ca37a]" style={{ width: `${(hud.stamina / hud.maxStamina) * 100}%` }} />
        </div>
        <div className="mt-1 text-[11px] leading-tight text-[#f2ece0] hud-text-shadow">
          <div className="truncate">{hud.zoneName}</div>
          {hud.hasShelter && (
            <div className={hud.phase === 'explore' ? 'text-[#e0c48a]' : 'text-[#ff9a80] font-semibold'}>
              {hud.guide || hud.dynamicEvent?.waits ? 'La horda espera' : hud.phase === 'explore' ? `Horda en ${hud.phaseTimer}s` : `Horda: ${hud.enemiesRemaining}`} · Portón {Math.round((hud.shelter.integrity / hud.shelter.maxIntegrity) * 100)}%
            </div>
          )}
          {hud.objective && <div className={hud.phase === 'explore' ? '' : 'text-[#ffd36b] font-semibold'}>{hud.objective}</div>}
        </div>
        {hud.mate && (
          <div className="mt-1 text-[11px] leading-tight text-[#8fe2d9] hud-text-shadow">
            <div className="truncate">{hud.mate.name}{hud.mate.inside ? (hud.mate.away ? ' · ausente' : '') : ' · en el menú'}</div>
            <div className="mt-0.5 h-1.5 bg-black/60 rounded-sm overflow-hidden"><div className="h-full bg-[#58b8ad]" style={{ width: `${(hud.mate.hp / hud.mate.maxHp) * 100}%` }} /></div>
          </div>
        )}
        {hurt && (
          <button type="button" onClick={p.onBandage} className="mt-1.5 pointer-events-auto h-10 px-3 rounded-full bg-[#7a2620]/90 border border-[#ff9c8a]/60 text-[#fff1ec] text-xs font-semibold flex items-center gap-1.5 active:scale-95">
            <HeartPulse className="w-4 h-4" /> Vendaje ×{hud.inventory.bandages}
          </button>
        )}
      </div>

      {/* Arriba a la derecha: solo morral, pantalla y pausa */}
      <div className="absolute right-3 top-3 flex gap-2">
        {hud.mate && <button type="button" onClick={p.onAlly} aria-label="Señalar" className={`${ROUND} h-11 w-11 bg-[#1d3a37]/85 border-[#67cfc5]/60 text-[#c7f5f0]`}><MapPin className="w-5 h-5" /></button>}
        <button type="button" onClick={() => setBag(true)} aria-label="Morral y herramientas" className={`${ROUND} ${DARK} h-11 w-11`}><Plus className="w-5 h-5" /></button>
        <FullscreenButton className={`${ROUND} ${DARK} h-11 w-11`} />
        <button type="button" onClick={p.onPause} aria-label="Pausar" className={`${ROUND} ${DARK} h-11 w-11`}><Pause className="w-5 h-5" /></button>
      </div>

      {hud.guide && <button type="button" onClick={p.onSkipGuide} className={`pointer-events-auto absolute right-3 top-16 h-9 px-3 rounded-full border text-[11px] ${DARK}`}>Saltar guía</button>}

      {/* Usar: solo aparece cuando hay algo que usar */}
      {!hud.pad && !hud.grabState && !hud.buildMode && prompt && (
        <div className="absolute left-1/2 bottom-[4.75rem] portrait:bottom-[17rem] -translate-x-1/2 flex flex-col items-center gap-1.5 max-w-[42vw] portrait:max-w-[80vw]">
          {[prompt, ...(prompt.also ? [prompt.also] : [])].map((o) => o.action && o.action !== 'jump' ? (
            <button key={o.text} type="button" onClick={() => onAction(o.action!)} className="pointer-events-auto min-h-11 px-4 py-1.5 rounded-full bg-[#243025]/95 border border-[#77c278]/70 text-[#eaf7e9] text-xs font-semibold flex items-center gap-2 active:scale-95">
              <Hand className="w-4 h-4 shrink-0" /> {o.text}
            </button>
          ) : o.text && !o.action && <div key={o.text} className="px-3 py-1 rounded bg-[#141614]/85 text-xs text-[#f5ecd9]">{o.text}</div>)}
        </div>
      )}

      {/* Armas: tocar cambia; tocar la que ya se lleva, recarga o repara */}
      <div className="absolute left-1/2 bottom-3 portrait:bottom-[12.5rem] -translate-x-1/2 flex gap-1.5">
        {hud.buildMode ? (
          ([['barricade', 'Barricada', hud.inventory.barricadeKits, Shield], ['trap', 'Trampa', hud.inventory.traps, TriangleAlert], ['turret', 'Torreta', hud.inventory.turretKits, Crosshair]] as const).map(([id, name, count, Icon]) => (
            <button key={id} type="button" onClick={() => p.onBuildPiece(id)} aria-label={name} className={`pointer-events-auto h-13 w-15 rounded-lg border flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${hud.buildPiece === id ? 'bg-[#6fb06d] border-[#c8f0c6] text-[#111611]' : DARK}`}>
              <Icon className="w-5 h-5" />×{count}
            </button>
          ))
        ) : WEAPON_SLOTS.map((slot) => {
          const w = hud.loadout[slot.id];
          const active = hud.weapon === w;
          const Icon = SLOT_ICON[slot.id];
          return (
            <button key={slot.id} type="button" onClick={() => (active ? onAction(melee ? 'repair' : 'reload') : p.onSelectWeapon(w))} aria-label={active ? `${melee ? 'Reparar' : 'Recargar'} ${WEAPON_META[w].name}` : WEAPON_META[w].name} className={`pointer-events-auto h-13 w-15 rounded-lg border flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold active:scale-95 ${active ? 'bg-[#d99f38] border-[#ffe082] text-[#141512]' : DARK}`}>
              {active && !melee && hud.isReloading ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Icon className="w-5 h-5" />}
              <span className="font-mono-num">{ammo(w) ?? (active ? `${Math.round(hud.activeMeleeDurability)}%` : 'Golpe')}</span>
            </button>
          );
        })}
      </div>

      {/* Pulgar derecho */}
      {!hud.pad && <div className="absolute right-4 bottom-4 w-[11.5rem] h-[10.5rem]">
        <button
          type="button"
          aria-label={hud.buildMode ? 'Colocar' : melee ? 'Golpear' : 'Disparar'}
          onPointerDown={(e) => { grab(e); onAction('attack'); }}
          {...lookDrag}
          className={`${ROUND} absolute right-0 bottom-0 h-20 w-20 bg-[#d99f38]/92 border-[#ffe082] text-[#141512]`}
        >
          {hud.buildMode ? <Hammer className="w-8 h-8" /> : melee ? <Swords className="w-8 h-8" /> : <Crosshair className="w-8 h-8" />}
        </button>
        {hud.buildMode ? (
          <button type="button" aria-label="Salir de construcción" onClick={p.onBuild} className={`${ROUND} ${DARK} absolute right-[5.75rem] bottom-1 h-14 w-14`}><X className="w-6 h-6" /></button>
        ) : (
          <>
            <button
              type="button"
              aria-label={melee ? 'Cubrirse' : 'Apuntar'}
              aria-pressed={melee ? hud.isGuarding : hud.isAiming}
              onPointerDown={(e) => { grab(e); p.onAim(melee || !hud.isAiming); }}
              onPointerMove={lookDrag.onPointerMove}
              onLostPointerCapture={(e) => { lookDrag.onLostPointerCapture(e); if (melee) p.onAim(false); }}
              className={`${ROUND} absolute right-1 bottom-[5.75rem] h-14 w-14 ${hud.isAiming || hud.isGuarding ? 'bg-[#f2ece0] border-white text-[#141512]' : DARK}`}
            >
              {melee ? <Shield className="w-6 h-6" /> : <Target className="w-6 h-6" />}
            </button>
            <button type="button" aria-label="Saltar o trepar" onPointerDown={() => onAction('jump')} className={`${ROUND} absolute right-[5rem] bottom-[4.5rem] h-14 w-14 ${prompt?.action === 'jump' ? 'bg-[#243025]/95 border-[#77c278] text-[#eaf7e9]' : DARK}`}>
              <ArrowUp className="w-6 h-6" />
            </button>
            <button type="button" aria-label={hud.isCrouching ? 'Levantarse' : running ? 'Esquivar' : 'Agacharse'} onPointerDown={() => onAction(!hud.isCrouching && running ? 'dodge' : 'crouch')} className={`${ROUND} absolute right-[6.25rem] bottom-0 h-14 w-14 ${hud.isCrouching ? 'bg-[#87d6b3] border-white text-[#111611]' : DARK}`}>
              <DuckIcon className="w-6 h-6" />
            </button>
          </>
        )}
      </div>}

      <div className="landscape:hidden absolute left-1/2 top-28 -translate-x-1/2 px-3 py-1.5 rounded bg-[#141614]/85 text-xs text-[#f5ecd9] whitespace-nowrap">Gira el celular: se juega mejor acostado</div>

      {bag && (
        <div className="fixed inset-0 bg-black/55 pointer-events-auto flex justify-end" onClick={() => setBag(false)}>
          <div className="h-full w-[min(26rem,92vw)] overflow-y-auto hud-panel-solid p-4 pr-[max(1rem,env(safe-area-inset-right))]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-[#f4efe3]">Morral</h2>
              <button type="button" onClick={() => setBag(false)} aria-label="Cerrar" className={`${ROUND} ${DARK} h-11 w-11`}><X className="w-5 h-5" /></button>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {supplies.map(([action, name, count, Icon]) => (
                <button key={action} type="button" disabled={count <= 0} onClick={() => { setBag(false); onAction(action); }} className="h-16 rounded-lg bg-[#272b26] border border-white/10 text-[#f2ece0] text-xs flex flex-col items-center justify-center gap-1 active:scale-95 disabled:opacity-40">
                  <Icon className="w-5 h-5 text-[#e0a63b]" />{name} ×{count}
                </button>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {tools.map(([name, Icon, run, on]) => (
                <button key={name} type="button" onClick={() => { setBag(false); run(); }} className={`h-11 px-3 rounded-lg border text-xs font-medium flex items-center gap-2 active:scale-95 ${on ? 'bg-[#d99f38] border-[#ffe082] text-[#141512]' : 'bg-[#1c201c] border-white/10 text-[#ece5d5]'}`}>
                  <Icon className="w-4 h-4 shrink-0" />{name}
                </button>
              ))}
            </div>
            <div className="mt-3 text-xs text-[#c7bfb0]">
              <div className="text-[#e0a63b] font-semibold">{hud.radioMission.title} · {hud.radioMission.progress}/{hud.radioMission.goal}</div>
              <div className="mt-1">Oleada {hud.wave}{hud.maxWaves ? `/${hud.maxWaves}` : ''} · {hud.timeOfDayLabel} · Bajas {hud.kills} · Puntos {hud.score}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
