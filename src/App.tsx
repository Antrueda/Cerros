import { useEffect, useRef, useState } from 'react';
import { CharacterCreator, WardrobePanel } from './components/CharacterCreator';
import { CraftingPanel } from './components/CraftingPanel';
import { JournalModal } from './components/JournalModal';
import { MobileTouchControls } from './components/MobileTouchControls';
import { CoopOverlay } from './components/CoopOverlay';
import { OnlinePanel } from './components/OnlinePanel';
import { PlayingHud } from './components/PlayingHud';
import { SkillsRadioModal } from './components/SkillsRadioModal';
import { EndingPanel } from './components/EndingPanel';
import { TransmitPanel } from './components/TransmitPanel';
import { StatusModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import { CerrosGameEngine } from './game/engine';
import {
  createInitialInventory,
  createInitialShelter,
  createRadioMission,
  DEFAULT_CHARACTER,
  normalizeCharacter,
  DEFAULT_LOADOUT,
} from './game/rules';
import { cleanCode } from './game/net/room';
import type { CharacterProfile, HudSnapshot } from './game/types';

const STORAGE_CHAR_KEY = 'cerros_ceniza_character_v1';

function loadSavedCharacter(): CharacterProfile {
  try {
    const raw = localStorage.getItem(STORAGE_CHAR_KEY);
    if (!raw) return { ...DEFAULT_CHARACTER };
    return normalizeCharacter(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_CHARACTER };
  }
}

const INITIAL_HUD: HudSnapshot = {
  screen: 'title',
  hp: 100,
  maxHp: 100,
  hpGhost: 100,
  stamina: 100,
  maxStamina: 100,
  posture: 100,
  maxPosture: 100,
  isGuarding: false,
  isCrouching: false,
  isSliding: false,
  inCover: false,
  listenMode: false,
  flashlightOn: true,
  isExecuting: false,
  buildMode: false,
  buildPiece: 'barricade',
  buildValid: false,
  inTunnel: false,
  inElectricHazard: false,
  onMonserrate: false,
  parkourAction: 'none',
  stealthLevel: 0,
  isAiming: false,
  isSprinting: false,
  isVaulting: false,
  inToxicZone: false,
  inSmokeCloud: false,
  rainIntensity: 0.18,
  lightningFlash: 0,
  timeOfDayLabel: 'Atardecer ceniza',
  timeOfDayPhase: 'atardecer',
  weapon: 'machete',
  loadout: DEFAULT_LOADOUT,
  atArmory: false,
  workbench: null,
  benchesMinimap: [],
  meleeComboStep: 0,
  meleeLevel: 1,
  activeMeleeDurability: 100,
  parryActive: false,
  skillPoints: 1,
  unlockedSkills: [],
  radioMission: createRadioMission(0),
  radioMissionsDone: 0,
  ally: {
    name: 'Mateo',
    hp: 100,
    maxHp: 100,
    mode: 'guard',
    doing: 'En el refugio',
    callout: null,
  },
  bossBar: null,
  difficulty: 'superviviente',
  ready: 0,
  hasSavedGame: false,
  bleeding: 0,
  grabState: null,
  isReloading: false,
  reticleGap: 8,
  aimBlocked: false,
  needsMouseLock: false,
  mouseSensitivity: 1,
  pad: null,
  vibration: null,
  quality: 'alta',
  qualityChoice: 'auto',
  onZipline: false,
  inFloodedPark: false,
  foundNotes: [],
  foundGarments: [],
  dynamicEvent: null,
  inventory: createInitialInventory(),
  shelter: createInitialShelter(),
  wave: 1,
  maxWaves: 0,
  mode: 'historia',
  ending: null,
  side: null,
  storyMinimap: [],
  phase: 'explore',
  phaseTimer: 32,
  enemiesRemaining: 0,
  kills: 0,
  score: 0,
  bestScore: 0,
  bestWave: 1,
  victory: false,
  zoneName: 'El Refugio · La Loma',
  hasShelter: true,
  goal: null,
  talk: null,
  done: [],
  passagesMinimap: [],
  objective: null,
  guide: null,
  canGuide: false,
  contextPrompt: null,
  statusBanner: null,
  damageFlash: 0,
  hitMarker: 0,
  hitMarkerCrit: false,
  playerX: 0,
  playerZ: 16.6,
  playerYaw: Math.PI,
  enemiesMinimap: [],
  lootMinimap: [],
  floatingCallouts: [],
  enemyBars: [],
  room: null,
  mate: null,
  down: 0,
  points: [],
  muted: false,
  cameraHint: 'Exploración',
};

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<CerrosGameEngine | null>(null);
  const [profile, setProfile] = useState<CharacterProfile>(loadSavedCharacter);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [showTouchControls, setShowTouchControls] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 900;
  });

  const [invited] = useState(() => cleanCode(new URLSearchParams(window.location.search).get('sala') ?? ''));
  const [online, setOnline] = useState(invited !== '');
  const guest = Boolean(hud.room && !hud.room.host && hud.room.status !== 'closed');

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const engine = new CerrosGameEngine(el, loadSavedCharacter(), setHud, autostart);
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleProfileChange = (next: CharacterProfile) => {
    setProfile(next);
    try {
      localStorage.setItem(STORAGE_CHAR_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    engineRef.current?.updateCharacterProfile(next);
  };

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#111312]">
      {/* Isolated WebGL canvas mount — React HUD overlays sit as siblings */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {hud.screen === 'title' && (
        <TitleScreen
          onStart={() => engineRef.current?.startGame()}
          onResist={() => engineRef.current?.startGame('centro', 'resistencia')}
          onContinue={() => engineRef.current?.continueSavedGame()}
          onOpenCreator={() => engineRef.current?.setScreen('creator')}
          onOnline={() => setOnline(true)}
          roomCode={hud.room?.host && hud.room.status !== 'closed' ? hud.room.code : ''}
          ready={hud.ready}
          hasSavedGame={hud.hasSavedGame}
          difficulty={hud.difficulty}
          onSelectDifficulty={(d) => engineRef.current?.setDifficulty(d)}
          bestScore={hud.bestScore}
          bestWave={hud.bestWave}
          muted={hud.muted}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {hud.screen === 'title' && online && (
        <OnlinePanel
          hud={hud}
          invited={invited}
          onCreate={() => engineRef.current?.openRoom(true)}
          onJoin={(code) => engineRef.current?.openRoom(false, code)}
          onLeave={() => engineRef.current?.closeRoom()}
          onStart={() => engineRef.current?.startGame()}
          onContinue={() => engineRef.current?.continueSavedGame()}
          onOpenCreator={() => engineRef.current?.setScreen('creator')}
          onClose={() => {
            if (guest) engineRef.current?.closeRoom();
            setOnline(false);
          }}
        />
      )}

      {hud.screen === 'creator' && (
        <CharacterCreator
          profile={profile}
          onChange={handleProfileChange}
          // El invitado espera a que empiece quien creó la sala.
          onConfirm={() => (guest ? engineRef.current?.setScreen('title') : engineRef.current?.retry())}
          onBack={() => engineRef.current?.setScreen('title')}
          onFocusFace={(close) => engineRef.current?.setCreatorCloseUp(close)}
        />
      )}

      {(hud.screen === 'playing' ||
        hud.screen === 'crafting' ||
        hud.screen === 'skills' ||
        hud.screen === 'journal' ||
        hud.screen === 'paused') && (
        <PlayingHud
          hud={hud}
          onSelectWeapon={(w) => engineRef.current?.selectWeapon(w)}
          onOpenCrafting={() => engineRef.current?.setScreen('crafting')}
          onOpenSkills={() => engineRef.current?.setScreen('skills')}
          onOpenJournal={() => engineRef.current?.setScreen('journal')}
          onPause={() => engineRef.current?.setScreen('paused')}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onUseBandage={() => engineRef.current?.useBandage()}
          onTriggerHorde={() => engineRef.current?.triggerHordeWave()}
          onToggleFlashlight={() => engineRef.current?.toggleFlashlight()}
          onToggleListen={() => engineRef.current?.toggleListenMode()}
          onCycleTime={() => engineRef.current?.cycleTimeOfDay()}
          onToggleBuild={() => engineRef.current?.toggleBuildMode()}
          onSelectBuildPiece={(p) => engineRef.current?.selectBuildPiece(p)}
          onConfirmBuild={() => engineRef.current?.confirmBuildPlacement()}
          onToggleAlly={() => engineRef.current?.toggleAllyMode()}
          onRepairMelee={() => engineRef.current?.repairActiveMelee()}
          onThrowBottle={() => engineRef.current?.triggerMobileAction('bottle')}
          onThrowSmoke={() => engineRef.current?.triggerMobileAction('smoke')}
          onThrowSpore={() => engineRef.current?.throwSporeBomb()}
          onSkipGuide={() => engineRef.current?.skipGuide()}
          onStruggleGrab={() => engineRef.current?.struggleGrabEscape()}
          touchEnabled={showTouchControls}
          onToggleTouch={() => setShowTouchControls((prev) => !prev)}
        />
      )}

      {hud.screen === 'playing' && hud.room && <CoopOverlay hud={hud} touch={showTouchControls} />}

      {hud.screen === 'playing' && showTouchControls && (
        <MobileTouchControls
          hud={hud}
          onMove={(x, y, sprint) => engineRef.current?.setVirtualMove(x, y, sprint)}
          onLook={(dx, dy) => engineRef.current?.addVirtualLook(dx, dy)}
          onAction={(action) => engineRef.current?.triggerMobileAction(action)}
          onAim={(on) => engineRef.current?.setVirtualAim(on)}
          onSelectWeapon={(w) => engineRef.current?.selectWeapon(w)}
          onBandage={() => engineRef.current?.useBandage()}
          onPause={() => engineRef.current?.setScreen('paused')}
          onOpen={(screen) => engineRef.current?.setScreen(screen)}
          onFlashlight={() => engineRef.current?.toggleFlashlight()}
          onListen={() => engineRef.current?.toggleListenMode()}
          onAlly={() => engineRef.current?.toggleAllyMode()}
          onMute={() => engineRef.current?.toggleMute()}
          onHorde={() => engineRef.current?.triggerHordeWave()}
          onBuild={() => engineRef.current?.toggleBuildMode()}
          onBuildPiece={(piece) => engineRef.current?.selectBuildPiece(piece)}
          onHide={() => setShowTouchControls(false)}
          onSkipGuide={() => engineRef.current?.skipGuide()}
        />
      )}

      {hud.screen === 'crafting' && (
        <CraftingPanel
          hud={hud}
          onEquip={(w) => engineRef.current?.equipWeapon(w)}
          onGuide={() => engineRef.current?.guideToBench()}
          onCraft={(id) => engineRef.current?.craft(id) ?? ''}
          onClose={() => engineRef.current?.setScreen('playing')}
        />
      )}

      {hud.screen === 'skills' && (
        <SkillsRadioModal
          hud={hud}
          onGuide={() => engineRef.current?.guideToBench()}
          onUnlockSkill={(id) => engineRef.current?.unlockSkill(id) ?? ''}
          onToggleAlly={() => engineRef.current?.toggleAllyMode()}
          onClose={() => engineRef.current?.setScreen('playing')}
        />
      )}

      {hud.screen === 'journal' && (
        <JournalModal
          foundNotes={hud.foundNotes}
          done={hud.done}
          story={hud.mode === 'historia'}
          onClose={() => engineRef.current?.setScreen('playing')}
        />
      )}

      {hud.screen === 'wardrobe' && (
        <WardrobePanel
          profile={profile}
          found={hud.foundGarments}
          onChange={handleProfileChange}
          onClose={() => engineRef.current?.setScreen('playing')}
        />
      )}

      {hud.screen === 'transmitir' && (
        <TransmitPanel onChoose={(k) => engineRef.current?.transmit(k)} onClose={() => engineRef.current?.setScreen('playing')} />
      )}

      {hud.screen === 'gameover' && hud.ending && (
        <EndingPanel hud={hud} onBack={() => engineRef.current?.afterEnding()} onTitle={() => engineRef.current?.setScreen('title')} />
      )}

      {(hud.screen === 'paused' || (hud.screen === 'gameover' && !hud.ending)) && (
        <StatusModal
          hud={hud}
          mode={hud.screen}
          onResume={() => engineRef.current?.setScreen('playing')}
          onSensitivityChange={(v) => engineRef.current?.setMouseSensitivity(v)}
          onQualityChange={(v) => engineRef.current?.setQuality(v)}
          onGuide={() => {
            if (hud.guide) engineRef.current?.skipGuide();
            else engineRef.current?.startGuide();
            engineRef.current?.setScreen('playing');
          }}
          onVibrationChange={(on) => engineRef.current?.setVibration(on)}
          onRestart={() => engineRef.current?.startGame('centro', hud.mode)}
          onRetry={() => engineRef.current?.retry()}
          onOpenCreator={() => engineRef.current?.setScreen('creator')}
          onTitle={() => engineRef.current?.setScreen('title')}
          onInvite={() => engineRef.current?.openRoom(true)}
          onLeaveRoom={() => engineRef.current?.closeRoom()}
        />
      )}
    </main>
  );
}
