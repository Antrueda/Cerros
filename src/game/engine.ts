import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  applyReload,
  canReload,
  clampPitch,
  computeSpread,
  hasLineOfSight,
  RANGED_SPECS,
  rayBody,
  rayWorld,
  spreadDir,
  viewDir,
  type Vec3,
} from './aim';
import { gameAudio } from './audio';
import {
  applyWeaponModVisuals,
  buildAllyMesh,
  buildEnemyMesh,
  buildPlayerCharacter,
  type AllyRig,
  type CharacterRig,
  type EnemyRig,
} from './characterMesh';
import type { MobileActionType } from './touch';
import { Mate, mateProfile, showWeapons } from './mate';
import { FLAG, fine, isPoint, isRow, KINDS, STATES, type AttackKind, type Blow, type Build, type CoopEvent, type Flare, type FoeRow, type MateSnap, type Shared, type Start, type ThrowKind } from './net/protocol';
import { cleanCode, Room } from './net/room';
import { surfaceAt } from './foley';
import { coverSpot, escape, HEARING, hideouts, MIND, rivals, roleOf, soundRate, stepNoise, type Flat, type Role } from './mind';
import { JUMP_SPEED, loadNpc, PlayerAvatar, STANDING, SWAP, ZIP_REACH, type AvatarState } from './avatar';
import { NavGrid, type FlowField } from './nav';
import { GRAB, MANTLE, moveDuration, movePose, type ParkourMove } from './parkour';
import { ENEMY_LOOKS, MATEO } from './npc';
import {
  AGE_MODIFIERS,
  acquireAttackToken,
  applyCraftRecipe,
  DEFAULT_LOADOUT,
  equip,
  GARMENTS,
  hasPerk,
  normalizeLoadout,
  canExecuteEnemy,
  canStealthTakedown,
  computeBleedingTick,
  computeDetectionRate,
  computeFlankTarget,
  computeRangedDamage,
  createInitialInventory,
  COCINA_STAMINA,
  costText,
  REFUGE_ZONES,
  VIGIA_SECONDS,
  createInitialShelter,
  createRadioMission,
  DIFFICULTY_META,
  drainMeleeDurability,
  findAutoCover,
  findNearestDoor,
  findVaultTarget,
  findWallRunTarget,
  getBossMetaForWave,
  getDayNightState,
  getEffectiveWeaponStats,
  getLightningChancePerSec,
  getMeleeDamage,
  getWaveComposition,
  getWeaponReloadDuration,
  isMeleeWeapon,
  isValidBuildPlacement,
  repairMeleeDurability,
  ceilingAbove,
  GATE_DAMAGE,
  GATES,
  canCraftAt,
  type VaultTarget,
  type Gate,
  type GateId,
  recipePlace,
  inYard,
  repairGate,
  resolveCircleAABB,
  ridePoint,
  floorUnder,
  zipBar,
  zipSpan,
  roofObstacle,
  shouldDisarmOnHit,
  SKILL_TREE,
  WEAPON_META,
} from './rules';
import { createProceduralTextures, type ProceduralTexturePack } from './textures';
import type {
  AgeGroup,
  BoxObstacle,
  BuildPieceId,
  CharacterProfile,
  DifficultyId,
  DynamicEventState,
  EnemyAIState,
  EnemyBarIndicator,
  EnemyType,
  GameMode,
  MeleeWeaponId,
  FloatingCallout,
  GameScreen,
  GarmentId,
  Loadout,
  HitZone,
  HudSnapshot,
  Inventory,
  ParkourAction,
  RadioMissionState,
  RangedWeaponId,
  RecipeId,
  ZoneId,
  ResourceId,
  SaveGameSnapshot,
  ShelterState,
  SkillId,
  TimeOfDayPhase,
  WavePhase,
  WeaponId,
  ZiplineDef,
  DistrictId,
} from './types';
import { ENEMY_SPAWN_POINTS, SHELTER_GATE, WARDROBE_POS, WORKBENCH_POS } from './worldData';
import { DISTRICTS, type District, type Passage } from './districts';
import { buildSky, buildSplashes } from './sky';
import { loadCity, type CityVisual } from './city';
import { mergeStatic, Repeats, type MergedWorld } from './merge';
import { Finish } from './finish';
import { animateFlames, beamMaterial, buildBonfires, buildDrift, buildPlume, flashSprite, spinFlash, type Bonfires } from './particles';
import { LightPool } from './lights';
import { buildRefuge, zoneObstacles, type RefugeVisual } from './refuge';
import { pickAmbience } from './ambience';
import { Blood } from './blood';
import { finisherFall, type Fall } from './falls';
import { DODGES, FINISHERS, finisherSecs, isBlade, pickDodge, pickShamble, PUNCHES, swingContact, swingPose, SWINGS, type DodgeKind, type Finisher, type Shamble, type Swing } from './combat';
import { People } from './people';
import { LEAP_WARNING, leapAt, planLeap, type Leap } from './trepador';
import { cableRuns, cacheKnown, CLUES, cornerObstacles, goalsFor, helped, isProgress, MISSION_PH, missionObstacles, MISSIONS, nextGoal, payErrand, pointId, SURVIVORS, type Goal, type PersonId, type Survivor } from './survivors';
import { wetGround, type WetGround } from './wetGround';
import { AutoQuality, JUDGE_EVERY, liveQuality, QUALITY, QUALITY_LEVELS, type QualityChoice, type QualityLevel } from './quality';
import { GUIDE, GUIDE_FOE, GUIDE_REST } from './guide';
import { HordeCast } from './hordeCast';
import { StreetCast } from './streetCast';
import { BLACKOUT, CARAVAN, caravanRoute, holdsHorde, MOST_TRADES, person, pickStreet, rescued, RESCUE, SEWER, spotNear, streetText, tradeOf, type Spot, type StreetEvent, type StreetKind } from './street';
import { ALLEY_SPAWNS, CIVIL, CIVIL_NAME, gateFor, GOALS, goalOf, goalText, goalWon, SIGNAL, SIREN, startGoal, startNight, stepSignal, twoGates, type CivilState, type HordeGoal, type SignalState } from './hordes';
import { BEATS, calm, chapter, guardPost, MAST, neighbors, pieceOut, PIECES, RADIO, storyGoals, storyObstacles, type Ending, type Line } from './story';
import { StoryCast } from './storyCast';
import { firstPad, menuBack, menuMove, menuPress, PAD, PadButtons, stick } from './pad';
import { BUS } from './traffic';
import { loadVehicles, type VehicleVisual } from './vehicles';
import { buildBogotaWorld, CABLE_SIDE, type BuiltWorld } from './worldBuilder';

const STORAGE_BEST_KEY = 'cerros_ceniza_best_v1';
const STORAGE_SKILLS_KEY = 'cerros_ceniza_skills_v1';
/** Las oleadas de la historia dejan de crecer aquí: no tienen fin. */
const STORY_TOP = { size: 6, power: 8 };
/** Segundos entre hordas: en la historia alcanza para salir a explorar. */
const HORDE_REST = { historia: 120, resistencia: 28 };
/** Noche cerrada, mientras dura la última. */
const MIDNIGHT = 0.62;

const STORAGE_SAVE_KEY = 'cerros_ceniza_save_v1';
const STORAGE_SENS_KEY = 'cerros_ceniza_sens_v1';
const STORAGE_GUIDE_KEY = 'cerros_ceniza_guia_v1';
const STORAGE_VIBRATION_KEY = 'cerros_ceniza_vibracion_v1';
const STORAGE_QUALITY_KEY = 'cerros_ceniza_quality_v1';
const STORAGE_AUTO_KEY = 'cerros_ceniza_auto_quality_v1';
const DEFAULT_PITCH = 0.08;
const BLOOD = { vivo: 0x380202, infectado: 0x240403 };
const BASE_FOV = 58;

function isRangedWeapon(w: WeaponId): w is RangedWeaponId {
  return w in RANGED_SPECS;
}

interface SmokeCloud {
  x: number;
  y: number;
  z: number;
  radius: number;
  life: number;
  maxLife: number;
  isSpore?: boolean;
  group: THREE.Group;
}

/** Posición anterior y velocidad suavizada: decide el paso de la animación. */
interface Track { x: number; z: number; vx: number; vz: number; slope: number }

/** En las escaleras se afloja el paso. */
/** Vueltas de Mateo por el patio: lugar y hacia dónde mira al detenerse. */
const ALLY_BEATS: Array<{ x: number; z: number; yaw: number; secs: number; clip?: string; tower?: boolean }> = [
  { x: -2, z: 13.1, yaw: Math.PI, secs: 7 },
  { x: -8.9, z: 20.2, yaw: Math.PI, secs: 18, clip: 'Idle_Rail_Loop', tower: true },
  { x: 5, z: 17.4, yaw: 1.2, secs: 9, clip: 'Idle_FoldArms_Loop' },
  { x: 4, z: 19.6, yaw: 2.4, secs: 7 },
  { x: -1.5, z: 22.5, yaw: 0, secs: 9, clip: 'Idle_Talking_Loop' },
  { x: -7.4, z: 16.4, yaw: -2.2, secs: 8, clip: 'Idle_FoldArms_Loop' },
];
/** Subida a la torre de vigía: la escalera pasa por encima del patio y el mapa de caminos solo tiene un piso. */
const TOWER_WAY = [[-8.9, 0, 20.2], [-10.05, 0, 19.95], [-10.05, 3, 15.2], [-9.5, 3, 14.5], [-9.3, 3, 13.62]] as const;
const TOWER_LONG = TOWER_WAY.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - TOWER_WAY[i][0], p[2] - TOWER_WAY[i][2]), 0);
/** Lo que repara solo, sin gastar materiales. */
const ALLY_FIX = { upTo: 0.7, perSecond: 1.4 };
/** Cuánto dura reponerse de una caída (s). */
const LAND = { soft: 0.36, hard: 0.75 };
/** Segundos que se aguanta en el piso, lo que tarda el otro en levantarlo y con cuánta vida queda. */
const DOWN = { wait: 30, help: 2.6, hp: 0.4, near: 2 };
/** Lo señalado se ve este tiempo (s). */
const POINT_SECS = 7;
/** Pantallas de la partida: con alguien más, el juego sigue corriendo en todas. */
const FOE_NAMES: Record<EnemyType, string> = { errante: 'Errante', chasqueador: 'Chasqueador', bruto: 'Bruto', saqueador: 'Saqueador', jefe: 'Jefe', trepador: 'Trepador' };
const IN_GAME: GameScreen[] = ['playing', 'transmitir', 'crafting', 'skills', 'journal', 'wardrobe', 'paused'];
/** Lo que dura un tropezón (s). */
const TRIP = 0.8;
const stairPace = (slope: number) => 1 - 0.65 * Math.min(1, Math.abs(slope) / 0.2);

function follow(t: Track, x: number, z: number, dt: number) {
  if (dt <= 0) return;
  const k = 1 - Math.exp(-18 * dt);
  // Un salto de posición (cargar partida, reaparecer) no es una carrera.
  const jumped = Math.hypot(x - t.x, z - t.z) > 1;
  t.vx += ((jumped ? 0 : (x - t.x) / dt) - t.vx) * k;
  t.vz += ((jumped ? 0 : (z - t.z) / dt) - t.vz) * k;
  t.x = x;
  t.z = z;
}

/** A quién persigue un enemigo, con lo que nota de él. */
interface Prey {
  mate: boolean;
  x: number;
  y: number;
  z: number;
  crouching: boolean;
  inCover: boolean;
  inToxic: boolean;
  inSmoke: boolean;
  quiet: boolean;
  gorra: boolean;
  /** Lleva la linterna prendida. */
  lit: boolean;
  age: AgeGroup;
  /** Hasta dónde se oyó su último paso, y cuándo fue. */
  loud: number;
  loudAt: number;
  /** Hacia dónde mira. */
  face: number;
  /** La presa es otro enemigo: infectados contra saqueadores. */
  foe?: EnemyEntity;
}

/** Lo que un enemigo sabe y se propone. Solo lo usa quien lleva la partida. */
interface Mind {
  home: Flat;
  /** No camina mientras está tranquilo (el de la guía). */
  still?: boolean;
  /** A dónde pasea, lo que lleva caminando hacia allá y lo que le falta de pausa. */
  to: Flat | null;
  going: number;
  wait: number;
  eats: boolean;
  /** Vista sobre la presa: se revisa varias veces por segundo, no en cada cuadro. */
  sees: boolean;
  seesIn: number;
  /** Segundos sin notar a la presa, y dónde la notó por última vez. */
  lost: number;
  seen: Flat;
  /** Segundos que le quedan de búsqueda y rincones por revisar; `spots` es null hasta que llega. */
  search: number;
  spots: Flat[] | null;
  /** Saqueadores: papel, cobertura, si llegó a tener compañeros y hacia dónde huye. */
  role: Role;
  roleIn: number;
  cover: Flat | null;
  pack: boolean;
  flee: Flat | null;
  fled: boolean;
  /** Trepador: paciencia para acechar mientras lo miran. */
  stalk: number;
  rival: EnemyEntity | null;
  rivalIn: number;
}

interface EnemyEntity {
  mind: Mind;
  /** Cómo lo ve otro enemigo que lo ataca. */
  asPrey?: Prey;
  /** Agachado: comiendo, a cubierto o acechando. */
  low?: boolean;
  /** Anda en pelea con otro enemigo: no cuenta como que te descubrieron. */
  feud?: boolean;
  /** Segundos que le faltan para acabar de salir de una alcantarilla. */
  out?: number;
  /** Suceso de la calle al que pertenece. */
  street?: number;
  /** Trepador: el salto que avisa o que ya va en el aire. */
  leap?: Leap | null;
  id: number;
  prey: Prey;
  /** La entrada que le tocó, si no es la más cercana. */
  gate?: GateId;
  /** Va por el vecino, salvo que le peguen. */
  hunts?: boolean;
  /** Hasta cuándo no cambia de presa. */
  grudge: number;
  /** En el invitado: lo último que mandó quien lleva la partida, y hasta cuándo manda el golpe propio. */
  net?: { x: number; y: number; z: number; yaw: number; vx: number; vz: number; age: number };
  holdUntil: number;
  /** Encargo que se cumple al eliminarlo. */
  errand?: PersonId;
  type: EnemyType;
  rig: EnemyRig;
  avatar: PlayerAvatar | null;
  /** Soporte del arma larga del saqueador. */
  mount?: THREE.Group;
  track: Track;
  climb?: (ParkourMove & { t: number }) | null;
  shamble: Shamble;
  /** Segundos que le quedan al tropezón, y los que faltan para el próximo. */
  trip: number;
  tripIn: number;
  x: number;
  z: number;
  y: number;
  yaw: number;
  hp: number;
  maxHp: number;
  posture: number;
  maxPosture: number;
  disarmed: boolean;
  speed: number;
  damage: number;
  state: EnemyAIState;
  alert: number;
  stateTimer: number;
  attackCooldown: number;
  hitFlash: number;
  walkPhase: number;
  patrolX: number;
  patrolZ: number;
  hasToken: boolean;
  chargeVx: number;
  chargeVz: number;
  burnTimer: number;
  koTimer: number;
  fall?: Fall;
  hurt?: 'pecho' | 'cabeza' | 'atras';
  fromWave: boolean;
  /** Empujón del último golpe, en m/s: se gasta deslizándose. */
  shoveX: number;
  shoveZ: number;
  /** Quedó sin postura: se tambalea en vez de solo acusar el golpe. */
  dazed: boolean;
}

interface WorldCallout {
  id: number;
  x: number;
  y: number;
  z: number;
  text: string;
  tone: FloatingCallout['tone'];
  life: number;
}

interface LootEntity {
  id: string;
  x: number;
  y: number;
  z: number;
  rare?: boolean;
  garment?: GarmentId;
  mesh: THREE.Group;
  collected: boolean;
  items: Partial<Record<ResourceId, number>> & { pistolAmmo?: number; arrows?: number; shotgunAmmo?: number };
}

interface PlacedBarricade {
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  obstacle: BoxObstacle;
}

interface PlacedTurret {
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  head: THREE.Group;
  cooldown: number;
}

interface FireZone {
  x: number;
  z: number;
  radius: number;
  life: number;
  mesh: THREE.Mesh;
}

interface TrapEntity {
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  triggered: boolean;
}

interface ThrownProj {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  kind: ThrowKind;
  mine: boolean;
  mesh: THREE.Mesh;
}

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

const _v3 = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _drop = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _parentQuat = new THREE.Quaternion();
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _axisX = new THREE.Vector3();
const _axisY = new THREE.Vector3();
const _axisZ = new THREE.Vector3();
const _UP = new THREE.Vector3(0, 1, 0);
const _colDuskSky = new THREE.Color('#666257');
const _colNightSky = new THREE.Color('#182029');
const _colDawnSky = new THREE.Color('#7a6c5d');
const _sunDusk = new THREE.Color('#ffc98c');
const _sunDawn = new THREE.Color('#ffd9c0');
const _sunNight = new THREE.Color('#a9c4ff');
const _noiseScale = new THREE.Vector3();
const _colSkyTmp = new THREE.Color();

export class CerrosGameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTexturePack;
  private world: BuiltWorld;
  private city: CityVisual | null = null;
  private traffic: VehicleVisual | null = null;
  private sky = buildSky();
  private splashes = buildSplashes(260);
  private playerRig: CharacterRig;
  /** Personaje con esqueleto ; el de piezas se ve mientras carga o si falla. */
  private avatar: PlayerAvatar | null = null;
  private avatarRequest = 0;
  private avatarTimer = 0;
  private creatorCloseUp = false;
  private avatarRoll = 0;
  private avatarPrev: Track = { x: 0, z: 0, vx: 0, vz: 0, slope: 0 };
  private allyAvatar: PlayerAvatar | null = null;
  private allyTrack: Track = { x: 0, z: 0, vx: 0, vz: 0, slope: 0 };
  private isSoftwareGl: boolean;
  private merged: MergedWorld[] = [];
  private lights!: LightPool;
  private refuge: RefugeVisual | null = null;
  private bonfires: Bonfires | null = null;
  private drift = buildDrift(420);
  private finish!: Finish;
  private night = 0;
  /** Última oleada en la que se durmió. */
  private restedWave = 0;
  private ground!: WetGround;
  private repeats: { of: Repeats; animated: boolean }[] = [];
  private qualityChoice: QualityChoice = 'auto';
  // El celular empieza en Media y sube solo si le alcanza.
  private autoQuality = new AutoQuality(window.matchMedia('(pointer: coarse)').matches ? 'media' : 'alta');
  /** Nivel con el que se compilaron los sombreadores; solo cambia al abrir el juego o al elegir calidad a mano. */
  private built: QualityLevel = 'media';
  /** Cuánto falta para poder jugar sin tirones, de 0 a 1. */
  private ready = 0;
  private frames = 0;
  /** Suelo y maleza: no salen en el reflejo. */
  private floorMeshes: THREE.Object3D[] = [];
  private framesTime = 0;

  // Dynamic lighting & atmosphere
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private flashlight: THREE.SpotLight;
  private flashlightTarget: THREE.Object3D;
  private flashlightCone: THREE.Mesh;
  private rainLines: THREE.LineSegments;
  private rainPositions: Float32Array;
  private readonly rainDropCount = 900;
  private dayCycle = 0.08;
  private timeOfDayPhase: TimeOfDayPhase = 'atardecer';
  private timeOfDayLabel = 'Atardecer ceniza';
  private rainIntensity = 0.18;
  private flashlightOn = true;

  // Melee slash trail visual arc & Build Mode ghost preview
  private buildGhost: THREE.Mesh;
  private buildMode = false;
  private buildPiece: BuildPieceId = 'barricade';
  private buildValid = false;
  private buildTarget = { x: 0, y: 0, z: 0 };
  private lightningFlash = 0;
  private electricZapCooldown = 0;
  private inTunnel = false;
  private inElectricHazard = false;

  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private simTime = 0;
  private hudTimer = 0;

  // Game state
  private screen: GameScreen = 'title';
  private profile: CharacterProfile;
  private inventory: Inventory = createInitialInventory();
  private shelter: ShelterState = createInitialShelter();
  private people = new People();
  private blood = new Blood();
  private talk: { name: string; text: string; left: number } | null = null;
  /** Lo que falta por decir en una escena de varias líneas. */
  private talkNext: Line[] = [];
  private weapon: WeaponId = 'machete';
  private loadout: Loadout = DEFAULT_LOADOUT;

  // Player physics & combat state
  private px = 0;
  private pz = 16.6;
  private py = 0;
  private vy = 0;
  private floorY = 0;
  private pYaw = Math.PI;
  private camYaw = 0;
  private camPitch = DEFAULT_PITCH;
  private hp = 100;
  private maxHp = 100;
  private hpGhost = 100;
  private stamina = 100;
  private maxStamina = 100;
  private posture = 100;
  private maxPosture = 100;
  private isCrouching = false;
  private isSprinting = false;
  private isAiming = false;
  private isGuarding = false;
  private inCover = false;
  private listenMode = false;
  private grounded = true;
  private coyoteTimer = 0;
  private jumpBuffer = 0;
  private walkPhase = 0;
  private stepSoundAccum = 0;
  private moanIn = 3;

  // Slide, Vault / Ledge Climb, Dodge, Execution
  private slideTimer = 0;
  private slideDir = { x: 0, z: -1 };
  private vaultTimer = 0;
  /** Cambio de arma en curso, de 0 a 1. */
  private swap: { from: WeaponId; to: WeaponId; t: number } | null = null;
  private vaultDur = 0.36;
  private vaultMove: ParkourMove | null = null;

  private dodgeTimer = 0;
  private dodgeCooldown = 0;
  private dodgeDir = { x: 0, z: -1 };
  private dodge: DodgeKind = 'rodada';
  /** Gesto de manos en curso: recoger, vendarse o lanzar. `done` ocurre en su momento, no al pulsar. */
  private act: { kind: 'recoger' | 'curar' | 'lanzar' | 'reparar'; t: number; secs: number; doneAt: number; done: (() => void) | null; at?: Vec3; held?: THREE.Object3D } | null = null;
  /** Hasta cuándo se le ve la venda puesta. */
  private bandageUntil = 0;

  private wallRunTimer = 0;
  private gateShake = { porton: 0, callejon: 0 };
  /** Objetivo de la oleada en curso. Lo lleva quien creó la sala. */
  private goal: HordeGoal | null = null;
  private readonly storyCast = new StoryCast();
  private ending: Ending | null = null;
  private static = 0;
  /** Cuánto le falta a cada vecino para volver a disparar desde el muro. */
  private readonly guns = new Map<PersonId, number>();
  /** La última oleada se pasó cumpliendo su objetivo. */
  private goalDone = false;
  /** Lo último que se anunció del objetivo, para no repetirlo. */
  private goalSeen = '';
  private sirenBeat = 0;
  /** Primeros minutos guiados: paso en curso y lo que se ha hecho en él. */
  private guide: { at: number; yaw: number; turned: number; shot: boolean; loot: number; foe: EnemyEntity | null } | null = null;
  private readonly hordeCast = new HordeCast();
  private readonly streetCast = new StreetCast();
  /** Lo que está pasando en la calle, igual para los dos. */
  private street: StreetEvent | null = null;
  private streetCount = Math.floor(Math.random() * 8);
  private streetLast: StreetKind | 'bengala' | null = null;
  /** Lo que sigue, decidido antes para cargar a la gente con tiempo. */
  private streetNext: StreetKind | 'bengala' | null = null;
  private streetSeen: Pick<StreetEvent, 'n' | 'kind' | 'sprung' | 'done'> & { state: string; found: boolean } | null = null;
  private streetBeat = 0;
  private trades = 0;
  /** Luz de la calle: 1 normal, 0 en un apagón. */
  private power = 1;
  private wallRunSide: -1 | 1 = 1;
  private wallDir = { x: 0, z: 0 };
  private rollTimer = 0;
  private airPeakY = 0;
  /** Flexión antes de saltar desde quieto. */
  private jumpWind = 0;
  /** El salto en curso empezó en carrera. */
  private airRun = false;
  private ledgeAhead: { x: number; y: number; z: number } | null = null;
  private landTimer = 0;
  private landHard = false;

  private execTimer = 0;
  private execTarget: EnemyEntity | null = null;
  private takedown: { f: Finisher; weapon: MeleeWeaponId; t: number; hit: boolean; done?: boolean; side: 1 | -1; loud: boolean; from: { x: number; z: number } } | null = null;

  // Melee / Parry / Action states
  private attackCooldown = 0;
  private meleeAnimTimer = 0;
  private meleeAnimDur = 0.32;
  /** Golpe en camino: pega cuando el arma llega, no al pulsar. */
  private swingMove: Swing = SWINGS.machete[0];
  private swing: { t: number; contact: number; stats: ReturnType<typeof getEffectiveWeaponStats> } | null = null;
  private kickYaw = 0;
  private kickRoll = 0;
  private meleeComboStep = 0;
  private meleeComboReset = 0;
  private parryTimer = 0;
  private parryCooldown = 0;
  private hitstopTimer = 0;
  private trauma = 0;
  private vibration = true;
  /** Lo último que se usó fue el mando. */
  private padOn = false;
  private readonly padButtons = new PadButtons();
  /** Tecla que sostiene cada botón. */
  private readonly padKeys = new Map<number, string>();
  private padMoved = false;
  private padSprint = false;
  private padHeld = false;
  private padRepeat = 0;
  private damageFlash = 0;
  private hitMarker = 0;
  private hitMarkerCrit = false;
  private squashY = 1;

  // Wave & Progression
  private wave = 1;
  private mode: GameMode = 'historia';
  private readonly maxWaves = 5;
  private phase: WavePhase = 'explore';
  private phaseTimer = 32;
  private kills = 0;
  private score = 0;
  private bestScore = 0;
  private bestWave = 1;
  private victory = false;
  private statusBanner: string | null = null;
  private statusBannerTimer = 0;
  private turretCooldown = 0;

  // Entities
  private nextEnemyId = 1;
  private nextCalloutId = 1;
  private enemies: EnemyEntity[] = [];
  private callouts: WorldCallout[] = [];
  private lootNodes: LootEntity[] = [];
  private fireZones: FireZone[] = [];
  private traps: TrapEntity[] = [];
  private placedBarricades: PlacedBarricade[] = [];
  private placedTurrets: PlacedTurret[] = [];
  private projectiles: ThrownProj[] = [];
  private smokeClouds: SmokeCloud[] = [];
  private nav!: NavGrid;
  private paths = new Map<string, { cell: number; at: number; field: FlowField }>();
  private district: District = DISTRICTS.centro;
  private traveling = false;
  /** Tapa la pantalla mientras se arma el barrio al que se llega. */
  private curtain: HTMLDivElement;
  /** Lo recogido en todos los barrios. */
  private collected = new Set<string>();
  /** Lo que se dejó construido en cada barrio. */
  private left = new Map<DistrictId, { barricades: PlacedBarricade[]; turrets: PlacedTurret[]; traps: TrapEntity[] }>();
  private activeObstacles: BoxObstacle[] = [...this.district.obstacles];
  private muzzleFlashMesh: THREE.Sprite;
  private muzzleFlashTimer = 0;
  private tracerLine: THREE.Line;
  private tracerTimer = 0;

  // Turn 4: Skills, Radio Missions, AI Companion Mateo, Virtual Touch Controls
  private skillPoints = 1;
  private unlockedSkills: SkillId[] = [];
  private radioMissionIndex = 0;
  private radioMission: RadioMissionState = createRadioMission(0);
  private radioMissionsDone = 0;
  private inSmokeCloud = false;
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private virtualSprint = false;
  private allyRig!: AllyRig;
  private allyX = -2.2;
  private allyY = 0;
  private allyZ = 15.8;
  private allyYaw = Math.PI;
  private allyHp = 100;
  private readonly allyMaxHp = 100;
  private allyMode: 'follow' | 'guard' = 'guard';
  /** Se quedó en el refugio mientras se explora otro barrio. */
  private allyAway = false;
  private allyBeat = 0;
  private allyBeatTimer = 0;
  /** Metros recorridos por la subida a la torre; 0 en el patio. */
  private allyPerch = 0;
  private allyFixing = false;
  private gateCallTimer = 0;
  /** Mesa a la que se pidió guía desde el menú. */
  private benchGoal: { x: number; z: number; y: number } | null = null;
  private allyCooldown = 0.8;
  private allyMuzzleTimer = 0;
  private allyWalkPhase = 0;
  private allyCallout: string | null = null;
  private allyCalloutTimer = 0;

  // Turn 5: Difficulty, Autosave, Notes, Zipline, Grab Escape, Bleeding, Reload, Dynamic Events
  private difficulty: DifficultyId = 'superviviente';
  private hasSavedGame = false;
  private autosaveTimer = 20;
  private bleeding = 0;
  private grabEnemy: EnemyEntity | null = null;
  private grabProgress = 0;
  private grabTimer = 0;
  private reloadTimer = 0;
  private activeZipline: ZiplineDef | null = null;
  private slope = 0;
  private ziplineT = 0;
  /** Viaje en la tirolesa: agarre de 0 a 1, metros recorridos, velocidad y balanceo del cuerpo. */
  private zip = { grab: 0, dur: 1, s: 0, v: 0, swing: 0, swingV: 0, from: { x: 0, y: 0, z: 0, yaw: 0 } };
  /** Metros a los que está cada carrito; suelto vuelve solo al inicio. */
  private trolleyAt: Record<string, number> = {};
  /** Cuál de las dos cabinas está arriba, en cada tramo de cable. */
  private cabinUp: Record<string, number> = {};
  private foundNotes: string[] = [];
  private noteMeshes: Map<string, THREE.Group> = new Map();
  private dynamicEvent: DynamicEventState | null = null;
  private dynamicEventTimer = 22;
  private dynamicEventMesh: THREE.Group | null = null;
  private activeBossName = 'Coloso de Monserrate';

  // Dos jugadores: quien crea la sala lleva la partida; el invitado manda lo que hace y dibuja lo que recibe.
  private room: Room | null = null;
  private mate: Mate | null = null;
  /** Se está en la partida de otro. */
  private guest = false;
  private run = 0;
  /** Motor que está tomando fuerza: cuál, cuánto le falta y cuándo llegan más. */
  private hold: { i: number; left: number; next: number } | null = null;
  /** Trampas que se dispararon; Wílmer las rearma tras la oleada. */
  private sprung: Vec3[] = [];
  /** Cuándo mandar el personaje propio; 0 si no hace falta. */
  private greetAt = 0;
  private astray = 0;
  private together = false;
  private pointCount = 0;
  private startDue = false;
  private snapTimer = 0;
  private snapCount = 0;
  private foesAt = 0;
  private pose: AvatarState = STANDING;
  /** Segundos que quedan en el piso. */
  private down = 0;
  private lostSent = false;
  private safeUntil = 0;
  private shelterHold = 0;
  private mateRide: string | null = null;
  private allyDoing: string | null = null;
  private allyNet: Shared['ally'] | null = null;
  private points: Array<{ id: number; x: number; y: number; z: number; foe: number | null; label: string; mine: boolean; left: number }> = [];
  private me: Prey = { mate: false, x: 0, y: 0, z: 0, crouching: false, inCover: false, inToxic: false, inSmoke: false, quiet: false, gorra: false, lit: false, age: 'adult', loud: 0, loudAt: -9, face: 0 };
  private other: Prey = { ...this.me, mate: true };
  /** A quiénes pueden perseguir ahora los enemigos. */
  /** El vecino que se está salvando. */
  private civil: Prey = { ...this.me };
  private preys: Prey[] = [this.me];

  // Zero-GC Instanced Particle Pool
  private readonly particleCount = 150;
  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;

  // Input
  private keys = new Set<string>();
  private mouseDownLeft = false;
  private mouseDownRight = false;
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Dynamic camera smoothers
  private camPosCur = new THREE.Vector3(0.45, 3.6, 22.0);
  private camLookCur = new THREE.Vector3(0.2, 1.45, 8.0);
  private camDist = 2.6;
  private camSide = 0.5;
  private camHeight = 1.6;
  private camBaseY = 0;
  private shoulderSide: 1 | -1 = 1;

  // Shooting feel
  private recoil = 0;
  private bloom = 0;
  private isMoving = false;

  // Mouse capture
  private mouseSensitivity = 1;
  private wasLocked = false;
  private lockLostAt = -1000;
  private lockFailures = 0;

  constructor(
    container: HTMLElement,
    initialProfile: CharacterProfile,
    onHudUpdate: (snap: HudSnapshot) => void,
    autostart: boolean
  ) {
    this.container = container;
    this.profile = { ...initialProfile };
    PlayerAvatar.noise = this.bodyNoise;
    // Se mide desde la altura de la boca: un andén no tapa a nadie.
    gameAudio.walled = (at) => !hasLineOfSight(gameAudio.ear, { x: at.x, y: Math.max(at.y, this.py) + 1.3, z: at.z }, this.activeObstacles);
    this.onHudUpdate = onHudUpdate;

    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_BEST_KEY) || '{}');
      if (typeof saved.bestScore === 'number') this.bestScore = saved.bestScore;
      if (typeof saved.bestWave === 'number') this.bestWave = saved.bestWave;
      const sens = Number(localStorage.getItem(STORAGE_SENS_KEY));
      if (sens >= 0.2 && sens <= 3) this.mouseSensitivity = sens;
      this.vibration = localStorage.getItem(STORAGE_VIBRATION_KEY) !== '0';
      const quality = localStorage.getItem(STORAGE_QUALITY_KEY) as QualityLevel;
      if (QUALITY_LEVELS.includes(quality)) this.qualityChoice = quality;
      const last = localStorage.getItem(STORAGE_AUTO_KEY) as QualityLevel;
      if (QUALITY_LEVELS.includes(last)) this.autoQuality = new AutoQuality(last);
      const saveRaw = localStorage.getItem(STORAGE_SAVE_KEY);
      if (saveRaw) {
        const parsed = JSON.parse(saveRaw) as Partial<SaveGameSnapshot>;
        this.hasSavedGame = Boolean(parsed && parsed.version === 1);
      }
    } catch {
      // ignore
    }
    this.built = this.quality;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.dataset.testid = 'game-canvas';
    container.appendChild(this.renderer.domElement);

    this.finish = new Finish(this.renderer);
    this.scene = new THREE.Scene();
    this.lights = new LightPool(this.scene);
    this.scene.background = new THREE.Color('#5a5b54');
    this.scene.fog = new THREE.FogExp2('#636056', 0.0108);

    this.camera = new THREE.PerspectiveCamera(
      56,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.08,
      220
    );
    this.camera.rotation.order = 'YXZ';

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.hemiLight = new THREE.HemisphereLight(0x9fb0ba, 0x453b2f, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffdfb0, 1.9);
    this.sunLight.position.set(28, 42, -16);
    this.scene.add(this.sunLight.target);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.camera.left = -42;
      this.sunLight.shadow.camera.right = 42;
      this.sunLight.shadow.camera.top = 42;
      this.sunLight.shadow.camera.bottom = -42;
      this.sunLight.shadow.camera.near = 5;
      this.sunLight.shadow.camera.far = 110;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.03;
    }
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x889fb3, 0.55);
    this.rimLight.position.set(-24, 18, 30);
    this.scene.add(this.rimLight);

    // Tactical Flashlight SpotLight + Volumetric Cone
    this.flashlight = new THREE.SpotLight(0xfff0cc, 22, 26, Math.PI / 6.2, 0.55, 1.35);
    this.flashlightTarget = new THREE.Object3D();
    this.scene.add(this.flashlight, this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    this.flashlightCone = new THREE.Mesh(
      new THREE.ConeGeometry(2.6, 10.5, 14, 1, true),
      beamMaterial(0xffe8b8, 0.2)
    );
    this.flashlightCone.rotation.x = Math.PI / 2;
    this.scene.add(this.flashlightCone);

    // Build textures & Bogotá world
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.world = buildBogotaWorld(this.textures, this.district);
    this.ground = wetGround(this.world.groundMat, !!this.district.look.ground);
    this.scene.add(this.world.group, this.sky.mesh, this.splashes.points, this.drift.points);
    this.applyQuality();
    void this.dressDistrict();
    this.curtain = document.createElement('div');
    this.curtain.style.cssText =
      'position:absolute;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;background:#070908;color:#e6d9b8;font:600 20px system-ui;opacity:0;pointer-events:none;transition:opacity .35s';
    this.curtain.setAttribute('role', 'status');
    container.appendChild(this.curtain);

    // Build player character
    this.playerRig = buildPlayerCharacter(this.profile, this.textures.contactShadowMap);
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.pYaw;
    this.scene.add(this.playerRig.root, this.people.group, this.blood.group, this.hordeCast.group, this.streetCast.group, this.storyCast.group);
    this.loadAvatar();

    // Build AI survivor companion Mateo
    this.allyRig = buildAllyMesh(this.textures.contactShadowMap);
    this.allyRig.root.position.set(this.allyX, this.allyY, this.allyZ);
    this.allyRig.root.rotation.y = this.allyYaw;
    this.scene.add(this.allyRig.root);
    void this.loadCast();

    this.loadSkills();

    // Melee Slash Trail Arc

    // Free-placement Build Mode Ghost Preview
    this.buildGhost = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.05, 1.05),
      new THREE.MeshBasicMaterial({
        color: 0x5be38c,
        transparent: true,
        opacity: 0.42,
        wireframe: false,
        depthWrite: false,
      })
    );
    this.buildGhost.visible = false;
    this.scene.add(this.buildGhost);

    // Andean Rain LineSegments (zero-GC pre-allocated buffer)
    this.rainPositions = new Float32Array(this.rainDropCount * 6);
    for (let i = 0; i < this.rainDropCount; i++) {
      const rx = (Math.random() - 0.5) * 44;
      const ry = Math.random() * 18;
      const rz = (Math.random() - 0.5) * 44;
      const base = i * 6;
      this.rainPositions[base] = rx;
      this.rainPositions[base + 1] = ry;
      this.rainPositions[base + 2] = rz;
      this.rainPositions[base + 3] = rx + 0.14;
      this.rainPositions[base + 4] = ry - 0.95;
      this.rainPositions[base + 5] = rz + 0.08;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: 0xc2d4dc, transparent: true, opacity: 0.18 })
    );
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);

    // Muzzle flash & bullet tracer
    this.muzzleFlashMesh = flashSprite(0.75);
    this.scene.add(this.muzzleFlashMesh);

    const tGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    this.tracerLine = new THREE.Line(
      tGeo,
      new THREE.LineBasicMaterial({ color: 0xffe4a8, transparent: true, opacity: 0.9 })
    );
    this.tracerLine.visible = false;
    this.scene.add(this.tracerLine);

    // Zero-GC Instanced Particle Pool
    const pGeo = new THREE.IcosahedronGeometry(0.055, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.particleCount);
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);
    for (let i = 0; i < this.particleCount; i++) {
      this.particles.push({
        active: false, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, scale: 0, color: new THREE.Color(1, 1, 1),
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, new THREE.Color(1, 1, 1));
    }

    this.rebuildActiveObstacles();
    this.resetWorldEntities();
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    if (autostart) this.startGame();
    else this.setScreen('title');

    this.lastTime = performance.now();
    this.tick();
  }

  /** Viste el barrio con el kit. Mientras carga, o si falla, se ve la ciudad de cajas. */
  private dressDistrict(): Promise<void> {
    const world = this.world;
    const vehicles = loadVehicles(this.district.obstacles).catch((err) => { console.warn('No se pudieron cargar los vehículos', err); return null; });
    return Promise.all([loadCity(this.district, this.renderer.capabilities.getMaxAnisotropy()), vehicles])
      .then(([city, traffic]) => {
        // Mientras cargaba se pudo pasar a otro barrio o reiniciar.
        if (this.disposed || world !== this.world) { traffic?.dispose(); return city.dispose(); }
        this.city = city;
        this.traffic = traffic;
        if (traffic) {
          this.world.group.add(traffic.group);
          for (const o of this.world.cars) o.visible = false;
        }
        this.world.group.add(city.group);
        for (const o of this.world.legacy) o.visible = false;
        const ground = this.world.groundMat;
        const tile = (t: THREE.Texture | null) => {
          if (!t) return null;
          const c = t.clone();
          c.wrapS = c.wrapT = THREE.RepeatWrapping;
          c.repeat.set(48, 48);
          return c;
        };
        const earth = this.district.look.ground;
        ground.map = tile(earth ? city.grime : city.asphalt.map);
        ground.normalMap = earth ? null : tile(city.asphalt.normalMap);
        ground.bumpMap = null;
        ground.needsUpdate = true;
        const painted = new Set<THREE.MeshStandardMaterial>();
        this.world.group.traverse((o) => {
          const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
          if (m?.name === 'pintura') painted.add(m);
        });
        for (const m of painted) {
          m.map = city.grime;
          // La textura es gris media: se compensa para conservar el color de la pintura.
          m.color.multiplyScalar(2.6);
          m.needsUpdate = true;
        }
      })
      .catch((err) => console.warn('No se pudo cargar la ciudad', err))
      .then(() => {
        if (!this.disposed && world === this.world) this.settle();
      });
  }

  /** El barrio ya está completo: lo que no se mueve se dibuja junto. */
  private settle() {
    const w = this.world;
    const moving: THREE.Object3D[] = [
      w.gateMesh, w.turretGroup, w.floodlightBeam, w.lampGlow.group,
      ...w.sporeGroups, ...w.foliageSwayers, ...Object.values(w.cabins).flat(), ...Object.values(w.trolleys), ...w.doorVisuals.map((d) => d.pivot),
    ];
    this.floorMeshes = [];
    w.group.traverse((o) => { if ((o as THREE.Mesh).material === w.groundMat || /^(ciudad_(pasto|planta)|contacto)$/.test(o.name)) this.floorMeshes.push(o); });
    moving.push(...this.floorMeshes);
    this.unsettle();
    if (this.district.id === 'centro' && !this.refuge) {
      this.refuge = buildRefuge(this.textures.woodMap);
      this.scene.add(this.refuge.group);
    }
    this.refuge?.show(this.shelter.zones, this.collected);
    if (!this.bonfires) {
      this.bonfires = buildBonfires(this.fireSpots());
      this.scene.add(this.bonfires.group);
    }
    // Lo que se mueve entero también se junta, cada cosa por su lado.
    const rigid = [...w.gateLeaves, ...Object.values(w.cabins).flat(), ...Object.values(w.trolleys), ...w.sporeGroups, ...w.doorVisuals.map((d) => d.pivot)];
    const still = rigid.map((o) => mergeStatic(o, []));
    const streets = mergeStatic(w.group, moving);
    void streets.thin();
    still.push(mergeStatic(w.gateMesh, w.gateLeaves), streets);
    this.merged = still;
    this.lights.collect();
    this.applyQuality();
  }

  /** Dibuja el cuadro: con acabado de cine, o directo en calidad Baja. */
  private present() {
    const { film } = liveQuality(this.built, this.quality);
    if (!QUALITY[this.built].film) { this.renderer.render(this.scene, this.camera); return; }
    this.finish.render(this.scene, this.camera, this.lights.lit, {
      night: this.night,
      mist: this.inTunnel ? 0.012 : 0.012 + this.rainIntensity * 0.016 + this.night * 0.012 + (this.district.look.mist ?? 0),
      floor: this.floorY,
      sky: this.scene.background as THREE.Color,
      time: this.simTime,
      dawn: this.timeOfDayPhase === 'amanecer',
      tunnel: this.inTunnel,
    }, film);
  }

  /** Reflejo en los charcos: solo a ras de calle, que es donde se ven. */
  private reflect() {
    // Sin mapa de sombras todavía (arranque o cambio de calidad) el reflejo se salta un cuadro.
    if (this.renderer.shadowMap.enabled && this.sunLight.castShadow && !this.sunLight.shadow.map) return;
    const seen = this.floorMeshes.length > 0 && !this.district.look.ground && !this.inTunnel && this.camera.position.y < 9;
    this.ground.mirror(this.renderer, this.scene, this.camera, seen ? QUALITY[this.quality].mirror : 0, [
      ...this.merged.flatMap((m) => m.away), ...this.floorMeshes, this.rainLines, this.splashes.points, this.drift.points, this.flashlightCone, this.particleMesh,
    ]);
  }

  private fireSpots() {
    return this.district.look.fires.map(([x, z]): [number, number, number] => [x, floorUnder(x, z, 99, this.district.obstacles), z]);
  }

  private hasZone(id: ZoneId) {
    return this.shelter.zones.includes(id);
  }

  private inRefuge() {
    return this.district.id === 'centro' && Math.abs(this.px) < 10.8 && this.pz > 12.6 && this.pz < 31.4;
  }

  /** Zona sobre la que se está parado: para construirla, o para dormir si es el dormitorio. */
  private zoneHere() {
    if (!this.inRefuge() || this.py > 1) return null;
    return REFUGE_ZONES.find((z) => Math.abs(this.px - z.x) < z.lot[0] / 2 + 0.6 && Math.abs(this.pz - z.z) < z.lot[1] / 2 + 0.4 && (z.id === 'dormitorio' || !this.hasZone(z.id))) ?? null;
  }

  private useZone(id: ZoneId) {
    if (id === 'dormitorio') {
      if (this.phase === 'horde') this.showBanner('No se puede dormir con la horda encima');
      else if (this.restedWave === this.wave) this.showBanner('Ya descansaste. Vuelve después de la próxima oleada');
      else {
        this.restedWave = this.wave;
        this.hp = this.maxHp;
        this.bleeding = 0;
        this.stamina = this.staminaCap();
        this.showBanner('Dormiste un rato: salud y resistencia completas');
        this.saveGameState();
      }
      this.emitHud();
      return;
    }
    if (this.craft(`zona_${id}` as RecipeId) && this.hasZone(id)) {
      const z = REFUGE_ZONES.find((k) => k.id === id)!;
      gameAudio.placeBuild();
      this.spawnBurst(z.x, 1, z.z, 0xd0a060, 18, 4);
    } else this.showBanner('Faltan materiales para construir esta zona');
  }

  private staminaCap() {
    return this.maxStamina + (this.hasZone('cocina') ? COCINA_STAMINA : 0);
  }

  private unsettle() {
    for (const m of this.merged) m.dispose();
    this.merged = [];
  }

  /** Mochilas y grabadoras del barrio: se dibujan por tipo, no una por una. */
  private gatherRepeats() {
    for (const r of this.repeats) r.of.dispose();
    const kinds = new Map<string, THREE.Object3D[]>();
    for (const l of this.lootNodes) {
      const key = `${!!l.rare}${!!l.garment}`;
      kinds.set(key, [...(kinds.get(key) ?? []), l.mesh]);
    }
    this.repeats = [...kinds.values()].map((nodes) => ({ of: new Repeats(nodes), animated: false }));
    if (this.noteMeshes.size) this.repeats.push({ of: new Repeats([...this.noteMeshes.values()]), animated: true });
    for (const r of this.repeats) this.scene.add(r.of.group);
  }

  get quality(): QualityLevel {
    return this.qualityChoice === 'auto' ? this.autoQuality.level : this.qualityChoice;
  }

  setQuality(choice: QualityChoice) {
    this.qualityChoice = choice;
    try { localStorage.setItem(STORAGE_QUALITY_KEY, choice); } catch { /* sin almacenamiento */ }
    this.built = this.quality;
    this.applyQuality();
    this.emitHud();
  }

  private applyQuality() {
    const q = liveQuality(this.built, this.quality);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, q.pixels));
    this.lights.resize(q.lights);
    this.city?.setGrass(q.grass);
    this.drift.share(q.air);
    if (!QUALITY[this.built].film) this.finish.rest();
    const { shadow } = this.sunLight;
    this.sunLight.castShadow = !this.isSoftwareGl && q.shadow > 0;
    if (q.shadow && shadow.mapSize.x !== q.shadow) {
      shadow.mapSize.set(q.shadow, q.shadow);
      shadow.map?.dispose();
      shadow.map = null;
    }
  }

  /** En automático, mide la fluidez mientras se juega y ajusta el nivel. */
  private watchFrameRate(rawDt: number) {
    // Una pausa larga es cambio de pestaña o carga, no lentitud.
    if (this.isSoftwareGl || this.qualityChoice !== 'auto' || this.screen !== 'playing' || this.traveling || rawDt > 0.5) return;
    this.frames++;
    this.framesTime += rawDt;
    if (this.framesTime < JUDGE_EVERY) return;
    if (this.autoQuality.judge(this.frames / this.framesTime)) {
      this.applyQuality();
      try { localStorage.setItem(STORAGE_AUTO_KEY, this.autoQuality.level); } catch { /* sin almacenamiento */ }
      this.framesTime = -1.5; // Al cambiar de nivel hay un tirón que no cuenta.
    } else this.framesTime = 0;
    this.frames = 0;
  }

  /** Cambia el mundo entero por el de otro barrio. Los personajes y lo que se lleva encima siguen igual. */
  private openDistrict(id: DistrictId): Promise<void> {
    this.left.set(this.district.id, { barricades: this.placedBarricades, turrets: this.placedTurrets, traps: this.traps });
    for (const o of [...this.placedBarricades, ...this.placedTurrets, ...this.traps]) this.scene.remove(o.mesh);
    this.placedBarricades = [];
    this.placedTurrets = [];
    this.traps = [];
    this.clearDynamicEntities();
    this.clearDynamicEvent();
    this.clearStreet();
    for (const sc of this.smokeClouds) this.scene.remove(sc.group);
    this.smokeClouds = [];
    this.callouts = [];
    this.talk = null;
    this.grabEnemy = null;
    this.endFinish();
    this.dropAct();
    this.bandageUntil = 0;
    this.activeZipline = null;
    this.cabinUp = {};
    this.hold = null;

    this.unsettle();
    this.refuge?.dispose();
    this.refuge = null;
    this.bonfires?.dispose();
    this.bonfires = null;
    this.floorMeshes = [];
    this.city?.dispose();
    this.city = null;
    this.traffic?.dispose();
    this.traffic = null;
    this.world.groundMat.map?.dispose();
    this.world.groundMat.normalMap?.dispose();
    this.world.group.removeFromParent();
    this.world.dispose();

    this.district = DISTRICTS[id];
    this.world = buildBogotaWorld(this.textures, this.district);
    this.ground.dispose();
    this.ground = wetGround(this.world.groundMat, !!this.district.look.ground);
    this.scene.add(this.world.group);
    this.world.turretGroup.visible = this.shelter.turretBuilt;
    this.world.floodlight.intensity = 18 + this.shelter.floodlightLevel * 10;

    const back = this.left.get(id);
    if (back) {
      this.placedBarricades = back.barricades;
      this.placedTurrets = back.turrets;
      this.traps = back.traps;
      for (const o of [...back.barricades, ...back.turrets, ...back.traps]) this.scene.add(o.mesh);
    }
    this.rebuildActiveObstacles();
    this.resetWorldEntities();
    return this.dressDistrict();
  }

  /** Deja a quien juega y a Mateo parados en un punto, mirando hacia `camYaw`. */
  private placeAt(x: number, y: number, z: number, camYaw: number) {
    this.px = x;
    this.py = this.floorY = this.airPeakY = this.camBaseY = y;
    this.pz = z;
    this.vy = 0;
    this.vaultTimer = this.dodgeTimer = this.slideTimer = this.wallRunTimer = this.jumpWind = this.landTimer = 0;
    this.camYaw = camYaw;
    this.pYaw = camYaw + Math.PI;
    const beside = resolveCircleAABB(x + Math.cos(camYaw) * 1.5, z - Math.sin(camYaw) * 1.5, y, 0.44, this.activeObstacles);
    this.allyAway = this.allyMode === 'guard' && this.district.id !== 'centro';
    if (this.allyMode === 'guard') return this.postAlly();
    this.allyX = beside.x;
    this.allyZ = beside.z;
    this.allyY = y;
  }

  /** Mateo en su puesto: junto al portón, o a la entrada del barrio. */
  private postAlly() {
    this.allyPerch = 0;
    const g = this.district.guard;
    this.allyX = g.x;
    this.allyZ = g.z;
    this.allyY = this.nav.floor(g.x, g.z);
    this.allyBeat = this.allyBeatTimer = 0;
  }

  /** `led`: lo decidió quien lleva la partida. */
  private async travel(p: Passage, led = false) {
    if (this.traveling) return;
    if (!led) {
      if (this.phase === 'horde') {
        this.showBanner('La horda está en el portón: termina de defender el refugio');
        return;
      }
      if (this.guest) {
        this.send({ t: 'go', to: p.to });
        this.showBanner(`Le avisaste a ${this.mate?.name}: acérquense los dos al paso`);
        return;
      }
      if (this.mateHere && Math.hypot(this.mate!.now!.x - this.px, this.mate!.now!.z - this.pz) > 9) {
        this.showBanner(`Viajan juntos: espera a ${this.mate!.name}`);
        return;
      }
      if (this.mate?.now?.down) {
        this.showBanner(`Primero levanta a ${this.mate.name}`);
        return;
      }
      this.send({ t: 'travel', to: p.to });
    }
    const target = DISTRICTS[p.to];
    const gate = target.passages.find((q) => q.to === this.district.id)!;
    const arrive = gate.arrive;
    this.traveling = true;
    this.handleBlur();
    this.curtain.textContent = `Camino a ${target.name}…`;
    this.curtain.style.opacity = '1';
    gameAudio.doorCreak(true);
    await new Promise((r) => setTimeout(r, 380));
    // Volver al título o reiniciar durante el fundido cancela el viaje.
    if (!this.disposed && this.traveling) {
      const dressed = this.openDistrict(p.to);
      const world = this.world;
      this.placeAt(arrive.x, gate.y ?? 0, arrive.z, arrive.camYaw);
      if (this.guest) this.stepAside();
      await dressed;
      if (!this.disposed && world === this.world) {
        this.benchGoal = null;
        this.setAllyCallout(this.allyAway ? 'Yo cuido el refugio. Si me necesitas, llámame.' : this.allyMode === 'guard' ? 'Todo tranquilo por aquí.' : p.to === 'centro' ? 'De vuelta en casa.' : p.to === 'monserrate' ? 'El teleférico hace ruido. Las gradas, no.' : p.to === 'bolivar' ? 'El cable está apagado. Toca subir a pie, o por los techos.' : 'Aquí nadie nos conoce. Despacio.');
        this.showBanner(target.name === 'Centro' ? 'Centro · El refugio queda al oriente del túnel' : `${target.name} · Aquí no llega la horda: explora con calma`);
        this.saveGameState();
      }
    }
    this.traveling = false;
    this.curtain.style.opacity = '0';
    this.emitHud();
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);
    document.addEventListener('pointerlockchange', this.handleLockChange);
    window.addEventListener('pointerdown', this.handlePointer, true);
    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    dom.addEventListener('contextmenu', this.handleContextMenu);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleBlur = () => {
    this.keys.clear();
    this.mouseDownLeft = false;
    this.mouseDownRight = false;
    this.isDraggingLook = false;
    this.isGuarding = false;
    this.isAiming = false;
    this.listenMode = false;
  };

  private get mouseLocked() {
    return document.pointerLockElement === this.renderer.domElement;
  }

  // Tras dos rechazos (por ejemplo, un iframe sin permiso) se vuelve a girar arrastrando.
  private get canLockMouse() {
    return 'requestPointerLock' in this.renderer.domElement && this.lockFailures < 2;
  }

  private async lockMouse(): Promise<void> {
    if (this.mouseLocked || !this.canLockMouse) return;
    try {
      await this.renderer.domElement.requestPointerLock();
      this.lockFailures = 0;
    } catch {
      // Chrome rechaza la captura durante un segundo después de Esc; eso no cuenta como fallo.
      if (performance.now() - this.lockLostAt > 1600) this.lockFailures += 1;
      this.emitHud();
    }
  }

  private handleLockChange = () => {
    const locked = this.mouseLocked;
    if (this.wasLocked && !locked && this.screen === 'playing') {
      this.lockLostAt = performance.now();
      this.handleBlur();
      this.setScreen('paused');
    }
    this.wasLocked = locked;
    this.emitHud();
  };

  public setMouseSensitivity(value: number) {
    this.mouseSensitivity = THREE.MathUtils.clamp(value, 0.2, 3);
    try {
      localStorage.setItem(STORAGE_SENS_KEY, String(this.mouseSensitivity));
    } catch {
      // ignore storage errors
    }
    this.emitHud();
  }

  private turnView(dx: number, dy: number, radPerPx: number) {
    // Con zoom la vista gira más despacio, para que la mira recorra lo mismo en pantalla.
    const k = radPerPx * this.mouseSensitivity * Math.min(1, this.camera.fov / BASE_FOV);
    this.camYaw -= dx * k;
    this.camPitch = clampPitch(this.camPitch + dy * k);
  }

  /** Sacude la cámara y, si se puede, el celular o el mando. */
  private jolt(power: number) {
    this.trauma = Math.min(1, this.trauma + power);
    this.buzz(power);
  }

  private buzz(power: number) {
    if (!this.vibration) return;
    const ms = Math.round(16 + power * 110);
    const pad = this.padOn ? firstPad() : null;
    if (pad) void pad.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms * 1.6, strongMagnitude: Math.min(1, power * 1.5), weakMagnitude: Math.min(1, 0.15 + power * 1.8) }).catch(() => {});
    else if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms);
  }

  public setVibration(on: boolean) {
    this.vibration = on;
    try {
      localStorage.setItem(STORAGE_VIBRATION_KEY, on ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    this.buzz(0.5);
    this.emitHud();
  }

  /** Lee el mando en cada cuadro, también en los menús. */
  private pollPad(dt: number) {
    const pad = firstPad();
    if (!pad) {
      if (this.padOn) this.usePad(false);
      return;
    }
    const b = this.padButtons;
    b.read(pad.buttons);
    const left = stick(pad.axes[0], pad.axes[1]);
    const right = stick(pad.axes[2], pad.axes[3], 0.14);
    if (b.any || left.len > 0.3 || right.len > 0.3) this.usePad(true);
    if (!this.padOn) return;
    const P = PAD;

    if (this.screen !== 'playing') {
      for (const code of this.padKeys.values()) this.releaseKey(code);
      this.padKeys.clear();
      if (this.padMoved) this.setVirtualMove(0, 0);
      this.padMoved = false;
      // Flechas o palanca: un paso y, si se sostiene, se repite.
      const dx = b.held(P.RIGHT) || left.x > 0.6 ? 1 : b.held(P.LEFT) || left.x < -0.6 ? -1 : 0;
      const dy = dx ? 0 : b.held(P.DOWN) || left.y > 0.6 ? 1 : b.held(P.UP) || left.y < -0.6 ? -1 : 0;
      this.padRepeat = dx || dy ? this.padRepeat - dt : 0;
      if ((dx || dy) && this.padRepeat <= 0) {
        menuMove(dx, dy);
        this.padRepeat = this.padHeld ? 0.11 : 0.38;
        this.padHeld = true;
      } else if (!dx && !dy) this.padHeld = false;
      if (b.hit(P.A)) menuPress();
      else if (b.hit(P.B)) menuBack();
      else if (b.hit(P.START) && this.screen === 'paused') this.setScreen('playing');
      else if (b.hit(P.BACK) && this.screen === 'crafting') this.setScreen('playing');
      return;
    }

    if (left.len > 0 || this.padMoved) {
      if (b.hit(P.L3) && !b.held(P.LB)) this.padSprint = !this.padSprint;
      if (left.len < 0.4) this.padSprint = false;
      this.setVirtualMove(left.x, -left.y, this.padSprint);
      this.padMoved = left.len > 0;
    }
    // Más rápido al llevar la palanca a fondo, fino cerca del centro.
    if (right.len > 0) this.turnView(right.x * right.len * dt, right.y * right.len * 0.65 * dt, 3);

    for (const [button, code] of this.padKeys) {
      if (b.held(button)) continue;
      this.releaseKey(code);
      this.padKeys.delete(button);
    }
    const press = (button: number, code: string) => {
      if (!b.hit(button)) return;
      this.pressKey(code);
      this.padKeys.set(button, code);
    };
    if (b.hit(P.RT) && this.down <= 0) {
      if (this.grabEnemy) this.struggleGrabEscape();
      else if (this.buildMode) this.confirmBuildPlacement();
      else this.tryPrimaryAttack();
    }
    if (b.hit(P.LT)) this.setVirtualAim(true);
    else if (b.up(P.LT)) {
      this.isAiming = this.isGuarding = false;
      this.emitHud();
    }
    if (b.held(P.LB)) {
      press(P.A, 'KeyX');
      press(P.B, 'KeyY');
      press(P.X, 'KeyT');
      press(P.Y, 'KeyG');
      press(P.UP, 'KeyZ');
      press(P.DOWN, 'KeyU');
      press(P.LEFT, 'KeyB');
      press(P.RIGHT, 'KeyN');
      press(P.RB, 'KeyI');
      press(P.L3, 'KeyV');
    } else {
      press(P.A, 'Space');
      press(P.B, this.buildMode ? 'KeyB' : 'KeyC');
      press(P.X, 'KeyR');
      press(P.RB, 'KeyQ');
      press(P.UP, 'KeyH');
      press(P.DOWN, 'KeyK');
      if (b.hit(P.Y) && (this.down > 0 || this.grabEnemy || this.buildMode || !this.tryExecutionOrStealth())) press(P.Y, 'KeyE');
      const turn = b.hit(P.RIGHT) ? 1 : b.hit(P.LEFT) ? -1 : 0;
      if (turn && this.buildMode) {
        const pieces = ['barricade', 'trap', 'turret'] as const;
        this.selectBuildPiece(pieces[(pieces.indexOf(this.buildPiece) + turn + 3) % 3]);
      } else if (turn && this.down <= 0) {
        const worn = [this.loadout.golpe, this.loadout.corta, this.loadout.larga];
        this.selectWeapon(worn[(worn.indexOf(this.weapon) + turn + 3) % 3]);
      }
    }
    press(P.R3, 'KeyL');
    if (b.hit(P.BACK)) this.pressKey('Tab');
    else if (b.hit(P.START)) this.pressKey('Escape');
  }

  /** Cambia los avisos entre teclas y botones según lo último que se tocó. */
  private usePad(on: boolean) {
    if (on === this.padOn) return;
    this.padOn = on;
    this.padSprint = false;
    if (!on) {
      for (const code of this.padKeys.values()) this.releaseKey(code);
      this.padKeys.clear();
      if (this.padMoved) this.setVirtualMove(0, 0);
      this.padMoved = this.isAiming = this.isGuarding = false;
    }
    document.documentElement.classList.toggle('pad', on);
    this.emitHud();
  }

  private handlePointer = () => this.usePad(false);

  private handleVisibility = () => {
    if (document.hidden) this.handleBlur();
  };


  private handleContextMenu = (e: MouseEvent) => e.preventDefault();
  private handleContextLost = (e: Event) => e.preventDefault();

  private handleMouseDown = (e: MouseEvent) => {
    gameAudio.unlock();
    if (this.screen !== 'playing') return;
    if (!this.mouseLocked && this.canLockMouse) {
      void this.lockMouse();
      return;
    }
    if (this.down > 0) return;
    if (e.button === 1) {
      e.preventDefault();
      this.shoulderSide = this.shoulderSide === 1 ? -1 : 1;
    } else if (e.button === 0) {
      this.mouseDownLeft = true;
      this.isDraggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      if (this.buildMode) this.confirmBuildPlacement();
      else this.tryPrimaryAttack();
    } else if (e.button === 2) {
      this.mouseDownRight = true;
      if (WEAPON_META[this.weapon].isMelee) {
        this.isGuarding = true;
        this.tryParry();
      } else {
        this.isAiming = true;
      }
    }
  };

  private handleMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      this.mouseDownLeft = false;
      this.isDraggingLook = false;
    } else if (e.button === 2) {
      this.mouseDownRight = false;
      this.isAiming = false;
      this.isGuarding = false;
    }
  };

  private handleMouseMove = (e: MouseEvent) => {
    if (this.screen !== 'playing') return;
    const dx = this.mouseLocked ? e.movementX : this.isDraggingLook ? e.clientX - this.lastPointerX : 0;
    const dy = this.mouseLocked ? e.movementY : this.isDraggingLook ? e.clientY - this.lastPointerY : 0;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    if (Math.abs(dx) + Math.abs(dy) > 3) this.usePad(false);
    if (dx !== 0 || dy !== 0) this.turnView(dx, dy, this.mouseLocked ? 0.0022 : 0.0048);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    gameAudio.unlock();
    // Escribiendo el nombre o el código de la sala no se juega.
    if (e.target instanceof HTMLInputElement && e.target.type !== 'range') return;
    const code = e.code;
    // Los que se fabrican para el mando no cuentan como teclado.
    if (e.isTrusted) this.usePad(false);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) {
      if (this.screen === 'playing' || this.screen === 'crafting' || this.screen === 'title') {
        e.preventDefault();
      }
    }

    this.pressKey(code);
  };

  private pressKey(code: string) {
    if (this.screen === 'title' && !this.room && this.ready >= 1 && (code === 'Enter' || code === 'Space')) {
      if (this.hasSavedGame) this.continueSavedGame();
      else this.startGame();
      return;
    }

    if (code === 'KeyM') {
      gameAudio.setMuted(!gameAudio.isMuted());
      this.emitHud();
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      // El Esc que soltó el ratón ya puso la pausa.
      if (performance.now() - this.lockLostAt < 300) return;
      if (this.buildMode) {
        this.buildMode = false;
        this.buildGhost.visible = false;
        this.emitHud();
        return;
      }
      if (this.screen === 'playing') this.setScreen('paused');
      else if (this.screen === 'crafting' || this.screen === 'skills' || this.screen === 'journal' || this.screen === 'wardrobe') {
        this.setScreen('playing');
      } else if (this.screen === 'paused') this.setScreen('playing');
      return;
    }

    if (code === 'Tab') {
      if (this.screen === 'playing') this.setScreen('crafting');
      else if (this.screen === 'crafting' || this.screen === 'skills' || this.screen === 'journal' || this.screen === 'wardrobe') {
        this.setScreen('playing');
      }
      return;
    }

    if (code === 'KeyO') {
      if (this.screen === 'playing') this.setScreen('skills');
      else if (this.screen === 'skills') this.setScreen('playing');
      return;
    }

    if (code === 'KeyJ') {
      if (this.screen === 'playing') this.setScreen('journal');
      else if (this.screen === 'journal') this.setScreen('playing');
      return;
    }

    if (code === 'KeyB' && this.screen === 'playing') {
      this.toggleBuildMode();
      return;
    }

    if (this.screen !== 'playing') return;

    const firstPress = !this.keys.has(code);
    this.keys.add(code);
    if (!firstPress) return;
    if (code === 'KeyK') {
      if (this.mate) this.pointOut();
      else this.toggleAllyMode();
      return;
    }
    if (this.down > 0) return;

    if (this.grabEnemy && (code === 'Space' || code === 'KeyE' || code === 'KeyF')) {
      this.struggleGrabEscape();
      return;
    }

    if (this.buildMode) {
      if (code === 'Digit1') this.selectBuildPiece('barricade');
      else if (code === 'Digit2') this.selectBuildPiece('trap');
      else if (code === 'Digit3') this.selectBuildPiece('turret');
      else if (code === 'KeyE' || code === 'Enter') this.confirmBuildPlacement();
      return;
    }

    if (code === 'KeyC' || code === 'ControlLeft') {
      if (this.isSprinting && this.slideTimer <= 0 && this.stamina >= 15) {
        this.startSlide();
      } else {
        this.isCrouching = !this.isCrouching;
      }
      this.emitHud();
    } else if (code === 'KeyL') {
      this.listenMode = !this.listenMode;
      this.emitHud();
    } else if (code === 'KeyZ') {
      this.toggleFlashlight();
    } else if (code === 'Digit1') {
      this.selectWeapon(this.loadout.golpe);
    } else if (code === 'Digit2') {
      this.selectWeapon(this.loadout.corta);
    } else if (code === 'Digit3') {
      this.selectWeapon(this.loadout.larga);
    } else if (code === 'Space') {
      this.jumpBuffer = 0.14;
    } else if (code === 'KeyQ') {
      this.tryDodge();
    } else if (code === 'KeyR') {
      if (isRangedWeapon(this.weapon)) {
        this.startReload();
      } else {
        this.isGuarding = true;
        this.tryParry();
      }
    } else if (code === 'KeyE') {
      this.tryInteract();
    } else if (code === 'KeyF') {
      if (!this.tryExecutionOrStealth()) {
        this.isAiming = !this.isAiming;
        this.emitHud();
      }
    } else if (code === 'KeyH') {
      this.useBandage();
    } else if (code === 'KeyG') {
      this.throwProjectile('molotov');
    } else if (code === 'KeyT') {
      this.throwProjectile('brick');
    } else if (code === 'KeyY') {
      this.throwProjectile('bottle');
    } else if (code === 'KeyX') {
      this.throwProjectile('smoke');
    } else if (code === 'KeyI') {
      this.throwProjectile('spore');
    } else if (code === 'KeyU') {
      this.repairActiveMelee();
    } else if (code === 'KeyV') {
      this.placeTrap();
    } else if (code === 'Enter' && this.guide) {
      this.skipGuide();
    } else if (code === 'KeyN' && this.phase === 'explore') {
      this.triggerHordeWave();
    }
  }

  private handleKeyUp = (e: KeyboardEvent) => this.releaseKey(e.code);

  private releaseKey(code: string) {
    this.keys.delete(code);
    if (code === 'KeyR' && !this.mouseDownRight) this.isGuarding = false;
  }

  // === Public API ===

  public toggleListenMode() {
    this.listenMode = !this.listenMode;
    this.showBanner(this.listenMode ? 'Modo escucha activo' : 'Modo escucha desactivado');
    this.emitHud();
  }

  public unlockSkill(skillId: SkillId): string {
    const def = SKILL_TREE.find((s) => s.id === skillId);
    if (!def) return 'Habilidad inválida.';
    if (this.unlockedSkills.includes(skillId)) return 'Habilidad ya desbloqueada.';
    if (!this.workbench()) return 'Las habilidades se aprenden en una mesa de trabajo o en el refugio.';
    if (this.skillPoints < def.cost) return 'Puntos de habilidad (PH) insuficientes.';
    this.skillPoints -= def.cost;
    this.unlockedSkills = [...this.unlockedSkills, skillId];
    if (skillId === 'combat_posture') {
      this.maxStamina = 130;
      this.maxPosture = 130;
      this.stamina = this.maxStamina;
      this.posture = this.maxPosture;
    }
    try {
      // Lo que se aprende en la partida de otro se queda en esa partida.
      if (!this.guest) localStorage.setItem(STORAGE_SKILLS_KEY, JSON.stringify({ unlockedSkills: this.unlockedSkills, skillPoints: this.skillPoints }));
    } catch {
      // ignore
    }
    gameAudio.skillUnlock();
    this.showBanner(`Habilidad desbloqueada: ${def.name}`);
    this.emitHud();
    return `Desbloqueada: ${def.name}`;
  }

  public toggleAllyMode() {
    // Con alguien más al lado, Mateo cuida el refugio y el botón sirve para señalar.
    if (this.mate) return this.pointOut();
    this.allyMode = this.allyMode === 'follow' ? 'guard' : 'follow';
    if (this.allyMode === 'follow') {
      if (this.allyAway) this.postAlly();
      this.allyAway = false;
      this.mateoRadio('Voy para allá.');
    } else {
      this.allyBeat = this.allyBeatTimer = 0;
      this.mateoRadio(this.district.id === 'centro' ? 'Vuelvo al portón.' : 'Me devuelvo a cuidar el refugio.');
    }
    this.emitHud();
  }

  public repairActiveMelee() {
    const gate = this.atGate();
    if (gate && this.shelter[gate.hp] < this.shelter.maxIntegrity) {
      const was = this.shelter;
      const fix = repairGate(this.inventory, this.shelter, gate);
      if (fix.ok) {
        const wasDown = this.shelter[gate.hp] <= 0;
        this.inventory = fix.inventory;
        // Vuelve a su sitio abierto: así no atrapa a nadie al levantarse.
        this.shelter = wasDown ? { ...fix.shelter, [gate.shut]: false } : fix.shelter;
        this.rebuildActiveObstacles();
        gameAudio.placeBuild();
        this.pYaw = gate.nx ? (this.px < gate.x ? Math.PI / 2 : -Math.PI / 2) : this.pz > gate.z ? Math.PI : 0;
        this.tellShelter(was);
        this.startAct('reparar', 1.3, 1, null);
        this.spawnBurst(gate.nx ? gate.x : this.px, 1.2, gate.nx ? this.pz : gate.z, 0xd0a060, 10, 3);
      }
      this.showBanner(fix.message);
      this.emitHud();
      return;
    }
    if (!this.workbench()) {
      this.showBanner('Las armas se reparan en una mesa de trabajo o en el refugio');
      return;
    }
    const target = isMeleeWeapon(this.weapon) ? this.weapon : 'machete';
    const res = repairMeleeDurability(this.inventory, target, this.unlockedSkills.includes('eng_repair'));
    this.inventory = res.inventory;
    if (res.ok) {
      gameAudio.rebarClang();
      this.spawnBurst(this.px, this.py + 1.15, this.pz, 0xffd26a, 10, 3.6);
    }
    this.showBanner(res.message);
    this.emitHud();
  }

  public setVirtualMove(x: number, y: number, sprint = false) {
    this.virtualSprint = sprint;
    this.virtualMoveX = Math.max(-1, Math.min(1, x));
    this.virtualMoveY = Math.max(-1, Math.min(1, y));
  }

  public addVirtualLook(dx: number, dy: number) {
    this.turnView(dx, dy, 0.0065);
  }

  /** Apuntar desde la pantalla; con un arma de golpe, cubrirse. */
  public setVirtualAim(on: boolean) {
    if (this.screen !== 'playing' || this.down > 0) return;
    const melee = WEAPON_META[this.weapon].isMelee;
    this.isAiming = on && !melee;
    this.isGuarding = on && melee;
    if (this.isGuarding) this.tryParry();
    this.emitHud();
  }

  public triggerMobileAction(action: MobileActionType) {
    gameAudio.unlock();
    if (this.screen !== 'playing' || this.down > 0) return;
    if (this.grabEnemy) {
      this.struggleGrabEscape();
      return;
    }
    if (action === 'attack') {
      if (this.buildMode) this.confirmBuildPlacement();
      else this.tryPrimaryAttack();
    } else if (action === 'dodge') this.tryDodge();
    else if (action === 'crouch') {
      this.isCrouching = !this.isCrouching;
      this.emitHud();
    } else if (action === 'jump') this.jumpBuffer = 0.14;
    else if (action === 'interact') this.tryInteract();
    else if (action === 'execute') this.tryExecutionOrStealth();
    else if (action === 'reload') this.startReload();
    else if (action === 'repair') this.repairActiveMelee();
    else if (action === 'trap') this.placeTrap();
    else this.throwProjectile(action);
  }

  /** Lo que dice por radio: también se lee arriba, porque puede estar lejos. */
  private mateoRadio(text: string) {
    this.setAllyCallout(text);
    gameAudio.radioChime();
    this.showBanner(`Mateo por radio: ${text}`);
    if (!this.guest) this.send({ t: 'mateo', text });
  }

  private setAllyCallout(text: string) {
    this.allyCallout = text;
    this.allyCalloutTimer = 3.2;
  }

  /** El avance es de los dos: cada quien lo cuenta en su juego y recibe su parte. */
  private advanceRadioMission(missionId: string, amount = 1, told = false) {
    if (this.radioMission.completed || this.radioMission.id !== missionId) return;
    if (!told) this.send({ t: 'radio', id: missionId, n: amount });
    this.radioMission.progress = Math.min(this.radioMission.goal, this.radioMission.progress + amount);
    if (this.radioMission.progress >= this.radioMission.goal) {
      this.radioMission.completed = true;
      this.radioMissionsDone += 1;
      gameAudio.radioChime();
      if (missionId === 'loot_farmacia') {
        this.skillPoints += 1;
        this.inventory.bandages += 2;
        this.score += 220;
      } else if (missionId === 'tactical_kills') {
        this.skillPoints += 1;
        this.inventory.pistolAmmo += 6;
        this.score += 260;
      } else if (missionId === 'use_distraction') {
        this.skillPoints += 1;
        this.inventory.bottles += 2;
        this.inventory.smokeGrenades += 1;
      } else if (missionId === 'visit_tunnel') {
        this.skillPoints += 1;
        this.inventory.scrap += 3;
        this.score += 250;
      } else if (missionId === 'reach_monserrate') {
        this.skillPoints += 2;
        this.inventory.shotgunAmmo += 4;
        this.score += 400;
      } else if (missionId === 'reach_lourdes') {
        this.skillPoints += 2;
        this.inventory.pistolAmmo += 8;
        this.score += 400;
      }
      this.showBanner(`Radio completada: ${this.radioMission.title} · ${this.radioMission.rewardText}`);
      // Cycle to next Bogotá radio mission after completion
      this.radioMissionIndex += 1;
      this.radioMission = createRadioMission(this.radioMissionIndex);
      this.setAllyCallout('Buen trabajo. Siguiente transmisión activa.');
      this.saveBestRecords();
    }
  }

  public toggleBuildMode() {
    this.buildMode = !this.buildMode;
    this.buildGhost.visible = this.buildMode;
    if (this.buildMode) {
      this.isAiming = false;
      this.isGuarding = false;
      this.showBanner('Modo construcción activo · [1-3] Elegir · [Clic/E] Colocar');
    } else {
      this.showBanner('Modo construcción cerrado');
    }
    this.emitHud();
  }

  public selectBuildPiece(piece: BuildPieceId) {
    this.buildPiece = piece;
    this.emitHud();
  }

  public triggerLightningNow() {
    this.lightningFlash = 1.0;
    gameAudio.thunder();
    this.emitHud();
  }

  public confirmBuildPlacement() {
    if (!this.buildMode || !this.buildValid) {
      if (this.buildMode) this.showBanner('Espacio bloqueado · Muévete a zona despejada');
      return;
    }
    const { x, y, z } = this.buildTarget;
    if (this.buildPiece === 'barricade') {
      if (this.inventory.barricadeKits <= 0) {
        this.showBanner('Sin kits de barricada · Se hacen en una mesa de trabajo');
        return;
      }
      this.inventory.barricadeKits -= 1;
      this.putBuild({ kind: 'barricade', x, y, z });
      this.showBanner('Barricada móvil desplegada');
    } else if (this.buildPiece === 'trap') {
      this.placeTrapAt(x, y, z);
    } else if (this.buildPiece === 'turret') {
      if (this.inventory.turretKits <= 0) {
        this.showBanner('Sin kits de torreta · Se hacen en una mesa de trabajo');
        return;
      }
      this.inventory.turretKits -= 1;
      this.putBuild({ kind: 'turret', x, y, z });
      this.showBanner('Torreta portátil desplegada');
    }
    this.emitHud();
  }

  /** Levanta una defensa. `told`: la puso el otro o ya estaba. */
  private putBuild({ kind, x, y, z }: Build, told = false, quiet = false) {
    if (!told) this.send({ t: 'build', b: { kind, x, y, z } });
    if (!quiet) gameAudio.placeBuild();
    if (kind === 'barricade') {
      const g = new THREE.Group();
      const bagMat = new THREE.MeshStandardMaterial({ color: 0x9c8b68, roughness: 0.94 });
      for (let row = 0; row < 2; row++) {
        for (let i = -1; i <= 1; i++) {
          const bag = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.44, 0.92), bagMat);
          bag.position.set(i * 0.82, 0.24 + row * 0.42, (row % 2) * 0.05);
          bag.castShadow = true;
          bag.receiveShadow = true;
          g.add(bag);
        }
      }
      g.position.set(x, y, z);
      this.scene.add(g);
      const ob: BoxObstacle = {
        id: `player_bar_${Date.now()}_${Math.random()}`,
        x,
        z,
        y,
        w: 2.6,
        d: 1.05,
        h: 1.05,
        kind: 'barricade',
        vaultable: true,
      };
      this.placedBarricades.push({ x, y, z, mesh: g, obstacle: ob });
      this.rebuildActiveObstacles();
      if (!quiet) this.spawnBurst(x, y + 0.45, z, 0xd9a63b, 10, 2.8);
    } else if (kind === 'turret') {
      const g = new THREE.Group();
      const tripod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.48, 0.85, 8),
        new THREE.MeshStandardMaterial({ color: 0x3b352c, roughness: 0.8 })
      );
      tripod.position.y = 0.42;
      const head = new THREE.Group();
      head.position.y = 1.0;
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.28, 0.58),
        new THREE.MeshStandardMaterial({ color: 0x4b5349, metalness: 0.65, roughness: 0.4 })
      );
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.8, 8),
        new THREE.MeshStandardMaterial({ color: 0x1d2022, metalness: 0.85, roughness: 0.25 })
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.03, -0.5);
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffa638 }));
      lens.position.set(0.18, 0.06, -0.28);
      head.add(body, barrel, lens);
      g.add(tripod, head);
      g.position.set(x, y, z);
      this.scene.add(g);
      this.placedTurrets.push({ x, y, z, mesh: g, head, cooldown: 0.25 });
      if (!quiet) this.spawnBurst(x, y + 0.8, z, 0x7ca37a, 12, 3.0);
    } else {
      const g = new THREE.Group();
      const plate = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.72, 0.1, 10),
        new THREE.MeshStandardMaterial({ color: 0x3b3d3b, metalness: 0.7, roughness: 0.45 })
      );
      plate.position.y = 0.05;
      g.add(plate);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const spike = new THREE.Mesh(
          new THREE.ConeGeometry(0.055, 0.28, 5),
          new THREE.MeshStandardMaterial({ color: 0xc2c5c8, metalness: 0.85, roughness: 0.28 })
        );
        spike.position.set(Math.cos(a) * 0.36, 0.18, Math.sin(a) * 0.36);
        g.add(spike);
      }
      g.position.set(x, y, z);
      this.scene.add(g);
      this.traps.push({ x, y, z, mesh: g, triggered: false });
    }
  }

  /** El portón, o la otra entrada, está de pie y cerrado. */
  private gateBlocks(g: Gate = GATES[0]) {
    return this.district.id === 'centro' && this.shelter[g.shut] && this.shelter[g.hp] > 0;
  }

  /** La entrada que se tiene al frente. */
  private atGate(): Gate | null {
    if (this.district.id !== 'centro' || this.py >= 1.5) return null;
    return GATES.find((g) => {
      const [along, across] = g.nx ? [this.pz - g.z, this.px - g.x] : [this.px - g.x, this.pz - g.z];
      return Math.abs(along) < g.half + (g.nx ? 0.5 : 0) && Math.abs(across) < 2.4;
    }) ?? null;
  }

  private toggleGate(g: Gate) {
    const fem = g.id === 'callejon' ? 'a' : 'o';
    if (this.shelter[g.hp] <= 0) {
      this.showBanner(`${g.name}: derribad${fem} · Repara con [U]`);
      return;
    }
    const inTheWay = (x: number, z: number) => {
      const [along, across] = g.nx ? [z - g.z, x - g.x] : [x - g.x, z - g.z];
      return Math.abs(along) < g.half + 0.2 && Math.abs(across) < 0.7;
    };
    if (!this.shelter[g.shut] && (inTheWay(this.px, this.pz) || (this.mateHere && inTheWay(this.mate!.now!.x, this.mate!.now!.z)) || this.enemies.some((e) => e.state !== 'dead' && inTheWay(e.x, e.z)))) {
      this.showBanner('Hay alguien en medio de la entrada');
      return;
    }
    const was = this.shelter;
    this.shelter = { ...this.shelter, [g.shut]: !this.shelter[g.shut] };
    this.tellShelter(was);
    gameAudio.doorCreak(!this.shelter[g.shut]);
    this.rebuildActiveObstacles();
    this.showBanner(`${g.name} ${this.shelter[g.shut] ? 'cerrad' : 'abiert'}${fem}`);
    this.emitHud();
  }

  private hitGate(e: EnemyEntity, g: Gate) {
    if (!this.gateBlocks(g)) return;
    // Con dos entradas que cuidar, cada una aguanta más.
    const soft = this.goal && twoGates(this.goal.kind) ? 0.6 : 1;
    this.shelter[g.hp] = Math.max(0, this.shelter[g.hp] - GATE_DAMAGE[e.type] * soft);
    this.spawnBurst(g.nx ? g.x : e.x, 1.2, g.nx ? e.z : g.z, 0xb08a52, 7, 2.5);
    gameAudio.from(e, (a) => { a.meleeHit(e.type === 'bruto' || e.type === 'jefe'); a.rebarClang(); }, 2.5);
    this.gateShake[g.id] = 1;
    const left = this.shelter[g.hp];
    if (left > 0) {
      // El callejón queda a la vuelta: avisa aunque estés en el portón.
      if (this.allyMode === 'guard' && this.gateCallTimer <= 0 && Math.hypot(this.px - g.x, this.pz - g.z) > (g.nx ? 8 : 22)) {
        this.gateCallTimer = 12;
        this.mateoRadio(left < this.shelter.maxIntegrity * 0.4 ? `¡${g.nx ? 'La puerta del callejón' : 'El portón'} no aguanta más, vuelve ya!` : `¡Están golpeando ${g.the}!`);
      }
      return;
    }
    this.rebuildActiveObstacles();
    this.jolt(0.4);
    this.showBanner(`¡Derribaron ${g.the}! Repara con [U]`);
    this.emitHud();
  }

  /** Quiere entrar y todo está cerrado: la entrada que golpea. Con una abierta, por ahí se mete. */
  private besieges(e: EnemyEntity): Gate | null {
    if (!GATES.every((g) => this.gateBlocks(g)) || inYard(e.x, e.z)) return null;
    if (e.type === 'saqueador' && !e.disarmed && !e.prey.inSmoke && this.raiderSeesPlayer(e)) return null;
    if (e.prey.foe) return null;
    const g = gateFor(GATES, e);
    const dg = Math.hypot(e.x - g.x, e.z - g.z);
    const p = e.prey;
    const dp = Math.hypot(p.x - e.x, p.z - e.z);
    return inYard(p.x, p.z, p.y > 1 ? 0.8 : 0) || (e.fromWave && dg < dp - 2 && dp > 8) ? g : null;
  }

  private playerInYard() {
    return inYard(this.px, this.pz, this.py > 1 ? 0.8 : 0);
  }

  /** Mateo va hasta el postigo y lo cruza hacia adentro (1) o hacia afuera (-1). */
  private passWicket(dt: number, dir: 1 | -1) {
    const step = 4.8 * dt;
    const atDoor = Math.abs(this.allyX - SHELTER_GATE.x) < 0.6 && Math.abs(this.allyZ - SHELTER_GATE.z) < 1.4;
    if (atDoor) {
      this.allyZ += dir * step;
      this.allyYaw = dir > 0 ? 0 : Math.PI;
    } else {
      const res = this.walkStep({ x: this.allyX, y: this.allyY, z: this.allyZ }, { x: SHELTER_GATE.x, y: 0, z: SHELTER_GATE.z - dir * 1.1 }, `postigo${dir}`, step, 0.44);
      this.allyX = res.x;
      this.allyZ = res.z;
      this.allyY = THREE.MathUtils.damp(this.allyY, res.floorY, 10, dt);
      this.allyYaw = res.yaw;
    }
    this.allyWalkPhase += dt * 9;
    this.allyRig.root.position.set(this.allyX, this.allyY, this.allyZ);
    this.allyRig.root.rotation.y = this.allyYaw;
    if (this.allyAvatar) this.poseAlly(dt, null);
  }

  private animateGate(dt: number) {
    for (const g of GATES) this.gateShake[g.id] = Math.max(0, this.gateShake[g.id] - dt * 4);
    this.world.gateLeaves.forEach((leaf, i) => {
      const g = GATES[i < 2 ? 0 : 1];
      const down = this.shelter[g.hp] <= 0;
      const side = i === 1 ? -1 : 1;
      leaf.rotation.y = THREE.MathUtils.damp(leaf.rotation.y, down || this.shelter[g.shut] ? 0 : -side * 1.62, 7, dt);
      // Derribado cae hacia adentro y queda en el piso.
      leaf.rotation.x = THREE.MathUtils.damp(leaf.rotation.x, down ? Math.PI / 2 - 0.03 : 0, 6, dt) + Math.sin(this.simTime * 60) * 0.012 * this.gateShake[g.id];
      leaf.position.y = down ? 0.09 : 0;
    });
  }

  /** Hasta dónde suben los pies sin meter la cabeza en un techo o puente. */
  private headroom() {
    return Math.max(this.floorY, ceilingAbove(this.px, this.pz, this.py, 0.44, this.activeObstacles) - 1.76);
  }

  /** Sin el portón: la mirilla deja ver y disparar desde el puesto de Mateo. */
  private throughGate: BoxObstacle[] = [];

  private rebuildActiveObstacles() {
    this.refuge?.show(this.shelter.zones, this.collected);
    const list: BoxObstacle[] = [...this.district.obstacles, ...this.district.interiors.flatMap((f) => roofObstacle(f) ?? [])];
    for (const dv of this.world.doorVisuals) {
      if (!dv.isOpen) {
        list.push({
          id: dv.def.id,
          x: dv.def.hingeX,
          z: dv.def.hingeZ + dv.def.d * 0.5,
          w: dv.def.w,
          d: dv.def.d,
          h: dv.def.h,
          kind: 'wall',
        });
      }
    }
    for (const b of this.placedBarricades) {
      list.push(b.obstacle);
    }
    if (this.district.id === 'centro') list.push(...zoneObstacles(this.shelter.zones), ...cornerObstacles(this.collected));
    list.push(...missionObstacles(this.district.id), ...storyObstacles(this.district.id));
    this.fireSpots().forEach(([x, y, z], i) => list.push({ id: `fuego_${i}`, x, y, z, w: 0.6, d: 0.6, h: 0.9, kind: 'crate' }));
    this.throughGate = this.gateBlocks() ? [...list] : list;
    for (const g of GATES) if (this.gateBlocks(g)) list.push(g.obstacle);
    this.activeObstacles = list;
    this.nav = new NavGrid(list);
    this.paths.clear();
  }

  /** Recorridos hacia una meta, compartidos por todos los que van a ella. */
  private pathTo(goal: string, x: number, y: number, z: number): FlowField {
    const cell = NavGrid.cell(x, z);
    const known = this.paths.get(goal);
    // La meta que se mueve se recalcula unas tres veces por segundo.
    if (known && (known.cell === cell || this.simTime - known.at < 0.3)) return known.field;
    const field = this.nav.field(x, y, z);
    this.paths.delete(goal);
    this.paths.set(goal, { cell, at: this.simTime, field });
    if (this.paths.size > 24) this.paths.delete(this.paths.keys().next().value!);
    return field;
  }

  /** Un paso hacia la meta: recto si se puede y, si no, rodeando lo que estorbe. Devuelve hacia dónde camina. */
  private walkStep(who: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }, goal: string, step: number, radius: number) {
    // A quien está en otro piso no se llega en línea recta, aunque por debajo haya paso.
    const direct = this.perchOf(who, to) !== null || (to.y - who.y < 1.6 && this.nav.clear(who.x, who.z, to.x, to.z));
    const p = direct ? to : this.nav.next(this.pathTo(goal, to.x, to.y, to.z), who.x, who.y, who.z) ?? to;
    const dx = p.x - who.x;
    const dz = p.z - who.z;
    const d = Math.hypot(dx, dz) || 1;
    const go = Math.min(step, d);
    const res = resolveCircleAABB(who.x + (dx / d) * go, who.z + (dz / d) * go, who.y, radius, this.activeObstacles);
    return { x: res.x, z: res.z, floorY: res.floorY, yaw: Math.atan2(dx, dz), direct };
  }

  /** Altura del bus, taxi o caja en que está subida la meta, si quien la busca ya está al borde y puede trepar. */
  private perchOf(who: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }): BoxObstacle | null {
    if (to.y < 0.6) return null;
    for (const ob of this.activeObstacles) {
      const top = (ob.y ?? 0) + ob.h;
      // Las terrazas se suben por sus escalones; a un puente se entra cuando ya se está a su altura.
      if (!ob.climbable || (ob.kind === 'terrace' && (!ob.y || who.y < top - 0.72))) continue;
      const near = (p: { x: number; z: number }, m: number) => Math.abs(p.x - ob.x) < ob.w / 2 + m && Math.abs(p.z - ob.z) < ob.d / 2 + m;
      if (Math.abs(to.y - top) < 0.3 && near(to, 0.3) && near(who, 1.2)) return ob;
    }
    return null;
  }

  /** Está al alcance de un golpe: ni al otro lado de un muro ni en otro piso. */
  private canStrike(e: EnemyEntity, p = e.prey) {
    return (
      Math.abs(p.y - e.y) < 1.6 &&
      hasLineOfSight({ x: e.x, y: e.y + 1.3, z: e.z }, { x: p.x, y: p.y + (p.crouching ? 1 : 1.3), z: p.z }, this.activeObstacles)
    );
  }

  /** Nadie ocupa el lugar de otro, y los pies siguen el suelo al subir o bajar. */
  private settleEnemy(e: EnemyEntity, dt: number) {
    const mine = e.type === 'jefe' ? 0.8 : e.type === 'bruto' ? 0.6 : 0.42;
    if (this.grabEnemy !== e) {
      for (const o of this.enemies) {
        if (o === e || o.state === 'dead' || Math.abs(o.y - e.y) > 1.5) continue;
        const room = mine + (o.type === 'jefe' ? 0.8 : o.type === 'bruto' ? 0.6 : 0.42);
        const dx = e.x - o.x;
        const dz = e.z - o.z;
        const d = Math.hypot(dx, dz);
        if (d >= room) continue;
        const push = Math.min((room - d) * 0.5, 3 * dt);
        // Encimados del todo no hay dirección: cada uno sale por un lado distinto.
        e.x += d > 0.01 ? (dx / d) * push : Math.sin(e.id) * push;
        e.z += d > 0.01 ? (dz / d) * push : Math.cos(e.id) * push;
      }
    }
    const res = resolveCircleAABB(e.x, e.z, e.y, 0.45, this.activeObstacles);
    e.x = res.x;
    e.z = res.z;
    const perch = e.state === 'chase' ? this.perchOf(e, e.prey) : null;
    const top = perch ? (perch.y ?? 0) + perch.h : 0;
    const edge = perch && {
      x: THREE.MathUtils.clamp(e.x, perch.x - perch.w / 2, perch.x + perch.w / 2),
      y: top,
      z: THREE.MathUtils.clamp(e.z, perch.z - perch.d / 2, perch.z + perch.d / 2),
    };
    // Trepa cuando ya toca la cara; antes sigue caminando.
    const climbing = edge !== null && res.floorY < top && Math.hypot(edge.x - e.x, edge.z - e.z) < 0.75;
    const floor = climbing ? top : res.floorY;
    const rise = climbing ? 1.6 : 6;
    e.climb = null;
    if (climbing && e.y < top - 0.02) {
      e.climb = { from: { x: e.x, y: perch!.y ?? 0, z: e.z }, to: edge, edge, over: false, t: GRAB + (MANTLE - GRAB) * ((e.y - (perch!.y ?? 0)) / perch!.h) };
    }
    e.y = floor > e.y ? Math.min(floor, e.y + rise * dt) : Math.max(floor, e.y - 8 * dt);
  }

  public toggleFlashlight() {
    this.flashlightOn = !this.flashlightOn;
    gameAudio.flashlightClick();
    this.showBanner(this.flashlightOn ? 'Linterna encendida' : 'Linterna apagada');
    this.emitHud();
  }

  public cycleTimeOfDay() {
    if (this.guest) this.send({ t: 'hour' });
    this.dayCycle = (this.dayCycle + 0.25) % 1;
    const st = getDayNightState(this.dayCycle);
    this.showBanner(`${st.label}`);
    this.emitHud();
  }

  public updateCharacterProfile(profile: CharacterProfile) {
    this.profile = { ...profile };
    // Mientras se prueba ropa no se manda cada cambio.
    if (this.mate) this.greetAt = performance.now() + 900;
    // El personaje visible se cambia cuando el nuevo ya está listo.
    if (this.avatar) {
      window.clearTimeout(this.avatarTimer);
      this.avatarTimer = window.setTimeout(() => this.loadAvatar(), 70);
    } else {
      this.scene.remove(this.playerRig.root);
      this.playerRig.dispose();
      this.playerRig = buildPlayerCharacter(this.profile, this.textures.contactShadowMap);
      this.playerRig.root.position.set(this.px, this.py, this.pz);
      this.playerRig.root.rotation.y = this.pYaw;
      this.syncWeaponVisibility();
      this.scene.add(this.playerRig.root);
      this.loadAvatar();
    }

    this.maxHp = this.healthCap();
    this.hp = Math.min(this.hp, this.maxHp);
    this.emitHud();
  }

  public setCreatorCloseUp(close: boolean) {
    this.creatorCloseUp = close;
  }

  public setScreen(screen: GameScreen) {
    if (screen === 'title' || screen === 'gameover') this.guide = null;
    if (screen === 'title' || screen === 'creator') this.stageEnding(null);
    if (screen === 'title') this.mode = 'historia';
    this.creatorCloseUp = false;
    this.screen = screen;
    if (screen !== 'playing') gameAudio.silenceAmbience();
    // Con alguien más el juego sigue: que no quede caminando con el menú abierto.
    if (screen !== 'playing' && this.mate) {
      this.handleBlur();
      this.virtualMoveX = this.virtualMoveY = 0;
    }
    document.body.dataset.state = screen === 'crafting' || screen === 'creator' ? 'paused' : screen;
    if (screen === 'creator') {
      if (this.district.id !== 'centro') {
        this.traveling = false;
        void this.openDistrict('centro');
      }
      this.px = 0;
      this.pz = 16.6;
      this.py = 0;
      this.pYaw = 0.18;
      this.playerRig.root.position.set(this.px, this.py, this.pz);
      this.playerRig.root.rotation.y = this.pYaw;
    }
    if (screen === 'wardrobe') {
      this.px = WARDROBE_POS.x;
      this.pz = WARDROBE_POS.z;
      this.isAiming = false;
      this.isCrouching = false;
    }
    if (screen === 'playing') {
      this.keys.clear();
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
      this.isGuarding = false;
      (document.activeElement as HTMLElement)?.blur?.();
      // Sin gesto del usuario (autostart) el navegador lo rechaza y queda el aviso en pantalla.
      if (navigator.userActivation?.isActive && !window.matchMedia('(pointer: coarse)').matches) void this.lockMouse();
    } else {
      document.exitPointerLock?.();
    }
    this.emitHud();
  }

  public setDifficulty(diff: DifficultyId) {
    this.difficulty = diff;
    this.emitHud();
  }

  public struggleGrabEscape() {
    if (!this.grabEnemy) return;
    this.grabProgress = Math.min(1, this.grabProgress + 0.28);
    this.jolt(0.14);
    gameAudio.grabStruggle();
    if (this.grabProgress >= 1) {
      const e = this.grabEnemy;
      this.grabEnemy = null;
      this.grabProgress = 0;
      this.grabTimer = 0;
      e.state = 'stagger';
      e.dazed = true;
      e.stateTimer = 2.0;
      e.posture = e.maxPosture;
      this.tell(e, { dmg: 0, stun: 2, dazed: true });
      this.spawnBurst(e.x, e.y + 1.2, e.z, 0xffd27a, 12, 4.0);
      this.addCallout(e.x, e.y + 2.2, e.z, '¡LIBERADO!', 'parry');
      this.showBanner('¡Te libraste del agarre! Remata con [E]');
    }
    this.emitHud();
  }

  public throwSporeBomb() {
    this.throwProjectile('spore');
  }

  public saveGameState() {
    if (this.guest || this.mode === 'resistencia' || this.screen === 'title' || this.screen === 'creator' || this.screen === 'gameover') return;
    try {
      const snap: SaveGameSnapshot = {
        version: 1,
        savedAt: Date.now(),
        difficulty: this.difficulty,
        hp: Math.round(this.hp),
        wave: this.wave,
        kills: this.kills,
        score: Math.round(this.score),
        inventory: {
          ...this.inventory,
          weaponDurability: { ...this.inventory.weaponDurability },
          weaponMods: { ...this.inventory.weaponMods },
        },
        shelter: { ...this.shelter },
        weapon: this.weapon,
        loadout: this.loadout,
        skillPoints: this.skillPoints,
        unlockedSkills: [...this.unlockedSkills],
        foundNotes: [...this.foundNotes],
        radioMissionIndex: this.radioMissionIndex,
        radioMissionsDone: this.radioMissionsDone,
        collectedLootIds: [...this.collected],
        district: this.district.id,
        playerX: this.px,
        playerZ: this.pz,
        playerY: this.py,
        cycleProgress: this.dayCycle,
        allyMode: this.allyMode,
      };
      localStorage.setItem(STORAGE_SAVE_KEY, JSON.stringify(snap));
      this.hasSavedGame = true;
    } catch {
      // ignore storage errors
    }
  }

  public continueSavedGame() {
    try {
      const raw = localStorage.getItem(STORAGE_SAVE_KEY);
      if (!raw) {
        this.startGame();
        return;
      }
      const snap = JSON.parse(raw) as SaveGameSnapshot;
      if (!snap || snap.version !== 1) {
        this.startGame();
        return;
      }
      this.difficulty = snap.difficulty ?? 'superviviente';
      this.startGame();
      // Quien continúa ya sabe jugar.
      this.guide = null;
      this.inventory = {
        ...createInitialInventory(),
        ...snap.inventory,
        weaponDurability: {
          ...createInitialInventory().weaponDurability,
          ...(snap.inventory?.weaponDurability ?? {}),
        },
        weaponMods: {
          ...createInitialInventory().weaponMods,
          ...(snap.inventory?.weaponMods ?? {}),
        },
        mag: { ...createInitialInventory().mag, ...(snap.inventory?.mag ?? {}) },
      };
      this.shelter = { ...createInitialShelter(), ...(snap.shelter ?? {}) };
      this.collected = new Set(snap.collectedLootIds ?? []);
      this.maxHp = this.healthCap();
      this.rebuildActiveObstacles();
      this.wave = Math.max(1, snap.wave ?? 1);
      this.kills = snap.kills ?? 0;
      this.score = snap.score ?? 0;
      this.hp = Math.max(20, Math.min(this.maxHp, snap.hp ?? this.maxHp));
      this.hpGhost = this.hp;
      this.weapon = snap.weapon ?? 'machete';
      this.loadout = normalizeLoadout(snap.loadout, this.weapon);
      this.skillPoints = snap.skillPoints ?? 1;
      this.unlockedSkills = Array.isArray(snap.unlockedSkills) ? [...snap.unlockedSkills] : [];
      this.foundNotes = Array.isArray(snap.foundNotes) ? [...snap.foundNotes] : [];
      this.radioMissionIndex = snap.radioMissionIndex ?? 0;
      this.radioMissionsDone = snap.radioMissionsDone ?? 0;
      this.radioMission = createRadioMission(this.radioMissionIndex);
      this.dayCycle = snap.cycleProgress ?? 0.08;
      const where = snap.district && snap.district in DISTRICTS ? snap.district : 'centro';
      if (where !== 'centro') void this.openDistrict(where);
      else {
        this.clearDynamicEntities();
        this.resetWorldEntities();
      }
      this.allyMode = snap.allyMode ?? 'guard';
      this.placeAt(snap.playerX ?? 0, snap.playerY ?? 0, snap.playerZ ?? 16.6, 0);
      if (this.shelter.turretBuilt) this.world.turretGroup.visible = true;
      this.world.floodlight.intensity = 18 + this.shelter.floodlightLevel * 10;
      this.syncWeaponVisibility();
      this.showBanner(`Partida reanudada · ${this.district.name} · Oleada ${this.wave} (${DIFFICULTY_META[this.difficulty].label})`);
      // Empezar de cero guardó encima: se deja otra vez la partida que se continuó.
      this.saveGameState();
      this.emitHud();
    } catch {
      this.startGame();
    }
  }

  /** Sigue desde lo guardado. Tras caer, con algo de vida y las entradas en pie, para no volver a caer al instante. */
  public retry() {
    if (this.mode === 'resistencia' || !this.hasSavedGame) return this.startGame('centro', this.mode);
    const fell = this.screen === 'gameover';
    this.continueSavedGame();
    if (!fell) return;
    this.hp = this.hpGhost = Math.max(this.hp, Math.round(this.maxHp * 0.7));
    for (const g of GATES) this.shelter[g.hp] = Math.max(this.shelter[g.hp], Math.round(this.shelter.maxIntegrity * 0.6));
    this.phaseTimer = Math.max(this.phaseTimer, 45);
    const way = this.district.passages[0];
    if (this.district.id === 'centro') this.placeAt(0, 0, 16.6, 0);
    else this.placeAt(way.arrive.x, way.y ?? 0, way.arrive.z, way.arrive.camYaw);
    this.rebuildActiveObstacles();
    this.saveGameState();
  }

  private healthCap() {
    return 100 + AGE_MODIFIERS[this.profile.ageGroup].maxHpBonus + (helped(this.collected, 'yuli') ? 15 : 0);
  }

  public startGame(where: DistrictId = 'centro', mode: GameMode = 'historia') {
    gameAudio.unlock();
    this.mode = mode;
    this.stageEnding(null);
    if (!this.guest) {
      this.run = 1 + Math.floor(Math.random() * 1e5);
      this.startDue = true;
    }
    this.down = this.safeUntil = 0;
    this.lostSent = false;
    this.points = [];
    this.inventory = createInitialInventory();
    this.shelter = createInitialShelter();
    this.restedWave = 0;
    this.collected.clear();
    this.talk = null;
    this.talkNext = [];
    this.maxHp = this.healthCap();
    this.hp = this.maxHp;
    this.hpGhost = this.maxHp;
    this.maxStamina = this.unlockedSkills.includes('combat_posture') ? 130 : 100;
    this.maxPosture = this.unlockedSkills.includes('combat_posture') ? 130 : 100;
    this.stamina = this.maxStamina;
    this.posture = this.maxPosture;
    this.px = 0;
    this.pz = 16.6;
    this.py = 0;
    this.vy = 0;
    this.pYaw = Math.PI;
    this.camYaw = 0;
    this.camPitch = DEFAULT_PITCH;
    this.camBaseY = 0;
    this.recoil = 0;
    this.bloom = 0;
    this.isCrouching = false;
    this.isAiming = false;
    this.isGuarding = false;
    this.listenMode = false;
    this.slideTimer = 0;
    this.endFinish();
    this.dropAct();
    this.bandageUntil = 0;
    this.bleeding = 0;
    this.grabEnemy = null;
    this.grabProgress = 0;
    this.grabTimer = 0;
    this.reloadTimer = 0;
    this.activeZipline = null;
    this.ziplineT = 0;
    this.foundNotes = [];
    this.clearDynamicEvent();
    this.clearStreet();
    this.dynamicEventTimer = 18;
    this.autosaveTimer = 20;
    this.weapon = 'machete';
    this.loadout = DEFAULT_LOADOUT;
    this.dayCycle = 0.08;
    this.flashlightOn = true;
    this.syncWeaponVisibility();
    this.goal = null;
    this.goalDone = false;
    this.wave = 1;
    this.phase = 'explore';
    this.phaseTimer = 32;
    this.kills = 0;
    this.score = 0;
    this.victory = false;
    this.callouts = [];
    this.allyHp = this.allyMaxHp;
    this.allyMode = 'guard';
    this.allyAway = false;
    this.benchGoal = null;
    this.setAllyCallout('Yo cuido el refugio. Llámame por radio si me necesitas.');
    this.radioMissionIndex = 0;
    this.radioMission = createRadioMission(0);
    for (const sc of this.smokeClouds) this.scene.remove(sc.group);
    this.smokeClouds = [];
    this.traveling = false;
    if (this.district.id !== where) void this.openDistrict(where);
    this.left.clear();
    this.world.turretGroup.visible = false;
    this.world.floodlight.intensity = 18;
    this.postAlly();
    this.clearDynamicEntities();
    this.resetWorldEntities();
    this.showBanner(`${mode === 'resistencia' ? `Resistencia: ${this.maxWaves} oleadas` : 'Explora Bogotá'} · Dificultad ${DIFFICULTY_META[this.difficulty].label}`);
    this.guide = null;
    let learned = true;
    try { learned = localStorage.getItem(STORAGE_GUIDE_KEY) !== null; } catch { /* sin almacenamiento no se repite en cada partida */ }
    if (!learned && where === 'centro') this.startGuide();
    this.setScreen('playing');
    this.saveGameState();
  }

  public startGuide() {
    if (this.mate || this.room) return;
    if (this.district.id !== 'centro' || this.phase === 'horde') {
      this.showBanner('La guía se hace en el refugio y sin horda');
      return;
    }
    this.guide = { at: 0, yaw: this.camYaw, turned: 0, shot: false, loot: this.collected.size, foe: null };
    this.emitHud();
  }

  public skipGuide() {
    if (!this.guide) return;
    this.endGuide();
    this.phaseTimer = Math.max(this.phaseTimer, 32);
    this.showBanner('Guía saltada · Puedes repetirla desde la pausa');
  }

  private endGuide() {
    const foe = this.guide?.foe;
    if (foe && foe.state === 'patrol') {
      this.removeEnemy(foe);
      this.enemies.splice(this.enemies.indexOf(foe), 1);
    }
    this.guide = null;
    try { localStorage.setItem(STORAGE_GUIDE_KEY, '1'); } catch { /* sin almacenamiento */ }
    this.emitHud();
  }

  /** Mira si ya se hizo lo que pide el paso. La horda espera mientras tanto. */
  private stepGuide() {
    const g = this.guide;
    if (!g) return;
    this.dynamicEventTimer = Math.max(this.dynamicEventTimer, 20);
    const step = GUIDE[g.at];
    g.turned += Math.abs(Math.atan2(Math.sin(this.camYaw - g.yaw), Math.cos(this.camYaw - g.yaw)));
    g.yaw = this.camYaw;
    if (step.id === 'sigilo') {
      if (!g.foe) {
        g.foe = this.spawnEnemy('errante', GUIDE_FOE.x, GUIDE_FOE.z, false);
        g.foe.hp = g.foe.maxHp = 40;
        g.foe.mind.still = true;
      }
      // No se voltea solo: lo que se practica es llegarle por detrás.
      if (g.foe.state === 'patrol') g.foe.yaw = GUIDE_FOE.yaw;
    }
    const done = {
      mirar: () => g.turned > 0.9,
      caminar: () => Math.hypot(this.px - WORKBENCH_POS.x, this.pz - WORKBENCH_POS.z) < 3,
      disparar: () => g.shot,
      trepar: () => this.py > 0.7,
      recoger: () => this.collected.size > g.loot || !this.lootNodes.some((l) => !l.collected && inYard(l.x, l.z)),
      sigilo: () => g.foe?.state === 'dead' || !this.enemies.includes(g.foe!),
      cerrar: () => this.playerInYard() && GATES.every((d) => this.gateBlocks(d)),
    }[step.id]();
    if (!done) return;
    g.at += 1;
    Object.assign(g, { turned: 0, shot: false, loot: this.collected.size });
    gameAudio.tapePickup();
    this.buzz(0.2);
    if (g.at < GUIDE.length) return this.emitHud();
    g.foe = null;
    this.endGuide();
    this.phaseTimer = GUIDE_REST;
    this.say('Mateo', `Ya sabes lo básico. En unos ${GUIDE_REST} segundos llega la primera horda: busca provisiones y vuelve a defender el portón.`);
  }

  private workbench(): HudSnapshot['workbench'] {
    if (this.inRefuge()) return 'refugio';
    return this.district.benches.some((b) => Math.hypot(this.px - b.x, this.pz - b.z) < 2.8 && Math.abs(this.py - (b.y ?? 0)) < 1.2) ? 'mesa' : null;
  }

  /** Marca la mesa más cercana, o el banco del refugio, hasta llegar. */
  public guideToBench() {
    const spots = [...this.district.benches, ...(this.district.id === 'centro' ? [WORKBENCH_POS] : [])].map((b) => ({ x: b.x, z: b.z, y: (b as { y?: number }).y ?? 0 }));
    const far = (b: { x: number; z: number }) => Math.hypot(b.x - this.px, b.z - this.pz);
    this.benchGoal = spots.sort((a, b) => far(a) - far(b))[0];
    this.setScreen('playing');
    this.showBanner('Sigue la flecha hasta la mesa de trabajo');
  }

  private atArmory(): boolean {
    return this.district.id === 'centro' && Math.hypot(this.px - WORKBENCH_POS.x, this.pz - WORKBENCH_POS.z) < 2.8;
  }

  private atWardrobe(): boolean {
    return this.district.id === 'centro' && Math.hypot(this.px - WARDROBE_POS.x, this.pz - WARDROBE_POS.z) < 1.9;
  }

  private nearPassage(): Passage | undefined {
    return this.district.passages.find((p) => Math.hypot(this.px - p.x - Math.sin(p.yaw) * 0.8, this.pz - p.z - Math.cos(p.yaw) * 0.8) < 1.8 && Math.abs(this.py - (p.y ?? 0)) < 1);
  }

  private within(b: District['tunnel']): boolean {
    return b !== null && this.px >= b.minX && this.px <= b.maxX && this.pz >= b.minZ && this.pz <= b.maxZ;
  }

  /** Cambia el arma de un espacio por otra guardada en el refugio. */
  public equipWeapon(w: WeaponId) {
    if (!this.atArmory()) return;
    const wasInHand = !Object.values(equip(this.loadout, w)).includes(this.weapon);
    this.loadout = equip(this.loadout, w);
    if (wasInHand) this.selectWeapon(w);
    this.syncWeaponVisibility();
    this.saveGameState();
    this.emitHud();
  }

  public selectWeapon(w: WeaponId) {
    if (w === this.weapon || !Object.values(this.loadout).includes(w)) return;
    const from = this.weapon;
    this.weapon = w;
    this.reloadTimer = 0;
    const stowed = Object.values(this.loadout).includes(from);
    if (!this.avatar || !stowed || this.screen !== 'playing' || this.activeZipline || this.vaultTimer > 0) this.swap = null;
    else if (!this.swap) this.swap = { from, to: w, t: 0 };
    // Cambió de idea a medio camino: la que va en la mano se guarda desde donde está.
    else if (this.swap.t < SWAP.drawn) this.swap = this.swap.from === w ? { from, to: w, t: 1 - this.swap.t } : { ...this.swap, to: w };
    else this.swap = { from, to: w, t: 1 - this.swap.t };
    if (this.swap) gameAudio.weaponSwap();
    this.isAiming = this.mouseDownRight && isRangedWeapon(w);
    this.isGuarding = false;
    this.syncWeaponVisibility();
    this.emitHud();
  }

  public craft(recipeId: RecipeId): string {
    const was = this.shelter;
    if (!canCraftAt(recipeId, this.workbench())) return recipePlace(recipeId) === 'refugio' ? 'Esto se hace en el refugio.' : 'Esto se hace en una mesa de trabajo o en el refugio.';
    const res = applyCraftRecipe(this.inventory, this.shelter, recipeId);
    this.inventory = res.inventory;
    this.shelter = res.shelter;
    if (res.ok) {
      this.tellShelter(was);
      gameAudio.craft();
      if (recipeId.startsWith('zona_')) {
        this.rebuildActiveObstacles();
      }
      if (recipeId === 'turret_build') this.world.turretGroup.visible = true;
      if (recipeId === 'floodlight_upgrade') {
        this.world.floodlight.intensity = 18 + this.shelter.floodlightLevel * 10;
      }
      applyWeaponModVisuals(this.playerRig, this.inventory.weaponMods, this.inventory.meleeLevel);
      this.score += 45;
      this.showBanner(res.message);
      this.saveGameState();
    }
    this.emitHud();
    return res.message;
  }

  public useBandage() {
    if (this.inventory.bandages <= 0 || (this.hp >= this.maxHp && this.bleeding <= 0) || this.hp <= 0) return;
    if (this.vaultTimer > 0 || this.activeZipline || this.execTimer > 0 || this.grabEnemy) return;
    if (!this.startAct('curar', 1.25, 0.8, () => this.applyBandage())) return;
    this.reloadTimer = 0;
    this.avatar?.setBandage(0);
    gameAudio.clothRip();
  }

  private applyBandage() {
    if (this.inventory.bandages <= 0) return;
    this.inventory.bandages -= 1;
    this.bandageUntil = this.simTime + 45;
    const curedBleed = this.bleeding > 0;
    this.bleeding = 0;
    this.hp = Math.min(this.maxHp, this.hp + 55);
    gameAudio.heal();
    this.spawnBurst(this.px, this.py + 1.1, this.pz, 0x7cd17c, 10, 2.2);
    this.addCallout(this.px, this.py + 2.0, this.pz, curedBleed ? '+55 HP · SANGRADO DETENIDO' : '+55 HP', 'normal');
    this.showBanner(curedBleed ? 'Vendaje aplicado · Sangrado detenido (+55 HP)' : 'Vendaje aplicado (+55 HP)');
    this.emitHud();
  }

  public toggleMute() {
    gameAudio.setMuted(!gameAudio.isMuted());
    this.emitHud();
  }

  public triggerHordeWave(night = false) {
    if (this.phase === 'horde' || this.down > 0) return;
    if (this.district.id !== 'centro') {
      this.showBanner('La horda solo ataca el refugio, en el centro');
      return;
    }
    if (this.guest) return this.send({ t: 'horde' });
    this.phase = 'horde';
    this.phaseTimer = 0;
    // Shift atmosphere dramatically toward night/rain storm on later waves!
    if (this.wave >= 2) this.dayCycle = Math.max(this.dayCycle, 0.56);
    gameAudio.hordeHorn();
    if (this.guide) this.endGuide();
    this.goal = night ? startNight() : startGoal(this.wave);
    this.goalDone = false;
    this.guns.clear();
    this.spawnWaveEnemies(night ? Math.max(5, this.wave) : this.wave, this.goal.kind);
    this.announceWave();
    this.emitHud();
  }

  private announceWave() {
    const kind = this.goal?.kind ?? goalOf(this.wave);
    const g = GOALS[kind];
    this.goalSeen = '';
    this.sirenBeat = 0;
    // Quien apenas venía para el refugio también sube al muro.
    if (kind === 'senal') this.people.leaving.clear();
    this.buzz(0.6);
    this.showBanner(kind === 'senal' ? g.call : `${this.mode === 'resistencia' && this.wave >= this.maxWaves ? 'Última oleada' : `Oleada ${this.wave}`}: ${g.call}`);
    if (g.radio) this.say('Mateo', g.radio);
  }

  /** El reloj de la horda se detiene: hay alguien a quien ayudar, o la historia espera. */
  private hordeWaits() {
    return holdsHorde(this.street) || Boolean(this.story && calm(this.story));
  }

  /** Refuerzos de la sirena y camino del vecino. Solo donde se lleva la partida. */
  private stepGoal(dt: number, alive: number) {
    const g = this.goal;
    if (!g) return;
    if (g.siren?.on && (g.siren.next -= dt) <= 0) {
      g.siren.next = SIREN.every;
      if (alive < SIREN.most) {
        const far = [...ENEMY_SPAWN_POINTS].sort((a, b) => Math.hypot(b.x - this.px, b.z - this.pz) - Math.hypot(a.x - this.px, a.z - this.pz));
        const at = far[Math.floor(Math.random() * 3)];
        this.spawnEnemy(Math.random() < 0.2 ? 'chasqueador' : 'errante', at.x, at.z, true);
      }
    }
    if (g.civil) this.stepCivil(g.civil, dt, alive);
    if (g.signal) this.stepNight(g.signal, dt, alive);
  }

  /** La última noche: la cuenta de la señal, los refuerzos y los vecinos en el muro. */
  private stepNight(s: SignalState, dt: number, alive: number) {
    const inside = this.enemies.some((e) => e.state !== 'dead' && inYard(e.x, e.z) && e.y < 2);
    const more = stepSignal(s, dt, alive, inside);
    if (more) {
      const alley = Math.random() < 0.5;
      const [ax, az] = ALLEY_SPAWNS[Math.floor(Math.random() * ALLEY_SPAWNS.length)];
      const far = [...ENEMY_SPAWN_POINTS].sort((a, b) => Math.hypot(b.x - this.px, b.z - this.pz) - Math.hypot(a.x - this.px, a.z - this.pz))[Math.floor(Math.random() * 4)];
      const roll = Math.random();
      const e = this.spawnEnemy(more === 'pesado' ? 'bruto' : roll < 0.08 ? 'bruto' : roll < 0.3 ? 'chasqueador' : 'errante', alley ? ax : far.x, alley ? az : far.z, true);
      if (alley) e.gate = 'callejon';
    }
    for (const who of neighbors(this.collected)) {
      const wait = (this.guns.get(who.id) ?? 1 + Math.random() * 2) - dt;
      this.guns.set(who.id, wait);
      if (wait > 0) continue;
      const e = this.guardAim(who.id);
      this.guns.set(who.id, e ? 1.8 + Math.random() * 0.9 : 0.4);
      if (!e) continue;
      const at = guardPost(who.id, this.collected);
      this.worldHurt(e, 13, false);
      this.trace({ x: at.x, y: at.y + 1.4, z: at.z - 0.5 }, { x: e.x, y: e.y + 1.2, z: e.z });
      gameAudio.from(at, (a) => a.gunshot('pistol'), 4);
    }
  }

  /** A quién le dispara alguien desde el muro: el más cercano que ve. */
  private guardAim(id: PersonId): EnemyEntity | null {
    const at = guardPost(id, this.collected);
    const eye = { x: at.x, y: at.y + 1.4, z: at.z - 0.5 };
    const far = (e: EnemyEntity) => Math.hypot(e.x - at.x, e.z - at.z);
    return this.enemies.filter((e) => e.state !== 'dead' && e.z < at.z && far(e) < 24).sort((a, b) => far(a) - far(b)).find((e) => this.canHitEnemy(eye, e)) ?? null;
  }

  private stepCivil(c: CivilState, dt: number, alive: number) {
    if (c.state === 'muerto') return;
    if (c.state === 'oculto') {
      const before = c.wait;
      c.wait -= dt;
      if (before > 0 && c.wait <= 0) {
        this.mateoRadio(`¡Ya vieron a ${CIVIL_NAME}, corre!`);
        const far = (e: EnemyEntity) => Math.hypot(e.x - c.x, e.z - c.z);
        for (const e of this.enemies.filter((o) => o.state !== 'dead' && o.fromWave).sort((a, b) => far(a) - far(b)).slice(0, CIVIL.hunters)) e.hunts = true;
      }
    }
    // Sin nadie que lo persiga, termina de llegar solo.
    if (alive === 0) c.state = 'salvo';
    if (c.state === 'oculto') return;
    const lead = c.mate && this.mateHere ? this.mate!.now! : { x: this.px, y: this.py, z: this.pz };
    const to = c.state === 'salvo' ? { x: 1.5, y: 0, z: 21.5 } : lead;
    if (Math.hypot(to.x - c.x, to.z - c.z) > (c.state === 'salvo' ? 0.4 : 1.7)) {
      const res = this.walkStep(c, to, c.state === 'salvo' ? 'patio' : 'guia', CIVIL.pace * dt, 0.4);
      c.x = res.x;
      c.z = res.z;
      c.y = THREE.MathUtils.damp(c.y, res.floorY, 10, dt);
      c.yaw = res.yaw;
    }
    if (c.state === 'sigue' && inYard(c.x, c.z)) c.state = 'salvo';
  }

  private hurtCivil(e: EnemyEntity) {
    const c = this.inDanger();
    if (!c || c.hp <= 0) return;
    c.hp -= e.damage * (this.street?.who !== c ? CIVIL.share : this.street.kind === 'caravana' ? CARAVAN.share : RESCUE.share);
    if (this.street?.who === c) this.streetCast.hurt(this.street, Math.sin(e.yaw), Math.cos(e.yaw));
    else this.hordeCast.person.hurt(Math.sin(e.yaw), Math.cos(e.yaw));
    this.spawnBurst(c.x, c.y + 1.2, c.z, 0xc4362d, 8, 2.6);
    gameAudio.meleeHit(false);
    if (c.hp <= 0) c.state = 'muerto';
    this.snapCount = 0;
  }

  /** El objetivo en pantalla, igual para los dos: lo dibuja, lo hace sonar y anuncia cada cambio. */
  private showGoal(dt: number) {
    if (goalOf(this.wave) === 'vecino' && this.district.id === 'centro') this.hordeCast.person.load();
    const g = this.district.id === 'centro' ? this.goal : null;
    this.hordeCast.update(dt, this.simTime, g, this.px, this.pz, this.footing);
    if (!g) return;
    if (g.siren?.on && (this.sirenBeat -= dt) <= 0) {
      this.sirenBeat = 2.6;
      gameAudio.siren(Math.hypot(g.siren.x - this.px, g.siren.z - this.pz));
    }
    const now = `${g.siren?.on ?? ''}${g.civil?.state ?? ''}${g.signal ? `${g.signal.off}${g.signal.left <= 0}` : ''}`;
    if (now === this.goalSeen) return;
    const first = this.goalSeen === '';
    this.goalSeen = now;
    if (first) return;
    if (g.signal) {
      if (g.signal.left <= 0) {
        gameAudio.radioChime();
        this.showBanner('¡La señal salió completa! Acaba con los que quedan');
      } else if (g.signal.off) {
        gameAudio.electricZap();
        this.say('Mateo', '¡Se cayó la señal! ¡Corre al radio, yo aguanto aquí!');
      } else this.showBanner('La señal volvió al aire');
    } else if (g.siren && !g.siren.on) {
      gameAudio.electricZap();
      this.spawnBurst(g.siren.x, 1.3, g.siren.z, 0xffc864, 18, 3.6);
      this.showBanner('Sirena apagada: ya no llegan más');
    } else if (g.civil?.state === 'sigue') this.say(CIVIL_NAME, '¡Gracias a Dios! Voy detrás tuyo, no me dejes solo.');
    else if (g.civil?.state === 'salvo') {
      gameAudio.heal();
      this.showBanner(`${CIVIL_NAME} llegó al refugio`);
    } else if (g.civil?.state === 'muerto') this.say('Mateo', `Alcanzaron a ${CIVIL_NAME}… No había más que hacer. Sigue peleando.`);
    this.emitHud();
  }

  /** Lo que se puede hacer aquí por el objetivo de la horda. */
  private goalHere(): { prompt: string; use: () => void } | null {
    const { siren, civil, signal = null } = (this.district.id === 'centro' && this.goal) || { siren: null, civil: null };
    const near = (p: { x: number; z: number }, r: number) => Math.hypot(this.px - p.x, this.pz - p.z) < r && this.py < 1.5;
    if (siren?.on && near(siren, SIREN.near)) return { prompt: '[E] Apagar la sirena', use: () => {
      this.pYaw = Math.atan2(siren.x - this.px, siren.z - this.pz);
      if (this.startAct('reparar', SIREN.off, 0.96, () => { if (near(siren, SIREN.near + 0.4)) this.advanceGoal('sirena', false); })) this.showBanner('Quédate quieto mientras la apagas');
    } };
    if (signal?.off && near(RADIO, RADIO.near)) return { prompt: '[E] Sintonizar el radio', use: () => {
      this.pYaw = Math.atan2(RADIO.x - this.px, RADIO.z - this.pz);
      if (this.startAct('reparar', SIGNAL.tune, 0.96, () => { if (near(RADIO, RADIO.near + 0.4)) this.advanceGoal('radio', false); })) this.showBanner('Quédate quieto mientras sintonizas');
    } };
    if (civil?.state === 'oculto' && near(civil, CIVIL.near)) return { prompt: `[E] Ayudar a ${CIVIL_NAME}`, use: () => this.advanceGoal('vecino', false) };
    return null;
  }

  private advanceGoal(what: 'sirena' | 'vecino' | 'radio' | 'noche', mate: boolean) {
    if (this.guest) return this.send({ t: 'goal', what });
    const g = this.goal;
    if (what === 'noche') { if (this.story === 'noche' && this.phase === 'explore') void this.beginNight(); }
    else if (what === 'radio' && g?.signal) g.signal.off = false;
    else if (what === 'sirena' && g?.siren) g.siren.on = false;
    else if (what === 'vecino' && g?.civil?.state === 'oculto') Object.assign(g.civil, { state: 'sigue', mate });
    this.snapCount = 0;
  }

  private goalPrize() {
    this.skillPoints += 1;
    this.score += 250;
    for (const [k, n] of [['bandages', 1], ['pistolAmmo', 6], ['wood', 1], ['scrap', 1]] as const) this.inventory[k] += n;
    gameAudio.radioChime();
  }

  /** Hacia dónde señala la flecha durante la horda. */
  private hordeSpot(): { x: number; y?: number; z: number; label: string } | null {
    const g = this.goal;
    if (!g) return null;
    if (g.signal?.off) return { x: RADIO.x, z: RADIO.z, label: 'Sintonizar el radio' };
    if (g.siren?.on) return { ...g.siren, label: 'Apagar la sirena' };
    if (g.civil?.state === 'oculto') return { ...g.civil, label: `Buscar a ${CIVIL_NAME}` };
    if (g.civil?.state === 'sigue') return { ...SHELTER_GATE, label: `Llevar a ${CIVIL_NAME} al refugio` };
    if (twoGates(g.kind)) {
      // La que más golpes lleva, si no se está ya al lado.
      const worst = [...GATES].sort((a, b) => this.shelter[a.hp] - this.shelter[b.hp])[0];
      if (this.shelter[worst.hp] < this.shelter.maxIntegrity * 0.9 && Math.hypot(worst.x - this.px, worst.z - this.pz) > 7) return { x: worst.x, z: worst.z, label: worst.name };
    }
    return null;
  }

  /** La que está en la mano ahora mismo: a mitad de un cambio, ninguna. */
  private heldWeapon(): WeaponId | null {
    if (this.takedown) return this.takedown.weapon;
    if (!this.swap) return this.weapon;
    return this.swap.t < SWAP.stowed ? this.swap.from : this.swap.t < SWAP.drawn ? null : this.swap.to;
  }

  /** Falso mientras cambia de arma; al final del gesto ya se puede usar. */
  private weaponReady(): boolean {
    if (this.swap && this.swap.t > 0.85) this.swap = null;
    return !this.swap;
  }

  private updateSwap(dt: number) {
    if (!this.swap) return;
    const before = this.heldWeapon();
    const cut = this.vaultTimer > 0 || this.activeZipline || this.dodgeTimer > 0 || this.rollTimer > 0 || this.hp <= 0;
    this.swap.t += dt / SWAP.seconds;
    if (cut || this.swap.t >= 1) this.swap = null;
    if (this.heldWeapon() !== before) this.syncWeaponVisibility();
  }

  private syncWeaponVisibility() {
    showWeapons(this.playerRig, this.avatar, this.loadout, this.inHand(), this.inventory.weaponMods, this.inventory.meleeLevel);
  }

  /** Para trepar hacen falta las dos manos. */
  private inHand() {
    return this.vaultTimer > 0 && !this.vaultMove!.over ? null : this.heldWeapon();
  }

  private showBanner(text: string) {
    this.statusBanner = text;
    this.statusBannerTimer = 3.2;
  }

  private addCallout(x: number, y: number, z: number, text: string, tone: FloatingCallout['tone']) {
    this.callouts.push({ id: this.nextCalloutId++, x, y, z, text, tone, life: 0.95 });
    if (this.callouts.length > 10) this.callouts.shift();
  }

  private removeEnemy(e: EnemyEntity) {
    e.avatar?.dispose();
    this.scene.remove(e.rig.root);
  }

  private clearDynamicEvent() {
    if (this.dynamicEventMesh) this.scene.remove(this.dynamicEventMesh);
    this.dynamicEventMesh = null;
    this.dynamicEvent = null;
  }

  private clearStreet() {
    this.street = this.streetSeen = this.streetNext = null;
  }

  /** Un suceso de la calle: el que se había decidido o, si aquí no cabe, una bengala. */
  private launchNext() {
    const kind = this.streetNext ?? 'bengala';
    this.streetNext = null;
    this.dynamicEventTimer = 38 + Math.random() * 14;
    if (kind !== 'bengala' && this.launchStreet(kind)) return;
    this.streetLast = kind === 'alcantarilla' ? kind : 'bengala';
    if (kind === 'alcantarilla') {
      // Sin tapas cerca, llegan por los callejones.
      for (const [type, x, z] of this.district.ambush) this.spawnEnemy(type, x, z, false);
      this.dynamicEvent = { kind: 'ambush', label: 'Emboscada en callejón', x: 0, z: -10, timer: 12 };
      gameAudio.enemyAlert('chasqueador');
      this.showBanner('¡Emboscada! Infectados emergen de las calles');
      return;
    }
    const [fx, fz] = this.district.flares[Math.floor(Math.random() * this.district.flares.length)];
    this.launchFlare({ x: fx, z: fz, timer: 32 });
    this.send({ t: 'flare', f: { x: fx, z: fz, timer: 32 } });
  }

  private launchStreet(kind: StreetKind): boolean {
    const roll = Math.random();
    const d = this.district;
    const e: StreetEvent = { n: this.streetCount + 1, kind, left: 0, who: null, to: null, far: 0, box: null, holes: [], sprung: false, done: false };
    if (kind === 'caravana') {
      const way = caravanRoute(d.flares, this.px, this.pz, roll);
      if (!way) return false;
      const [[x, z], to] = way;
      e.who = person(x, this.nav.floor(x, z), z, CARAVAN.hp, 'sigue', 0);
      Object.assign(e, { to, far: Math.hypot(to[0] - x, to[1] - z), left: CARAVAN.secs });
      e.who.yaw = Math.atan2(to[0] - x, to[1] - z);
    } else if (kind === 'rescate') {
      const ringOf = ([x, z]: Spot) => Array.from({ length: 12 }, (_, i) => (i / 12 + roll) * Math.PI * 2)
        .map((a): Spot => [x + Math.sin(a) * RESCUE.ring, z + Math.cos(a) * RESCUE.ring])
        .filter(([a, b]) => this.nav.clear(x, z, a, b));
      const at = spotNear(d.flares.filter((f) => ringOf(f).length > 3), this.px, this.pz, 16, 62, roll);
      if (!at) return false;
      const [x, z] = at;
      const ring = ringOf(at);
      e.who = person(x, this.nav.floor(x, z), z, RESCUE.hp, 'oculto', RESCUE.wait);
      e.left = RESCUE.secs;
      const types: EnemyType[] = ['errante', 'errante', this.wave > 2 ? 'chasqueador' : 'errante'];
      types.forEach((type, i) => {
        const [a, b] = ring[Math.floor((i * ring.length) / 3)];
        this.spawnEnemy(type, a, b, false).street = e.n;
      });
    } else if (kind === 'apagon') {
      const lamps = d.look.lamps.map(([x, z]): Spot => [x + (x < 0 ? 0.75 : -0.75), z]).filter(([x, z]) => this.nav.clear(x, z, x + (x < 0 ? 1.2 : -1.2), z));
      const at = spotNear(lamps, this.px, this.pz, 14, 60, roll);
      if (!at) return false;
      e.box = { x: at[0], y: this.nav.floor(at[0], at[1]), z: at[1] };
      e.left = BLACKOUT.secs;
      const near = spotNear([...d.flares, ...d.ambush.map(([, x, z]): Spot => [x, z])], at[0], at[1], 3, 16, Math.random());
      if (near && Math.hypot(near[0] - this.px, near[1] - this.pz) > 9) this.spawnEnemy('chasqueador', near[0], near[1], false);
    } else {
      const far = ([x, z]: Spot) => Math.hypot(x - this.px, z - this.pz);
      e.holes = d.look.manholes.filter((h) => far(h) < SEWER.near && far(h) > SEWER.clear).sort((a, b) => far(a) - far(b)).slice(0, 2);
      if (!e.holes.length) return false;
      e.left = 16;
    }
    this.streetCount = e.n;
    this.streetLast = kind;
    this.street = e;
    this.snapCount = 0;
    return true;
  }

  /** Lo que avanza solo. Nada más donde se lleva la partida. */
  private stepStreet(dt: number) {
    const e = this.street;
    if (!e) return;
    e.left -= dt;
    const close = (p: { x: number; z: number }, d: number) => [this.me, ...(this.mateHere ? [this.other] : [])].some((q) => Math.hypot(q.x - p.x, q.z - p.z) < d);
    // Nadie desaparece a la vista: espera un rato a que se alejen.
    const inSight = (e.done || e.who?.state === 'muerto') && e.who && e.left > -40 && close(e.who, 20);
    if ((e.left <= 0 && !inSight) || this.phase === 'horde') {
      // Los que quedaron lejos se van, para que no se junten de un suceso a otro.
      for (const o of this.enemies.filter((q) => q.street)) {
        o.hunts = false;
        if (o.state === 'dead' || close(o, 32)) continue;
        this.removeEnemy(o);
        this.enemies.splice(this.enemies.indexOf(o), 1);
      }
      this.street = null;
      this.dynamicEventTimer = 24 + Math.random() * 16;
      this.snapCount = 0;
      return;
    }
    if (e.done) return;
    const c = e.who;
    if (c?.state === 'muerto') { e.left = Math.min(e.left, 9); return; }
    if (e.kind === 'caravana') this.walkCaravan(e, c!, dt);
    else if (e.kind === 'rescate') {
      const foes = this.enemies.filter((o) => o.street === e.n && o.state !== 'dead');
      if (!foes.length) { e.sprung = true; c!.wait = Math.max(c!.wait, 1); return; }
      if (c!.wait > 0 && (c!.wait -= dt) <= 0) for (const o of foes) this.sendAfter(o);
    } else if (e.kind === 'alcantarilla') {
      const t = 16 - e.left - SEWER.warn;
      const sent = this.enemies.filter((o) => o.street === e.n).length;
      const types: EnemyType[] = ['errante', 'errante', 'chasqueador', ...(this.wave > 2 ? ['errante' as const] : [])];
      if (t < 0) return;
      e.sprung = true;
      if (sent < types.length && t > sent * SEWER.gap && e.left > 4) {
        const [x, z] = e.holes[sent % e.holes.length];
        // De a uno por boca: espera a que el anterior se quite.
        if (this.enemies.some((o) => o.state !== 'dead' && Math.hypot(o.x - x, o.z - z) < 0.8)) return;
        const o = this.spawnEnemy(types[sent], x, z, false);
        o.street = e.n;
        o.out = SEWER.climb;
        o.y -= SEWER.deep;
        o.rig.root.position.y = o.y;
      }
    }
  }

  private sendAfter(o: EnemyEntity) {
    o.hunts = true;
    if (o.state === 'patrol' || o.state === 'investigate') { o.state = 'chase'; o.alert = 1; }
  }

  private walkCaravan(e: StreetEvent, c: CivilState, dt: number) {
    const [x, z] = e.to!;
    const left = Math.hypot(x - c.x, z - c.z);
    if (left < 1.4) {
      c.state = 'salvo';
      e.done = true;
      e.left = 14;
      this.snapCount = 0;
      return;
    }
    if (!e.sprung && left < e.far * 0.6) {
      e.sprung = true;
      const spots = [...this.district.flares, ...this.district.ambush.map(([, a, b]): Spot => [a, b])].filter(([a, b]) => Math.hypot(a - this.px, b - this.pz) > 9);
      for (let i = 0; i < CARAVAN.hunters; i++) {
        const at = spotNear(spots, c.x, c.z, 9, 34, Math.random());
        if (!at) break;
        const o = this.spawnEnemy(i === 2 && this.wave > 2 ? 'chasqueador' : 'errante', at[0] + i * 0.4, at[1], false);
        o.street = e.n;
        this.sendAfter(o);
      }
    }
    // Con infectados encima no camina: hay que quitárselos.
    const fight = Math.hypot(this.px - c.x, this.pz - c.z) < 12;
    if (this.enemies.some((o) => o.state !== 'dead' && (o.hunts || (fight && o.state !== 'patrol')) && Math.abs(o.y - c.y) < 2 && Math.hypot(o.x - c.x, o.z - c.z) < CARAVAN.halt)) return;
    const res = this.walkStep(c, { x, y: this.nav.floor(x, z), z }, 'caravana', CARAVAN.pace * dt, 0.45);
    c.x = res.x;
    c.z = res.z;
    c.y = THREE.MathUtils.damp(c.y, res.floorY, 10, dt);
    c.yaw = res.yaw;
  }

  /** Sale por la boca de la alcantarilla: trepa el borde y ya queda persiguiendo. */
  private climbOut(e: EnemyEntity, dt: number) {
    e.out! -= dt;
    const k = 1 - Math.max(0, e.out!) / SEWER.climb;
    const top = this.nav.floor(e.x, e.z);
    const prey = this.pickPrey(e);
    e.yaw = Math.atan2(prey.x - e.x, prey.z - e.z);
    const edge = { x: e.x + Math.sin(e.yaw) * 0.35, y: top, z: e.z + Math.cos(e.yaw) * 0.35 };
    e.y = top - SEWER.deep * (1 - k);
    e.climb = { from: { x: e.x, y: top - SEWER.deep, z: e.z }, to: edge, edge, over: false, t: GRAB + (MANTLE - GRAB) * k };
    if (e.out! <= 0) {
      e.out = undefined;
      e.climb = null;
      e.y = top;
      e.state = 'chase';
      e.alert = 1;
    }
    e.rig.root.position.set(e.x, e.y, e.z);
    e.rig.root.rotation.y = e.yaw;
    this.poseEnemy(e, dt);
  }

  private blackout() {
    return this.street?.kind === 'apagon' && !this.street.done;
  }

  /** Apaga faroles y ventanas sin quitar ninguna luz de la escena. */
  private dimStreet(dt: number) {
    const to = this.blackout() ? 0 : 1;
    if (this.power === to) return;
    this.power = Math.abs(this.power - to) < 0.01 ? to : THREE.MathUtils.damp(this.power, to, 5, dt);
    // Parpadea antes de irse del todo.
    const glow = this.power * (this.power < 0.9 && Math.sin(this.simTime * 60) > 0.4 ? 0.3 : 1);
    this.world.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m?.name === 'bombillo') m.emissiveIntensity = 3.2 * (to === this.power ? to : glow);
      else if (m?.name === 'interior_luz') m.emissiveIntensity = 1.15 * (to === this.power ? to : glow);
    });
  }

  /** Lo que se ve y se anuncia, igual para los dos. */
  private showStreet(dt: number) {
    const e = this.street;
    this.streetCast.update(dt, this.simTime, e, this.px, this.pz, this.footing, (x, z) => this.nav.floor(x, z));
    const was = this.streetSeen;
    if (!e) {
      if (was?.kind === 'apagon' && !was.done) this.showBanner('Volvió la luz');
      this.streetSeen = null;
      return;
    }
    const near = (p: { x: number; z: number }) => Math.hypot(p.x - this.px, p.z - this.pz);
    if (e.kind === 'alcantarilla' && !e.sprung && (this.streetBeat -= dt) <= 0) {
      this.streetBeat = 0.62;
      gameAudio.rebarClang();
    }
    const now = { n: e.n, kind: e.kind, sprung: e.sprung, done: e.done, state: e.who?.state ?? '', found: Boolean(e.who && e.who.wait <= 0) };
    this.streetSeen = now;
    if (was?.n !== e.n) {
      this.trades = 0;
      this.streetBeat = 0;
      this.buzz(0.25);
      if (e.kind === 'caravana') {
        gameAudio.radioChime();
        this.say(CARAVAN.name, '¡Buenas! Vamos pasando con la zorra. Si nos cuida el camino, le cambio cosas.');
        this.showBanner('Una caravana cruza el barrio: cambia cosas y escóltala');
      } else if (e.kind === 'rescate') {
        gameAudio.enemyAlert('errante');
        this.say(rescued(e), '¡Auxilio! ¡Me tienen rodeado, no puedo salir!');
        this.showBanner('Alguien pide auxilio: llega antes de que lo encuentren');
      } else if (e.kind === 'apagon') {
        gameAudio.electricZap();
        const route = { centro: 'Los cables caídos ya no dan corriente: se puede cruzar por ahí', chapinero: 'Los cables caídos ya no dan corriente: se puede cruzar por ahí', monserrate: 'El teleférico no anda: toca por las gradas', bolivar: 'El cable no anda: toca a pie' }[this.district.id];
        this.showBanner(`¡Se fue la luz! ${route}`);
        this.say('Mateo', 'Sin linterna te ven menos, pero los chasqueadores oyen igual. La caja de luz se puede arreglar.');
      } else this.showBanner('Algo golpea las tapas de las alcantarillas: ¡aléjate!');
      this.emitHud();
      return;
    }
    if (e.kind === 'caravana' && now.sprung && !was.sprung) this.showBanner('¡Van por la caravana! Defiéndela');
    if (e.kind === 'rescate' && now.sprung && !was.sprung && now.state === 'oculto') this.showBanner(`Ya no queda ninguno: habla con ${rescued(e)}`);
    if (e.kind === 'rescate' && now.found && !was.found) this.say(rescued(e), '¡Me vieron! ¡Ayuda!');
    if (e.kind === 'alcantarilla' && now.sprung && !was.sprung) {
      gameAudio.enemyAlert('errante');
      for (const [x, z] of e.holes) this.spawnBurst(x, this.nav.floor(x, z) + 0.2, z, 0x6d675c, 14, 3);
      this.showBanner('¡Salen de las alcantarillas!');
    }
    if (now.state === 'muerto' && was.state !== 'muerto') this.say('Mateo', e.kind === 'caravana' ? 'Perdimos la caravana… Esa gente alimentaba a medio barrio.' : `No alcanzamos a llegar por ${rescued(e)}.`);
    if (now.done && !was.done) this.streetPrize(e, near);
    if (now.state !== was.state || now.done !== was.done || now.sprung !== was.sprung) this.emitHud();
  }

  private streetPrize(e: StreetEvent, near: (p: { x: number; z: number }) => number) {
    if (e.kind === 'caravana' && near(e.who!) > 60) return this.showBanner('La caravana llegó por su cuenta');
    const inv = this.inventory;
    const prize = ({
      caravana: [['pistolAmmo', 8], ['shotgunAmmo', 3], ['bandages', 1]],
      rescate: [['herbs', 2], ['cloth', 2], ['bandages', 1]],
      apagon: [['scrap', 3], ['gunpowder', 2]],
      alcantarilla: [],
    } as const)[e.kind];
    for (const [k, n] of prize) inv[k] += n;
    this.score += 200;
    gameAudio.radioChime();
    if (e.kind === 'apagon') {
      if (near(e.box!) < 12) this.spawnBurst(e.box!.x, e.box!.y + 1.2, e.box!.z, 0xffc864, 18, 3.6);
      this.showBanner('Volvió la luz (+3 chatarra, +2 pólvora)');
      return;
    }
    this.skillPoints += 1;
    if (e.kind === 'caravana') {
      this.say(CARAVAN.name, 'Llegamos completicos. Dios le pague, esto es para usted.');
      this.showBanner('La caravana llegó a salvo (+1 PH, munición y vendaje)');
    } else {
      this.say(rescued(e), '¡Gracias! Pensé que hasta aquí llegaba. Tome, usted lo necesita más.');
      this.showBanner(`Salvaste a ${rescued(e)} (+1 PH, hierbas, tela y vendaje)`);
    }
  }

  /** Lo que se puede hacer aquí por lo que pasa en la calle. */
  private streetHere(): { prompt: string; use: () => void } | null {
    const e = this.street;
    if (!e) return null;
    const near = (p: { x: number; y: number; z: number }, r: number) => Math.hypot(this.px - p.x, this.pz - p.z) < r && Math.abs(this.py - p.y) < 1.5;
    const c = e.who;
    if (e.kind === 'caravana' && c && c.state !== 'muerto' && this.trades < MOST_TRADES && near(c, CARAVAN.near)) {
      const t = tradeOf(e, this.trades);
      const deal = `${t.n} de ${t.what} por ${t.m} ${t.for}`;
      const inv = this.inventory as unknown as Record<string, number>;
      if (inv[t.give] < t.n) return { prompt: `${CARAVAN.name} cambia ${deal}: no te alcanza`, use: () => this.showBanner(`Te falta ${t.what} para ese cambio`) };
      return { prompt: `[E] Cambiar ${deal}`, use: () => {
        inv[t.give] -= t.n;
        inv[t.get] += t.m;
        this.trades += 1;
        gameAudio.pickup();
        this.showBanner(`Cambiaste ${deal}`);
        this.emitHud();
      } };
    }
    if (e.kind === 'rescate' && c?.state === 'oculto' && e.sprung && near(c, RESCUE.near)) return { prompt: `[E] Ayudar a ${rescued(e)}`, use: () => this.advanceStreet('libre', e.n) };
    if (e.kind === 'apagon' && e.box && !e.done && near(e.box, BLACKOUT.near)) {
      const box = e.box;
      return { prompt: '[E] Arreglar la caja de luz', use: () => {
        this.pYaw = Math.atan2(box.x - this.px, box.z - this.pz);
        if (this.startAct('reparar', BLACKOUT.fix, 0.96, () => { if (near(box, BLACKOUT.near + 0.4)) this.advanceStreet('luz', e.n); })) this.showBanner('Quédate quieto mientras la arreglas');
      } };
    }
    return null;
  }

  private advanceStreet(what: 'libre' | 'luz', n: number) {
    if (this.guest) return this.send({ t: 'street', what, n });
    const e = this.street;
    if (!e || e.n !== n || e.done) return;
    if (what === 'libre' && e.kind === 'rescate' && e.sprung && e.who!.state === 'oculto') {
      e.who!.state = 'salvo';
      e.left = 14;
    } else if (what === 'luz' && e.kind === 'apagon') e.left = 5;
    else return;
    e.done = true;
    this.snapCount = 0;
  }

  /** Hacia dónde señala la flecha: solo lo que está cerca, para no robarle el lugar a la misión. */
  private streetSpot(): { x: number; y?: number; z: number; label: string } | null {
    const e = this.street;
    const at = e && !e.done && e.who?.state !== 'muerto' ? e.who ?? e.box : null;
    if (!e || !at || Math.hypot(at.x - this.px, at.z - this.pz) > 65) return null;
    return { x: at.x, y: at.y, z: at.z, label: e.kind === 'apagon' ? 'Caja de luz' : e.kind === 'caravana' ? `Caravana de ${CARAVAN.name}` : e.sprung ? `Hablar con ${rescued(e)}` : 'Alguien pide auxilio' };
  }

  private streetHud(e: StreetEvent): DynamicEventState {
    const at = e.who ?? e.box ?? { x: e.holes[0][0], z: e.holes[0][1] };
    const text = e.who?.state === 'muerto' ? 'Ya no hay a quién ayudar' : e.kind === 'apagon' && e.done ? 'Volvió la luz' : e.kind === 'rescate' && e.sprung && !e.done ? `Habla con ${rescued(e)}` : streetText(e);
    return { kind: e.kind, waits: holdsHorde(e), label: text, x: at.x, z: at.z, timer: e.done || e.who?.state === 'muerto' ? 0 : e.kind === 'apagon' ? e.left : e.kind === 'rescate' && !e.sprung ? Math.max(0, e.who!.wait) : 0 };
  }


  private clearDynamicEntities() {
    for (const e of this.enemies) this.removeEnemy(e);
    this.enemies = [];
    this.blood.clear();
    for (const l of this.lootNodes) this.scene.remove(l.mesh);
    this.lootNodes = [];
    for (const f of this.fireZones) this.scene.remove(f.mesh);
    this.fireZones = [];
    for (const t of this.traps) this.scene.remove(t.mesh);
    this.traps = [];
    this.sprung = [];
    this.hold = null;
    for (const b of this.placedBarricades) this.scene.remove(b.mesh);
    this.placedBarricades = [];
    for (const tur of this.placedTurrets) this.scene.remove(tur.mesh);
    this.placedTurrets = [];
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles = [];
    for (const dv of this.world.doorVisuals) {
      dv.isOpen = false;
      dv.angle = 0;
      dv.pivot.rotation.y = 0;
    }
    this.rebuildActiveObstacles();
  }

  private resetWorldEntities() {
    for (const seed of this.district.loot) {
      const sy = seed.y ?? 0;
      const g = new THREE.Group();
      const bag = new THREE.Mesh(
        new THREE.BoxGeometry(seed.rare ? 0.84 : 0.68, seed.rare ? 0.5 : 0.42, seed.rare ? 0.58 : 0.48),
        new THREE.MeshStandardMaterial({
          color: seed.garment ? 0x4c6470 : seed.rare ? 0x5c3e26 : 0x7f653f,
          roughness: 0.78,
        })
      );
      bag.position.y = seed.rare ? 0.25 : 0.21;
      bag.castShadow = true;
      const strap = new THREE.Mesh(
        new THREE.BoxGeometry(seed.rare ? 0.86 : 0.7, 0.09, 0.16),
        new THREE.MeshStandardMaterial({
          color: seed.garment ? 0xb7f0a0 : seed.rare ? 0xffd268 : 0xe0a63b,
          emissive: seed.garment ? 0x4f9a3a : seed.rare ? 0xd98f1a : 0x996b14,
          emissiveIntensity: seed.rare ? 0.95 : 0.55,
        })
      );
      strap.position.y = seed.rare ? 0.51 : 0.43;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.46, seed.rare ? 0.72 : 0.58, 16),
        new THREE.MeshBasicMaterial({
          color: seed.garment ? 0x9fe08a : seed.rare ? 0xffdf7a : 0xe5b24c,
          transparent: true,
          opacity: seed.rare ? 0.75 : 0.55,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.03;
      g.add(bag, strap, ring);
      g.position.set(seed.x, sy, seed.z);
      this.scene.add(g);
      this.lootNodes.push({
        id: seed.id,
        x: seed.x,
        y: sy,
        z: seed.z,
        rare: seed.rare,
        garment: seed.garment,
        mesh: g,
        collected: this.collected.has(seed.id),
        items: seed.items,
      });
      g.visible = !this.collected.has(seed.id);
    }

    // Clear and rebuild Story Note glowing tape recorders in 3D world
    for (const nm of this.noteMeshes.values()) this.scene.remove(nm);
    this.noteMeshes.clear();
    for (const note of this.district.notes) {
      const ng = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.14, 0.3),
        new THREE.MeshStandardMaterial({ color: 0x263338, emissive: 0x164a52, emissiveIntensity: 0.5, roughness: 0.4 })
      );
      body.position.y = 0.25;
      const reel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 0.16, 10),
        new THREE.MeshBasicMaterial({ color: 0x7ae3d8 })
      );
      reel.position.set(0.08, 0.27, 0);
      const nRing = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.46, 16),
        new THREE.MeshBasicMaterial({ color: 0x7ae3d8, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
      );
      nRing.rotation.x = -Math.PI / 2;
      nRing.position.y = 0.04;
      ng.add(body, reel, nRing);
      ng.position.set(note.x, note.y ?? 0, note.z);
      this.scene.add(ng);
      ng.visible = !this.foundNotes.includes(note.id);
      this.noteMeshes.set(note.id, ng);
    }

    this.gatherRepeats();
    if (!this.guest) for (const [type, x, z] of this.district.residents) this.spawnEnemy(type, x, z, false);
    this.people.enter(this.district.id);
    for (const s of SURVIVORS) if (s.district === this.district.id && this.collected.has(`hab_${s.id}`) && !this.collected.has(`enc_${s.id}`)) this.spawnErrandFoes(s);
  }

  private spawnErrandFoes(s: Survivor) {
    if (s.errand.kind !== 'limpiar' || this.guest) return;
    for (const [type, x, z] of s.errand.foes) this.spawnEnemy(type, x, z, false).errand = s.id;
  }

  // === La señal (historia principal) ===

  /** En qué va la historia; `null` en Resistencia. */
  private get story() {
    return this.mode === 'historia' ? chapter(this.collected) : null;
  }

  /** Un paso de la historia: queda marcado para los dos y se cuenta en voz alta. */
  private advanceStory(id: string) {
    this.mark(id);
    this.tellBeat(id);
  }

  private tellBeat(id: string) {
    const b = BEATS[id];
    if (!b) return;
    this.skillPoints += 2;
    this.score += 300;
    gameAudio.radioChime();
    this.buzz(0.25);
    this.talkNext = b.lines.slice(1);
    this.talk = null;
    this.speak(b.lines[0]);
    this.showBanner(`${b.banner} (+2 PH)`);
    if (id === 'his_antena') this.spawnBurst(MAST.x, MAST.y + 2, MAST.z, 0xffc864, 26, 4);
  }

  private storyHere(near: (p: { x: number; y?: number; z: number }, r: number) => boolean): { prompt: string; use: () => void } | null {
    const c = this.story;
    const d = this.district.id;
    if (!c || this.guide) return null;
    if (d === 'centro' && this.phase === 'explore' && near(RADIO, RADIO.near)) {
      if (c === 'voz') return { prompt: '[E] Contestar el radio', use: () => this.advanceStory('his_voz') };
      if (c === 'noche') return { prompt: '[E] Prender el radio: empieza la última noche', use: () => this.advanceGoal('noche', false) };
      if (c === 'decidir') return { prompt: '[E] Elegir qué transmitir', use: () => (this.guest ? this.showBanner(`Eso lo decide ${this.mate?.name}: pónganse de acuerdo`) : this.setScreen('transmitir')) };
    }
    if (pieceOut(d, this.collected) && near(PIECES[d].at, 2)) return { prompt: `[E] Recoger ${PIECES[d].name}`, use: () => {
      const { x, y, z } = PIECES[d].at;
      this.reachFor(x, y + 0.7, z);
      gameAudio.pickup();
      this.advanceStory(`pie_${d}`);
    } };
    if (d === 'monserrate' && c === 'antena' && this.collected.has('mis_monserrate') && near(MAST, MAST.near)) return { prompt: '[E] Armar la antena', use: () => {
      this.pYaw = Math.atan2(MAST.x - this.px, MAST.z - this.pz);
      if (this.startAct('reparar', 3.2, 0.96, () => { if (this.story === 'antena' && near(MAST, MAST.near + 0.4)) this.advanceStory('his_antena'); })) this.showBanner('Quédate quieto mientras montas las piezas');
    } };
    return null;
  }

  /** Cae el telón un momento, para que cada quien aparezca en su puesto. */
  private async fade(text: string, then: () => void) {
    if (this.traveling) return;
    this.traveling = true;
    this.handleBlur();
    this.curtain.textContent = text;
    this.curtain.style.opacity = '1';
    await new Promise((r) => setTimeout(r, 900));
    // Volver al título o reiniciar durante el fundido lo cancela.
    if (!this.disposed && this.traveling) then();
    this.traveling = false;
    this.curtain.style.opacity = '0';
  }

  private beginNight() {
    return this.fade('Cae la noche…', () => {
      if (this.district.id !== 'centro' || this.down > 0) return;
      this.clearStreet();
      this.dayCycle = MIDNIGHT;
      this.triggerHordeWave(true);
    });
  }

  private endNight() {
    return this.fade('Amanece…', () => {
      this.goal = null;
      this.goalDone = true;
      this.goalPrize();
      this.wave += 1;
      this.phase = 'explore';
      this.phaseTimer = HORDE_REST.historia;
      this.dayCycle = 0.97;
      this.harvest();
      this.advanceStory('his_noche');
      this.saveGameState();
    });
  }

  /** Lo que se dice por radio. Es el final, pero no se guarda: se puede volver y escoger lo otro. */
  public transmit(kind: Ending) {
    if (this.guest || this.story !== 'decidir') return;
    this.saveGameState();
    this.triggerGameOver(true, kind);
  }

  /** Sigue después del final: con el barrio lleno, o un momento antes de haber pedido rescate. */
  public afterEnding() {
    const kind = this.ending;
    if (!kind) return;
    this.stageEnding(null);
    this.victory = false;
    this.placeAt(RADIO.x, 0, RADIO.z - 1.6, Math.PI);
    this.setScreen('playing');
    if (this.guest) return;
    this.send({ t: 'back' });
    if (kind === 'barrio') this.advanceStory('fin_barrio');
    this.phaseTimer = HORDE_REST.historia;
    this.saveGameState();
  }

  private stageEnding(kind: Ending | null) {
    if (this.ending === kind) return;
    this.ending = kind;
    this.storyCast.stage(kind, this.collected);
    if (!kind) return;
    this.dayCycle = kind === 'rescate' ? 0.98 : 0.34;
    this.talk = null;
    this.talkNext = [];
    this.clearStreet();
    this.clearDynamicEvent();
    for (const e of this.enemies.splice(0)) this.removeEnemy(e);
    this.placeAt(0, 0, 10.4, Math.PI);
    this.pYaw = Math.PI;
  }

  /** Lo que el barrio tiene a mano para hablar, recoger o activar. */
  private questHere(): { prompt: string; use: () => void } | null {
    const near = (p: { x: number; y?: number; z: number }, r: number) => Math.hypot(this.px - p.x, this.pz - p.z) < r && Math.abs(this.py - (p.y ?? 0)) < 1.6;
    const d = this.district.id;
    const story = this.storyHere(near);
    if (story) return story;
    for (const s of SURVIVORS) {
      const at = this.people.place(s, this.collected);
      if (at && near(at, 2.2)) return { prompt: `[E] Hablar con ${s.name}`, use: () => this.talkTo(s) };
      if (s.district === d && s.errand.kind === 'traer' && this.collected.has(`hab_${s.id}`) && !this.collected.has(`enc_${s.id}`) && near(s.errand.at, 2.2)) {
        const { what, at: o } = s.errand;
        return { prompt: `[E] Recoger ${what}`, use: () => {
          this.mark(`enc_${s.id}`);
          gameAudio.pickup();
          this.reachFor(o.x, (o.y ?? 0) + 0.35, o.z);
          this.spawnBurst(o.x, (o.y ?? 0) + 0.5, o.z, 0x8fd18a, 14, 3);
          this.showBanner(`Tienes ${what} · Vuelve con ${s.name}`);
        } };
      }
    }
    const m = MISSIONS[d];
    const i = m.points.findIndex((p, k) => !this.collected.has(pointId(d, k)) && this.hold?.i !== k && near(p, 2.2));
    return i < 0 ? null : { prompt: `[E] ${m.verb}`, use: () => this.usePoint(i) };
  }

  private startHold(i: number) {
    const secs = MISSIONS[this.district.id].points[i]?.hold;
    if (!secs || this.hold) return;
    this.hold = { i, left: secs, next: 14 };
    this.pointRings(i);
    this.showBanner('El motor toma fuerza y se oye en toda la loma: aguanten un minuto cerca');
  }

  /** El motor solo avanza con alguien al lado; el ruido trae gente por tandas. */
  private updateHold(dt: number) {
    const h = this.hold;
    if (!h) return;
    const p = MISSIONS[this.district.id].points[h.i];
    if (!p || this.collected.has(pointId(this.district.id, h.i))) { this.hold = null; return; }
    const near = (q: Vec3) => Math.hypot(q.x - p.x, q.z - p.z) < 16 && Math.abs(q.y - (p.y ?? 0)) < 5;
    if (!near({ x: this.px, y: this.py, z: this.pz }) && !(this.mateHere && near(this.mate!.now!))) return;
    h.left = Math.max(0, h.left - dt);
    if (this.guest) return;
    if ((h.next -= dt) <= 0 && h.left > 6) {
      h.next = 14;
      gameAudio.electricZap();
      for (const [type, x, z] of p.foes) this.spawnEnemy(type, x, z, false);
      this.alertByNoise(p.x, p.z, 34);
    }
    if (h.left > 0) return;
    this.hold = null;
    this.finishPoint(h.i);
  }

  private usePoint(i: number) {
    const p = MISSIONS[this.district.id].points[i];
    this.reachFor(p.x, (p.y ?? 0) + (MISSIONS[this.district.id].kind === 'campana' ? 1.55 : 0.9), p.z);
    if (!p.hold) { this.pointRings(i); this.finishPoint(i); return; }
    this.send({ t: 'hold', i });
    this.startHold(i);
  }

  private finishPoint(i: number) {
    const d = this.district.id;
    const m = MISSIONS[d];
    this.mark(pointId(d, i));
    const count = m.points.filter((_, k) => this.collected.has(pointId(d, k))).length;
    if (count < m.points.length) {
      this.showBanner(`${m.title}: ${count} de ${m.points.length} · ¡Te oyeron!`);
      return;
    }
    this.mark(`mis_${d}`);
    this.skillPoints += MISSION_PH;
    this.score += 400;
    for (const [k, n] of Object.entries(m.reward) as Array<[keyof typeof m.reward, number]>) this.inventory[k] += n;
    gameAudio.radioChime();
    this.say('Mateo', m.done);
    this.showBanner(`Misión cumplida: ${m.title} (+${MISSION_PH} PH y provisiones)`);
  }

  /** Suena, echa chispas y atrae a los que están cerca. */
  private pointRings(i: number) {
    const m = MISSIONS[this.district.id];
    const p = m.points[i];
    if (m.kind === 'campana') gameAudio.rebarClang();
    else if (m.kind === 'caja') gameAudio.electricZap();
    else gameAudio.molotovBreak();
    this.spawnBurst(p.x, (p.y ?? 0) + 1.4, p.z, 0xffc864, 18, 3.6);
    if (this.guest) return;
    for (const [type, x, z] of p.foes) this.spawnEnemy(type, x, z, false);
    this.alertByNoise(p.x, p.z, 30);
  }

  private say(name: string, text: string) {
    this.talkNext = [];
    this.speak({ who: name, text });
  }

  private speak({ who, text }: Line) {
    this.talk = { name: who, text, left: 2.5 + text.length * 0.055 };
  }

  private talkTo(s: Survivor) {
    const done = this.collected;
    if (helped(done, s.id)) {
      this.say(s.name, this.people.leaving.has(s.id) ? s.thanks : s.settled);
      return;
    }
    if (!done.has(`hab_${s.id}`)) {
      this.mark(`hab_${s.id}`);
      this.say(s.name, s.ask);
      gameAudio.radioChime();
      this.spawnErrandFoes(s);
      return;
    }
    const paid = payErrand(s, this.inventory);
    if (paid) this.inventory = paid;
    else if (!done.has(`enc_${s.id}`)) {
      this.say(s.name, s.wait);
      return;
    }
    this.mark(`enc_${s.id}`, `sob_${s.id}`);
    this.people.leaving.add(s.id);
    this.skillPoints += 2;
    this.score += 250;
    if (s.id === 'yuli') { this.maxHp = this.healthCap(); this.hp = Math.min(this.maxHp, this.hp + 15); }
    this.say(s.name, s.thanks);
    gameAudio.heal();
    this.spawnBurst(this.px, this.py + 1, this.pz, 0x8fd18a, 18, 3.4);
    this.showBanner(`${s.name} se muda al refugio · ${s.perk} (+2 PH)`);
    this.rebuildActiveObstacles();
  }

  private updatePeople(dt: number) {
    this.updateHold(dt);
    if (this.talk && (this.talk.left -= dt) <= 0) {
      this.talk = null;
      const next = this.talkNext.shift();
      if (next) this.speak(next);
    }
    if (this.story === 'voz' && !this.guide && this.district.id === 'centro' && this.phase === 'explore' && (this.static -= dt) <= 0) {
      this.static = 4.5;
      gameAudio.from({ x: RADIO.x, y: 1, z: RADIO.z }, (a) => a.radioStatic(), 2.5);
    }
    this.people.update(dt, this.simTime, this.px, this.pz, this.collected, {
      zones: this.shelter.zones,
      alarm: this.phase === 'horde',
      guard: this.phase === 'horde' && this.goal?.signal ? (id) => this.guardAim(id) : null,
      gun: this.allyRig.gun,
      talking: this.talk?.name ?? null,
      walk: (who, to, goal, step) => this.walkStep({ ...who, y: 0 }, { ...to, y: 0 }, goal, step, 0.3),
    });
    for (const s of SURVIVORS) {
      const at = this.people.place(s, this.collected);
      if (at && Math.abs(this.py - (at.y ?? 0)) < 1.6 && !this.activeZipline) {
        // No se atraviesa a la gente.
        const d = Math.hypot(this.px - at.x, this.pz - at.z);
        if (d < 0.75 && d > 0.01) {
          this.px += ((this.px - at.x) / d) * (0.75 - d);
          this.pz += ((this.pz - at.z) / d) * (0.75 - d);
        }
      }
      if (this.guest || s.errand.kind !== 'limpiar' || s.district !== this.district.id || this.collected.has(`enc_${s.id}`) || !this.collected.has(`hab_${s.id}`)) continue;
      if (this.enemies.some((e) => e.errand === s.id && e.state !== 'dead')) continue;
      this.mark(`enc_${s.id}`);
      gameAudio.radioChime();
      this.showBanner(`Limpiaste ${s.errand.where} · Vuelve con ${s.name}`);
      this.saveGameState();
    }
  }

  private goalHud() {
    if (this.activeZipline) return null;
    const lesson = this.guide && GUIDE[this.guide.at];
    const urgent = this.phase === 'horde' ? this.hordeSpot()
      : lesson ? (this.guide!.foe && lesson.id === 'sigilo' ? { x: this.guide!.foe.x, z: this.guide!.foe.z, label: lesson.title } : lesson.spot ? { ...lesson.spot, label: lesson.title } : null) : this.streetSpot();
    if (lesson && !urgent) return null;
    if (this.phase === 'horde' && !urgent) return null;
    if (this.benchGoal && Math.hypot(this.benchGoal.x - this.px, this.benchGoal.z - this.pz) < 2.8) this.benchGoal = null;
    const g = urgent ? { ...urgent, kind: 'mision' as const } : this.mainGoal();
    if (!g) return null;
    if (this.hold) Object.assign(g, MISSIONS[this.district.id].points[this.hold.i], { kind: 'mision', label: `Aguanta junto al motor · ${Math.ceil(this.hold.left)} s` });
    return this.arrow(g);
  }

  /** Lo pendiente del barrio que no es de la historia. */
  private errand(): Goal | null {
    if (this.benchGoal) return { ...this.benchGoal, kind: 'mision', label: 'Mesa de trabajo' };
    const all = goalsFor(this.district.id, this.collected, this.foundNotes, this.district.loot);
    const g = nextGoal(this.storyLeft() ? all.filter((o) => o.kind !== 'mision') : all, this.px, this.pz);
    // Al limpiar un lugar, la meta es el infectado del encargo que quede más cerca.
    const foe = g?.kind === 'encargo' && this.enemies.filter((e) => e.errand && e.state !== 'dead').sort((a, b) => Math.hypot(a.x - this.px, a.z - this.pz) - Math.hypot(b.x - this.px, b.z - this.pz))[0];
    return foe && g.label === SURVIVORS.find((s) => s.id === foe.errand)!.task ? { ...g, x: foe.x, y: foe.y, z: foe.z } : g;
  }

  private storyLeft(): Goal[] | null {
    const list = this.story && !this.guide ? storyGoals(this.district.id, this.collected, this.district.passages) : [];
    return list.length ? list : null;
  }

  /** La historia manda; sin ella, lo que pida el barrio. */
  private mainGoal(): Goal | null {
    const s = this.storyLeft();
    return s ? nextGoal(s, this.px, this.pz) : this.errand();
  }

  private sideHud() {
    if (this.activeZipline || this.phase === 'horde' || this.guide || this.hold || !this.storyLeft()) return null;
    const g = this.errand();
    return g && this.arrow(g);
  }

  private arrow(g: Goal) {
    const dx = g.x - this.px;
    const dz = g.z - this.pz;
    const dy = (g.y ?? 0) - this.py;
    const sin = Math.sin(this.camYaw);
    const cos = Math.cos(this.camYaw);
    return {
      x: g.x, z: g.z, kind: g.kind,
      label: `${g.label}${dy > 2.2 ? ' · arriba' : dy < -2.2 ? ' · abajo' : ''}`,
      dist: Math.round(Math.hypot(dx, dz)),
      angle: Math.round((Math.atan2(dx * cos - dz * sin, -dx * sin - dz * cos) * 180) / Math.PI),
    };
  }

  private spawnEnemy(type: EnemyType, x: number, z: number, fromWave: boolean, id = this.nextEnemyId++): EnemyEntity {
    const rig = buildEnemyMesh(type, this.textures.contactShadowMap);
    const diffMeta = DIFFICULTY_META[this.difficulty];
    const bossMeta = type === 'jefe' ? getBossMetaForWave(this.wave) : null;
    if (bossMeta) {
      rig.root.scale.setScalar(bossMeta.scale / 1.85);
      this.activeBossName = bossMeta.name;
    }
    const y = this.nav.floor(x, z);
    rig.root.position.set(x, y, z);
    const waveMult = (1 + (Math.min(this.wave, STORY_TOP.power) - 1) * 0.14) * diffMeta.enemyHpMult;
    const stats =
      type === 'jefe'
        ? { hp: bossMeta?.hpBase ?? 580, posture: this.wave === 2 ? 150 : 260, speed: this.wave === 2 ? 4.8 : 3.25, dmg: this.wave === 2 ? 28 : 38 }
        : type === 'errante'
          ? { hp: 74, posture: 70, speed: 4.5, dmg: 14 }
          : type === 'chasqueador'
            ? { hp: 115, posture: 95, speed: 5.2, dmg: 24 }
            : type === 'bruto'
              ? { hp: 240, posture: 165, speed: 3.3, dmg: 30 }
              : type === 'trepador'
                ? { hp: 50, posture: 45, speed: 5.4, dmg: 16 }
                : { hp: 88, posture: 80, speed: 3.9, dmg: 18 };
    if (type === 'jefe') {
      gameAudio.bossRoar();
      this.showBanner(`¡${this.activeBossName.toUpperCase()} ha aparecido!`);
      this.setAllyCallout(`¡Atención, ${this.activeBossName} en zona!`);
    }
    this.scene.add(rig.root);
    this.lights.add(rig.root);
    const e: EnemyEntity = {
      id,
      prey: this.me,
      grudge: 0,
      holdUntil: 0,
      type,
      rig,
      x,
      z,
      y,
      yaw: Math.random() * Math.PI * 2,
      hp: Math.round(stats.hp * waveMult),
      maxHp: Math.round(stats.hp * waveMult),
      posture: stats.posture,
      maxPosture: stats.posture,
      disarmed: false,
      shamble: pickShamble(type, (id * 0.618) % 1),
      trip: 0,
      tripIn: 3 + Math.random() * 10,
      speed: stats.speed,
      damage: stats.dmg,
      state: fromWave ? 'chase' : 'patrol',
      alert: fromWave ? 1 : 0,
      stateTimer: 0,
      attackCooldown: 0.4 + Math.random() * 0.5,
      hitFlash: 0,
      shoveX: 0,
      shoveZ: 0,
      dazed: false,
      walkPhase: Math.random() * 6,
      patrolX: x,
      patrolZ: z,
      hasToken: false,
      chargeVx: 0,
      chargeVz: 0,
      burnTimer: 0,
      koTimer: 0,
      fromWave,
      avatar: null,
      track: { x, z, vx: 0, vz: 0, slope: 0 },
      mind: {
        home: { x, z }, to: null, going: 0, wait: Math.random() * 4, eats: false, sees: false, seesIn: Math.random() * 0.15, lost: 0, seen: { x, z },
        search: 0, spots: null, role: 'presiona', roleIn: 0, cover: null, pack: false, flee: null, fled: false, stalk: 5, rival: null, rivalIn: Math.random() * 0.4,
      },
    };
    this.enemies.push(e);
    void this.dressEnemy(e);
    return e;
  }

  private spawnWaveEnemies(wave: number, goal = goalOf(wave)) {
    const comp = getWaveComposition(Math.min(wave, STORY_TOP.size));
    let idx = 0;
    for (const group of comp) {
      for (let i = 0; i < group.count; i++) {
        // Con dos entradas, uno de cada dos da la vuelta por el callejón.
        const alley = twoGates(goal) && group.type !== 'jefe' && idx % 2 === 1;
        const [ax, az] = ALLEY_SPAWNS[(idx >> 1) % ALLEY_SPAWNS.length];
        const pt = alley ? { x: ax, z: az } : ENEMY_SPAWN_POINTS[idx % ENEMY_SPAWN_POINTS.length];
        idx++;
        const e = this.spawnEnemy(
          group.type,
          pt.x + (Math.random() - 0.5) * (alley ? 1.5 : 4),
          pt.z + (Math.random() - 0.5) * 4,
          true
        );
        if (alley) e.gate = 'callejon';
      }
    }
  }

  // === Mobility, Combat, Executions, Stealth ===

  private startSlide() {
    this.stamina -= 15;
    this.slideTimer = 0.46;
    this.isCrouching = true;
    const { mx, mz } = this.getMoveInputVector();
    this.slideDir = Math.hypot(mx, mz) > 0.1 ? { x: mx, z: mz } : { x: Math.sin(this.pYaw), z: Math.cos(this.pYaw) };
    gameAudio.slide();
    this.spawnBurst(this.px, this.py + 0.1, this.pz, 0x9c927d, 8, 2.2);
  }

  private pace() {
    return Math.hypot(this.avatarPrev.vx, this.avatarPrev.vz);
  }

  private leave() {
    this.airRun = this.pace() > 3.4;
    this.grounded = false;
    this.vy = JUMP_SPEED;
    this.landTimer = 0;
  }

  private startVault(vt: VaultTarget, pace: number) {
    this.jumpBuffer = 0;
    this.stamina -= 10;
    this.vaultMove = {
      from: { x: this.px, y: this.py, z: this.pz },
      to: { x: vt.targetX, y: vt.landY, z: vt.targetZ },
      edge: { x: vt.edgeX, y: vt.edgeY, z: vt.edgeZ },
      over: vt.landY < vt.edgeY,
    };
    this.vaultDur = moveDuration(this.vaultMove) / pace / (this.perk('obra') ? 1.25 : 1);
    this.vaultTimer = this.vaultDur;
    this.vy = 0;
    this.syncWeaponVisibility();
    gameAudio.vault();
    gameAudio.effort(this.profile.body, 0.5);
  }

  private tryDodge() {
    if (this.hp <= 0 || this.dodgeTimer > 0 || this.dodgeCooldown > 0 || this.vaultTimer > 0 || this.execTimer > 0) return;
    const { mx, mz } = this.getMoveInputVector();
    let foe: EnemyEntity | null = null;
    for (const e of this.enemies) {
      if (e.state === 'dead' || e.state === 'patrol' || Math.abs(e.y - this.py) > 1.6) continue;
      const d = Math.hypot(e.x - this.px, e.z - this.pz);
      if (d < 7 && (!foe || d < Math.hypot(foe.x - this.px, foe.z - this.pz))) foe = e;
    }
    const held = this.isAiming || this.isGuarding;
    const face = held ? this.camYaw + Math.PI : foe ? Math.atan2(foe.x - this.px, foe.z - this.pz) : this.pYaw;
    this.dodge = pickDodge(mx, mz, face, this.grounded && (held || foe !== null));
    const d = DODGES[this.dodge];
    if (this.stamina < d.stamina) return;
    this.stamina -= d.stamina;
    this.dropAct();
    this.dodgeTimer = d.secs;
    this.dodgeCooldown = d.rest;
    this.isCrouching = false;
    this.slideTimer = 0;
    if (this.dodge !== 'rodada') {
      const len = Math.hypot(mx, mz);
      this.dodgeDir = len > 0.1 ? { x: mx / len, z: mz / len } : { x: -Math.sin(face), z: -Math.cos(face) };
      this.pYaw = face;
    } else if (Math.hypot(mx, mz) > 0.1) {
      this.dodgeDir = { x: mx, z: mz };
      this.pYaw = Math.atan2(mx, mz);
    } else {
      this.dodgeDir = { x: Math.sin(this.pYaw), z: Math.cos(this.pYaw) };
    }
    gameAudio.dodge();
    this.spawnBurst(this.px, this.py + 0.18, this.pz, 0x9c927d, 6, 2.5);
  }

  private tryParry() {
    if (this.parryCooldown > 0 || this.execTimer > 0) return;
    this.parryTimer = 0.34;
    this.parryCooldown = 0.62;
    gameAudio.meleeSwing(false);
    this.emitHud();
  }

  private tryExecutionOrStealth(): boolean {
    if (this.execTimer > 0 || this.vaultTimer > 0 || this.activeZipline || this.grabEnemy) return false;
    // 1. Cinematic Execution on posture-broken / staggered enemy!
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      if (canExecuteEnemy({ playerX: this.px, playerZ: this.pz, enemyX: e.x, enemyZ: e.z, enemyState: e.state })) {
        this.startFinish(e, true);
        this.addCallout(e.x, e.y + 2.1, e.z, '¡EJECUCIÓN!', 'exec');
        this.showBanner('¡Ejecución cuerpo a cuerpo!');
        return true;
      }
    }
    // 2. Stealth Takedown behind unaware enemy
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      if (
        canStealthTakedown({
          playerX: this.px, playerZ: this.pz, enemyX: e.x, enemyZ: e.z,
          enemyYaw: e.yaw, enemyState: e.state, isCrouching: this.isCrouching,
        })
      ) {
        this.startFinish(e, false);
        this.addCallout(e.x, e.y + 2.0, e.z, '¡SIGILO!', 'exec');
        this.showBanner('¡Eliminación silenciosa!');
        return true;
      }
    }
    return false;
  }

  /** Remate según el arma y según se le llegue de frente o por la espalda. */
  private startFinish(e: EnemyEntity, loud: boolean) {
    const weapon = isMeleeWeapon(this.weapon) ? this.weapon : this.loadout.golpe;
    const big = e.type === 'bruto' || e.type === 'jefe';
    const toMe = Math.atan2(this.px - e.x, this.pz - e.z);
    // A los grandes no se les rodea el cuello: siempre de frente.
    const behind = !big && Math.cos(toMe - e.yaw) < -0.2;
    const f = FINISHERS[weapon][behind ? 'back' : 'front'];
    this.dropAct();
    this.swap = null;
    this.swing = null;
    this.meleeAnimTimer = this.slideTimer = this.dodgeTimer = this.reloadTimer = 0;
    this.isCrouching = false;
    this.execTarget = e;
    this.execTimer = finisherSecs(f);
    this.takedown = { f, weapon, t: 0, hit: false, side: behind ? -1 : 1, loud, from: { x: this.px, z: this.pz } };
    e.hasToken = false;
    e.chargeVx = e.chargeVz = e.shoveX = e.shoveZ = 0;
    e.rig.telegraphMesh.visible = false;
    if (e.rig.laserLine) e.rig.laserLine.visible = false;
    if (!behind) e.yaw = toMe;
    this.syncWeaponVisibility();
    gameAudio.meleeSwing(true);
    gameAudio.effort(this.profile.body, 0.6);
  }

  private stepFinish(dt: number) {
    const s = this.takedown;
    const e = this.execTarget;
    this.execTimer -= dt;
    if (!s || this.hp <= 0 || this.execTimer <= 0) return this.endFinish();
    s.t += dt;
    // Ya muerto, lo que sigue es soltar y reponerse.
    if (!e) return s.done ? undefined : this.endFinish();
    this.isMoving = this.isSprinting = false;
    // Se acomoda a la distancia justa en un instante; el resto del tiempo queda plantado.
    const k = THREE.MathUtils.smoothstep(s.t, 0, 0.14);
    const gap = s.f.gap * (s.side > 0 ? e.rig.root.scale.x : 1) * s.side;
    const res = resolveCircleAABB(
      THREE.MathUtils.lerp(s.from.x, e.x + Math.sin(e.yaw) * gap, k), THREE.MathUtils.lerp(s.from.z, e.z + Math.cos(e.yaw) * gap, k), this.py, 0.3, this.activeObstacles);
    this.px = res.x;
    this.pz = res.z;
    this.floorY = this.py = res.floorY;
    this.pYaw = s.side > 0 ? e.yaw + Math.PI : e.yaw;
    const dir = { x: Math.sin(this.pYaw), z: Math.cos(this.pYaw) };
    if (!s.hit && s.t >= s.f.hit) {
      s.hit = true;
      if (s.loud) gameAudio.execution();
      else gameAudio.stealthKill();
      this.jolt(s.loud ? 0.55 : 0.3);
      this.hitstopTimer = s.f.choke ? 0 : 0.08;
      if (!s.f.choke) {
        if (isBlade(s.weapon)) gameAudio.gash();
        else gameAudio.impact(1, s.weapon === 'varilla');
        this.strike(e, dir.x, dir.z, 0.8, s.f.point ? 0 : 1);
        e.shoveX = e.shoveZ = 0;
      }
    }
    if (e.state !== 'dead' && s.t >= s.f.kill) {
      const had = e.hp;
      this.damageEnemy(e, e.type === 'bruto' ? 160 : 999, true, true, 'FIN');
      if ((e.state as EnemyAIState) === 'dead') e.fall = finisherFall(s.f.fall, dir, e.yaw);
      else {
        e.state = 'stagger';
        e.dazed = true;
        e.stateTimer = 0.7;
      }
      this.tell(e, { dmg: had - e.hp, crit: true, fall: e.fall, ...(e.hp > 0 && { stun: 0.7, dazed: true }) });
      this.execTarget = null;
      s.done = true;
    }
  }

  private endFinish() {
    this.execTimer = 0;
    this.execTarget = null;
    if (!this.takedown) return;
    this.takedown = null;
    this.syncWeaponVisibility();
  }

  /** Empieza un gesto de manos, si no hay otro en curso. */
  private startAct(kind: 'recoger' | 'curar' | 'lanzar' | 'reparar', secs: number, doneAt: number, done: (() => void) | null, at?: Vec3, held?: THREE.Object3D) {
    if (this.act && this.act.kind !== 'recoger') return false;
    this.dropAct();
    this.act = { kind, t: 0, secs, doneAt, done, at, held };
    return true;
  }

  private stepAct(dt: number) {
    const a = this.act;
    if (!a) return;
    a.t += dt / a.secs;
    if (a.done && a.t >= a.doneAt) {
      const done = a.done;
      a.done = null;
      done();
    }
    if (a.t >= 1) this.act = null;
  }

  /** Lo interrumpe: lo que se iba a gastar no se gasta. Lo recogido ya es de quien juega. */
  private dropAct() {
    const a = this.act;
    this.act = null;
    if (!a) return;
    if (a.kind === 'recoger') a.done?.();
    if (a.done && a.held) this.scrap(a.held);
  }

  private scrap(o: THREE.Object3D) {
    o.removeFromParent();
    o.traverse((c) => { const m = c as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose(); });
  }

  /** Estira la mano hacia algo que está ahí. */
  private reachFor(x: number, y: number, z: number, done: (() => void) | null = null, turn = true) {
    if (turn) this.pYaw = Math.atan2(x - this.px, z - this.pz);
    if (!this.startAct('recoger', 0.62, 0.45, done, { x, y, z })) done?.();
  }

  private tryInteract() {
    if (this.activeZipline || this.execTimer > 0) return;
    if (this.grabEnemy) {
      this.struggleGrabEscape();
      return;
    }
    if (this.mateDownNear()) {
      this.pYaw = Math.atan2(this.mate!.x - this.px, this.mate!.z - this.pz);
      if (this.startAct('reparar', DOWN.help, 0.96, () => {
        if (!this.mateDownNear()) return;
        this.send({ t: 'revive' });
        gameAudio.heal();
        this.showBanner(`Levantaste a ${this.mate?.name}`);
      })) this.showBanner('Quédate quieto mientras lo levantas');
      return;
    }
    const duty = this.goalHere();
    if (duty) return duty.use();
    if (this.tryExecutionOrStealth()) return;
    const way = this.nearPassage();
    if (way) {
      void this.travel(way);
      return;
    }
    // Zipline interaction
    for (const zDef of this.district.ziplines) {
      if (Math.hypot(this.px - zDef.startX, this.pz - zDef.startZ) < 2.6 && Math.abs(this.py - zDef.startY) < 1.8) {
        if (zDef.cabin && !this.runs(zDef)) {
          this.showBanner(this.blackout() ? 'Apagón: el cable no se mueve. Ve a pie o arregla la caja de luz' : 'Sin corriente: hay que prender los motores del cable');
          return;
        }
        if (zDef.cabin && this.mateRide) {
          this.showBanner('Espera a que llegue la cabina');
          return;
        }
        this.activeZipline = zDef;
        this.ziplineT = 0;
        if (zDef.cabin) {
          gameAudio.ziplineWhoosh();
          this.send({ t: 'board', line: zDef.id });
          this.boardCabin(zDef);
        } else this.grabZipline(zDef);
        this.emitHud();
        return;
      }
    }
    const passing = this.streetHere();
    if (passing) return passing.use();
    // Dynamic flare supply crate interaction
    if (this.dynamicEvent?.kind === 'flare' && Math.hypot(this.px - this.dynamicEvent.x, this.pz - this.dynamicEvent.z) < 2.8) {
      this.inventory.pistolAmmo += 8;
      this.inventory.shotgunAmmo += 3;
      this.inventory.crossbowBolts += 3;
      this.inventory.sporeBombs += 1;
      this.inventory.bandages += 1;
      this.score += 180;
      this.clearDynamicEvent();
      this.send({ t: 'flare', f: null });
      gameAudio.pickup();
      this.reachFor(this.px + Math.sin(this.pYaw) * 0.5, this.py + 0.4, this.pz + Math.cos(this.pYaw) * 0.5);
      this.spawnBurst(this.px, this.py + 0.8, this.pz, 0xff9f38, 16, 4.2);
      this.showBanner('¡Suministro de bengala asegurado! (+Munición, +Esporas, +Venda)');
      this.saveGameState();
      this.emitHud();
      return;
    }
    // Story note / recording tape interaction
    for (const note of this.district.notes) {
      if (this.foundNotes.includes(note.id)) continue;
      if (Math.hypot(this.px - note.x, this.pz - note.z) < 2.5 && Math.abs(this.py - (note.y ?? 0)) < 2.0) {
        this.foundNotes.push(note.id);
        this.send({ t: 'note', id: note.id });
        const nm = this.noteMeshes.get(note.id);
        this.reachFor(note.x, (note.y ?? 0) + 0.75, note.z, () => { if (nm) nm.visible = false; });
        this.score += 110;
        this.skillPoints += 1;
        gameAudio.tapePickup();
        this.spawnBurst(note.x, (note.y ?? 0) + 0.5, note.z, 0x7ae3d8, 14, 3.2);
        const clue = CLUES[note.id] && !this.collected.has(CLUES[note.id]);
        this.showBanner(`Nota encontrada: «${note.title}» (+1 PH)${clue ? ' · Dice dónde hay un alijo' : ''} · Pulsa [J] para leer`);
        this.saveGameState();
        this.emitHud();
        return;
      }
    }
    const quest = this.questHere();
    if (quest) {
      quest.use();
      this.saveGameState();
      this.emitHud();
      return;
    }
    const nearDoorDef = findNearestDoor(this.px, this.pz, this.district.doors);
    if (nearDoorDef) {
      const dv = this.world.doorVisuals.find((d) => d.def.id === nearDoorDef.id);
      if (dv) {
        dv.isOpen = !dv.isOpen;
        this.send({ t: 'door', id: dv.def.id, open: dv.isOpen });
        gameAudio.doorCreak(dv.isOpen);
        this.reachFor(nearDoorDef.hingeX, this.py + 1.05, nearDoorDef.hingeZ, null, false);
        this.rebuildActiveObstacles();
        this.showBanner(dv.isOpen ? `${dv.def.label} abierta` : `${dv.def.label} cerrada`);
        this.emitHud();
        return;
      }
    }
    const gate = this.atGate();
    if (gate) {
      this.toggleGate(gate);
      return;
    }
    if (this.atArmory()) {
      this.setScreen('crafting');
      return;
    }
    if (this.atWardrobe()) {
      this.setScreen('wardrobe');
      return;
    }
    if (this.workbench() === 'mesa') {
      this.setScreen('crafting');
      return;
    }
    for (const l of this.lootNodes) {
      if (l.collected) continue;
      if (Math.hypot(this.px - l.x, this.pz - l.z) < 2.4 && Math.abs(this.py - l.y) < 2.2) {
        l.collected = true;
        this.mark(l.id);
        this.reachFor(l.x, l.y + 0.3, l.z, () => { l.mesh.visible = false; });
        if (l.garment) {
          const g = GARMENTS[l.garment];
          const worn = this.perk(l.garment);
          this.score += 90;
          gameAudio.pickup();
          this.spawnBurst(l.x, l.y + 0.5, l.z, 0x9fe08a, 14, 3.0);
          this.showBanner(`${g.name}: ${g.perk}${worn ? '' : ' · Cámbiate en el armario del refugio'}`);
          this.saveGameState();
          this.emitHud();
          return;
        }
        // El chaleco tiene dónde guardar un poco más.
        const ammo = (n: number) => (this.perk('chaleco') ? Math.ceil(n * 1.25) : n);
        const gained: string[] = [];
        const addRes = (k: ResourceId, lbl: string) => {
          const amt = l.items[k];
          if (amt) {
            this.inventory[k] += amt;
            gained.push(`+${amt} ${lbl}`);
          }
        };
        addRes('scrap', 'Chatarra');
        addRes('wood', 'Madera');
        addRes('cloth', 'Tela');
        addRes('alcohol', 'Alcohol');
        addRes('gunpowder', 'Pólvora');
        addRes('herbs', 'Hierbas');
        if (l.items.pistolAmmo) {
          this.inventory.pistolAmmo += ammo(l.items.pistolAmmo);
          gained.push(`+${ammo(l.items.pistolAmmo)} 9mm`);
        }
        if (l.items.shotgunAmmo) {
          this.inventory.shotgunAmmo += ammo(l.items.shotgunAmmo);
          gained.push(`+${ammo(l.items.shotgunAmmo)} Cartuchos`);
        }
        if (l.items.arrows) {
          this.inventory.arrows += ammo(l.items.arrows);
          gained.push(`+${ammo(l.items.arrows)} Flechas`);
        }
        if (l.id === 'loot_park_military') {
          this.inventory.crossbowBolts += 4;
          this.inventory.sporeBombs += 2;
          gained.push('+4 Virotes', '+2 Esporas');
        }
        this.score += l.rare ? 90 : 30;
        if (l.id === 'loot_farmacia') this.advanceRadioMission('loot_farmacia', 1);
        gameAudio.pickup();
        this.spawnBurst(l.x, l.y + 0.5, l.z, l.rare ? 0xffe07d : 0xe8b948, l.rare ? 14 : 8, 3.0);
        this.showBanner(`${l.rare ? 'Alijo raro' : 'Saqueo'}: ${gained.join(' · ')}`);
        this.saveGameState();
        this.emitHud();
        return;
      }
    }
    const zone = this.zoneHere();
    if (zone) this.useZone(zone.id);
  }

  private unarm(e: EnemyEntity) {
    if (e.disarmed) return;
    e.disarmed = true;
    e.damage = Math.max(8, Math.round(e.damage * 0.55));
    if (e.rig.rifleMesh) e.rig.rifleMesh.visible = false;
    if (e.rig.laserLine) e.rig.laserLine.visible = false;
  }

  private disarmRaider(e: EnemyEntity) {
    if (e.disarmed || e.type !== 'saqueador') return;
    this.unarm(e);
    this.inventory.pistolAmmo += 3;
    gameAudio.disarm();
    this.addCallout(e.x, e.y + 2.2, e.z, 'DESARMADO', 'disarm');
    this.showBanner('¡Saqueador desarmado! (+3 munición 9mm)');
  }

  private tryPrimaryAttack() {
    if (this.attackCooldown > 0 || this.vaultTimer > 0 || this.dodgeTimer > 0 || this.execTimer > 0 || this.act?.kind === 'lanzar' || !this.weaponReady()) return;
    if (this.isCrouching && this.tryExecutionOrStealth()) return;

    const meta = getEffectiveWeaponStats(this.weapon, this.inventory);
    if (this.act?.kind === 'curar') this.dropAct();
    if (meta.isMelee && isMeleeWeapon(this.weapon)) {
      if (this.stamina < meta.staminaCost) return;
      this.stamina -= meta.staminaCost;
      this.meleeComboStep = this.meleeComboReset > 0 ? (this.meleeComboStep % 3) + 1 : 1;
      this.meleeComboReset = 0.95;
      this.swingMove = SWINGS[this.weapon][this.meleeComboStep - 1];
      this.meleeAnimDur = meta.cooldown * (this.swingMove.slow ?? 1);
      this.meleeAnimTimer = this.meleeAnimDur;
      this.attackCooldown = this.meleeAnimDur * 0.9;
      gameAudio.meleeSwing(this.weapon !== 'machete' || this.meleeComboStep === 3);

      // Se encara al que está al alcance, para no golpear el aire por unos grados.
      const foe = this.meleeFoe(meta.range + 0.7);
      if (foe) this.pYaw = Math.atan2(foe.x - this.px, foe.z - this.pz);
      const contact = swingContact(this.meleeAnimDur);
      this.swing = { t: contact, contact, stats: meta };
      this.emitHud();
      return;
    }

    if (isRangedWeapon(this.weapon)) this.fireRanged(this.weapon);
  }

  /** Enemigo más cercano hacia donde mira quien juega. */
  private meleeFoe(reach: number): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    for (const e of this.enemies) {
      if (e.state === 'dead' || Math.abs(e.y - this.py) > 1.6) continue;
      const d = Math.hypot(e.x - this.px, e.z - this.pz);
      if (d > reach || ((e.x - this.px) * Math.sin(this.pYaw) + (e.z - this.pz) * Math.cos(this.pYaw)) / (d || 1) < 0.3) continue;
      if (!best || d < Math.hypot(best.x - this.px, best.z - this.pz)) best = e;
    }
    return best;
  }

  private stepSwing(dt: number) {
    const s = this.swing;
    if (!s) return;
    if (this.dodgeTimer > 0) {
      this.swing = null;
      return;
    }
    // El paso adelante acompaña al arma; contra alguien ya cerca no hace falta.
    const foe = this.meleeFoe(1.05);
    if (!foe) {
      const step = (0.45 * Math.min(dt, s.t)) / s.contact;
      const lunge = resolveCircleAABB(this.px + Math.sin(this.pYaw) * step, this.pz + Math.cos(this.pYaw) * step, this.py, 0.44, this.activeObstacles);
      this.px = lunge.x;
      this.pz = lunge.z;
    }
    s.t -= dt;
    if (s.t > 0) return;
    this.swing = null;
    this.landMelee(s.stats);
  }

  private landMelee(meta: ReturnType<typeof getEffectiveWeaponStats>) {
    const fwdX = Math.sin(this.pYaw);
    const fwdZ = Math.cos(this.pYaw);
    const heavy = this.weapon !== 'machete' || this.meleeComboStep === 3;
    let killed = false;
    let hitAny = false;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const dx = e.x - this.px;
      const dz = e.z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist > meta.range + (e.type === 'bruto' ? 0.55 : 0.25)) continue;
      const dot = (dx * fwdX + dz * fwdZ) / (dist || 1);
      if (dot < -0.15) continue;

      hitAny = true;
      const meleeKey = isMeleeWeapon(this.weapon) ? this.weapon : 'machete';
      const curDur = this.inventory.weaponDurability[meleeKey];
      const calc = getMeleeDamage(
        this.weapon,
        this.meleeComboStep,
        this.inventory.meleeLevel,
        e.state === 'stagger',
        curDur,
        this.unlockedSkills.includes('stealth_blade')
      );
      const had = e.hp;
      const armed = !e.disarmed;
      e.posture -= calc.postureDamage;
      if (shouldDisarmOnHit(this.weapon, e.type, e.disarmed, false) && Math.random() < 0.65) {
        this.disarmRaider(e);
      }
      this.damageEnemy(e, calc.damage, false, calc.isCrit, `${calc.damage}${calc.isCrit ? '!' : ''}`);

      // Knockback & posture break stagger
      killed ||= e.hp <= 0;
      this.strike(e, dx / (dist || 1), dz / (dist || 1), heavy ? 1 : 0.55, this.swingMove.side);
      e.hurt = this.swingMove.hurt;
      if (e.hp > 0 && e.posture <= 0) {
        e.state = 'stagger';
        e.dazed = true;
        e.stateTimer = 1.9;
        e.posture = e.maxPosture;
        this.addCallout(e.x, e.y + 2.35, e.z, 'ATURDIDO [E]', 'parry');
      } else if (e.hp > 0) {
        e.state = 'stagger';
        e.dazed = false;
        e.stateTimer = heavy ? 0.52 : 0.4;
      }
      this.tell(e, {
        dmg: had - e.hp, crit: calc.isCrit, text: `${calc.damage}`, posture: calc.postureDamage, hurt: e.hurt, disarm: armed && e.disarmed,
        push: { x: dx / (dist || 1), z: dz / (dist || 1), power: heavy ? 1 : 0.55, side: this.swingMove.side, blade: isBlade(this.weapon), at: [] },
        stun: e.stateTimer, dazed: e.dazed, fall: e.fall,
      });
    }
    if (hitAny) {
      if (isMeleeWeapon(this.weapon)) {
        const nextDur = drainMeleeDurability(
          this.inventory.weaponDurability[this.weapon],
          heavy,
          this.unlockedSkills.includes('combat_steady')
        );
        this.inventory.weaponDurability[this.weapon] = nextDur;
        if (nextDur === 0) this.showBanner(`¡${WEAPON_META[this.weapon].name} dañada! Repara con [U]`);
        else if (nextDur <= 24) this.showBanner(`Desgaste alto (${nextDur}%) · Pulsa [U] para reparar`);
      }
      gameAudio.impact(heavy ? 1 : 0.6, this.weapon === 'varilla');
      if (isBlade(this.weapon)) gameAudio.gash();
      // Todo se frena un instante en el contacto: ahí se siente el peso.
      this.hitstopTimer = (heavy ? 0.1 : 0.06) + (killed ? 0.05 : 0);
      this.jolt(heavy ? 0.5 : 0.28);
      const side = this.swingMove.side;
      this.kickYaw = side * (heavy ? 0.03 : 0.016);
      this.kickRoll = side * (heavy ? 0.035 : 0.018);
      this.hitMarker = 0.24;
      this.hitMarkerCrit = this.meleeComboStep === 3;
    }
    this.alertByNoise(this.px, this.pz, meta.noiseRadius);
    this.emitHud();
  }

  /** Lo que el golpe le hace al cuerpo: empujón, sacudida, sangre hacia donde iba y queja. `side`: por dónde venía el arma. */
  private strike(e: EnemyEntity, dirX: number, dirZ: number, power: number, side = 0, at: Vec3[] = [], blade = isBlade(this.weapon)) {
    const weight = e.type === 'jefe' ? 0.22 : e.type === 'bruto' ? 0.45 : 1;
    const speed = (3 + 5.5 * power + (e.hp <= 0 ? 2.5 : 0)) * weight;
    e.shoveX = dirX * speed;
    e.shoveZ = dirZ * speed;
    // La sacudida va con el arma: de lado y hacia atrás.
    e.avatar?.flinch(dirX - dirZ * side * 0.8, dirZ + dirX * side * 0.8, (0.35 + 0.5 * power) * Math.sqrt(weight));
    if (e.state === 'dead') {
      e.fall = { x: dirX, z: dirZ, power: power * weight };
      // Al cuerpo lo mueve su propia caída.
      if (e.avatar) e.shoveX = e.shoveZ = 0;
    }
    const hue = BLOOD[e.type === 'saqueador' ? 'vivo' : 'infectado'];
    if (e.avatar) {
      if (at.length) for (const p of at) e.avatar.wound(_v3.set(p.x, p.y, p.z), 0.055 + 0.035 * power);
      else {
        // Un tajo o un golpe cruza el cuerpo: tres puntos en la línea del arma.
        const y = e.y + (1.18 + Math.random() * 0.3) * e.rig.root.scale.x;
        const tilt = side * (0.06 + Math.random() * 0.1);
        for (const k of blade && side ? [-1, 0, 1] : [0]) e.avatar.wound(_v3.set(e.x - dirX * 0.18 - dirZ * k * 0.11, y + k * tilt, e.z - dirZ * 0.18 + dirX * k * 0.11), 0.06 + 0.04 * power + (k ? 0 : 0.02));
      }
    }
    const toward = Math.atan2(dirX - dirZ * side * 0.5, dirZ + dirX * side * 0.5);
    this.bleedOn(e.x + Math.sin(toward) * 0.2, e.y, e.z + Math.cos(toward) * 0.2, toward, 0.45 + 0.75 * power, hue);
    this.poseEnemy(e, 0.02);
    this.spawnBurst(e.x - dirX * 0.2, e.y + 1.3, e.z - dirZ * 0.2, hue, Math.round(10 + 14 * power), 3.2, { x: dirX * 3.4 - dirZ * side * 2, z: dirZ * 3.4 + dirX * side * 2 });
    if (e.hp > 0) gameAudio.from(e, (a) => a.hurtVoice(e.type), 1.6);
  }

  /** Mancha el piso si ahí hay piso a la misma altura. */
  private bleedOn(x: number, y: number, z: number, yaw: number, size: number, hue: number) {
    const mid = floorUnder(x + Math.sin(yaw) * size * 0.6, z + Math.cos(yaw) * size * 0.6, y + 0.5, this.activeObstacles);
    if (Math.abs(mid - y) < 0.1) this.blood.spray(x, y, z, yaw, size, hue);
  }

  private startReload() {
    if (!this.weaponReady() || !isRangedWeapon(this.weapon) || this.reloadTimer > 0 || !canReload(this.inventory, this.weapon)) return;
    this.reloadTimer = getWeaponReloadDuration(this.weapon);
    gameAudio.reloadMechanical(this.weapon, this.reloadTimer);
    this.emitHud();
  }

  private fireRanged(weapon: RangedWeaponId) {
    if (this.reloadTimer > 0) return;
    if (this.inventory.mag[weapon] <= 0) {
      if (canReload(this.inventory, weapon)) this.startReload();
      else this.showBanner(`Sin munición para ${WEAPON_META[weapon].name}`);
      return;
    }
    const meta = getEffectiveWeaponStats(weapon, this.inventory);
    const spec = RANGED_SPECS[weapon];
    this.inventory.mag = { ...this.inventory.mag, [weapon]: this.inventory.mag[weapon] - 1 };
    this.attackCooldown = meta.cooldown;

    if (weapon === 'pistol' && this.inventory.weaponMods.pistolSilencer) gameAudio.silencedShot();
    else gameAudio.gunshot(weapon === 'ballesta' ? 'bow' : weapon);
    this.alertByNoise(this.px, this.pz, meta.noiseRadius);
    this.pYaw = this.camYaw + Math.PI;

    const spread = computeSpread(weapon, this.isAiming, this.isMoving, this.bloom);
    const aim = this.getAimDir();
    const hits = new Map<EnemyEntity, { damage: number; posture: number; head: boolean; legs: boolean; at: Vec3[] }>();
    let end: Vec3 | null = null;
    for (let p = 0; p < spec.pellets; p++) {
      const shot = this.traceShot(spreadDir(aim, spread), meta.range);
      end ??= shot.end;
      if (shot.enemy && shot.zone) {
        const res = computeRangedDamage(weapon, shot.zone, this.inventory, this.unlockedSkills);
        const acc = hits.get(shot.enemy) ?? { damage: 0, posture: 0, head: false, legs: false, at: [] };
        if (acc.at.length < 4) acc.at.push(shot.end);
        acc.damage += res.damage;
        acc.posture += res.postureDamage;
        acc.head ||= res.isHeadshot;
        acc.legs ||= shot.zone === 'legs';
        hits.set(shot.enemy, acc);
      } else if (shot.hitWorld) {
        this.spawnBurst(shot.end.x, shot.end.y, shot.end.z, 0xb9ab8c, spec.pellets > 1 ? 2 : 6, 2.4);
      }
    }

    for (const [e, hit] of hits) {
      const had = e.hp;
      e.posture -= hit.posture;
      if (hit.head) {
        gameAudio.headshot();
        this.hitstopTimer = 0.045;
      }
      this.damageEnemy(e, hit.damage, false, hit.head, hit.head ? `CRÍTICO ${hit.damage}` : `${hit.damage}`);
      if (e.posture <= 0 && e.state !== 'dead') {
        e.state = 'stagger';
        e.dazed = true;
        e.stateTimer = 1.8;
        e.posture = e.maxPosture;
      }
      if (hit.legs && e.type !== 'bruto' && e.type !== 'jefe') this.tripUp(e);
      this.strike(e, aim.x, aim.z, weapon === 'shotgun' ? Math.min(1, hit.damage / 60) : hit.head ? 0.45 : 0.15, 0, hit.at);
      this.tell(e, {
        dmg: had - e.hp, crit: hit.head, text: `${hit.damage}`, posture: hit.posture, trip: e.trip === TRIP,
        push: { x: aim.x, z: aim.z, power: weapon === 'shotgun' ? Math.min(1, hit.damage / 60) : hit.head ? 0.45 : 0.15, side: 0, blade: false, at: hit.at },
        ...(e.state === 'stagger' && { stun: e.stateTimer, dazed: e.dazed }), fall: e.fall,
      });
      this.hitMarker = 0.24;
      this.hitMarkerCrit = hit.head;
    }

    const muzzle = this.playerRig.weaponMount.localToWorld(_v3.set(0, 0.08, weapon === 'shotgun' ? 0.74 : weapon === 'pistol' ? 0.24 : 0.5));
    if (weapon === 'pistol' || weapon === 'shotgun') {
      this.muzzleFlashMesh.position.copy(muzzle);
      this.muzzleFlashMesh.visible = true;
      this.muzzleFlashTimer = 0.055;
      spinFlash();
      this.lights.flash(muzzle, 0xffb45a, 26, 12);
    }
    if (end) {
      this.trace(muzzle, end);
      this.send({ t: 'shot', w: weapon, quiet: weapon === 'pistol' && this.inventory.weaponMods.pistolSilencer, to: end });
    }

    // Parte del retroceso se recupera sola y el resto lo corrige quien juega.
    this.recoil += spec.recoil;
    this.camPitch = clampPitch(this.camPitch - spec.recoil * 0.35);
    this.bloom = Math.min(1, this.bloom + 0.35);
    this.jolt(weapon === 'shotgun' ? 0.32 : 0.1);
    if (this.guide) this.guide.shot = true;
    if (spec.magSize === 1) this.startReload();
    this.emitHud();
  }

  private trace(from: Vec3, to: Vec3) {
    const pos = this.tracerLine.geometry.attributes.position as THREE.BufferAttribute;
    pos.setXYZ(0, from.x, from.y, from.z);
    pos.setXYZ(1, to.x, to.y, to.z);
    pos.needsUpdate = true;
    this.tracerLine.visible = true;
    this.tracerTimer = 0.06;
  }

  private getAimDir(): Vec3 {
    return viewDir(this.camYaw, clampPitch(this.camPitch - this.recoil));
  }

  /** Primer obstáculo, suelo o enemigo en la línea. */
  private castRay(o: Vec3, d: Vec3, range: number) {
    const wall = rayWorld(o, d, range, this.activeObstacles);
    let t = wall;
    let enemy: EnemyEntity | null = null;
    let zone: HitZone | null = null;
    const headBonus = getEffectiveWeaponStats(this.weapon, this.inventory).headshotBonus;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const scale = e.rig.root.scale.x * e.rig.body.scale.x;
      const hit = rayBody(o, d, { x: e.x, y: e.y, z: e.z, yaw: e.yaw, scale, head: e.avatar?.headCenter(_v3), low: e.low }, headBonus);
      if (hit && hit.t < t) {
        t = hit.t;
        enemy = e;
        zone = hit.zone;
      }
    }
    return {
      t,
      enemy,
      zone,
      hitWorld: !enemy && wall < range,
      end: { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t },
    };
  }

  /** La mira elige el punto desde la cámara; la bala sale del arma hacia ese punto. */
  private traceShot(d: Vec3, range: number) {
    const cam = this.camera.position;
    const muzzleY = this.py + (this.isCrouching ? 1.2 : 1.45);
    // Se descarta lo que queda entre la cámara y el personaje.
    const skip = Math.max(0, (this.px - cam.x) * d.x + (muzzleY - cam.y) * d.y + (this.pz - cam.z) * d.z);
    const start = { x: cam.x + d.x * skip, y: cam.y + d.y * skip, z: cam.z + d.z * skip };
    const target = this.castRay(start, d, range);

    const side = 0.22 * this.shoulderSide;
    const muzzle = {
      x: this.px + Math.cos(this.camYaw) * side,
      y: muzzleY,
      z: this.pz - Math.sin(this.camYaw) * side,
    };
    const dx = target.end.x - muzzle.x;
    const dy = target.end.y - muzzle.y;
    const dz = target.end.z - muzzle.z;
    const len = Math.hypot(dx, dy, dz);
    const dir = len > 0.6 ? { x: dx / len, y: dy / len, z: dz / len } : d;
    const shot = this.castRay(muzzle, dir, len > 0.6 ? len + 0.1 : range);
    return { ...shot, blocked: shot.hitWorld && shot.t < len - 0.35 };
  }

  /** Línea de tiro contra un enemigo, a la altura del pecho o de la cabeza. */
  private canHitEnemy(from: Vec3, e: EnemyEntity, among = this.activeObstacles) {
    return (
      hasLineOfSight(from, { x: e.x, y: e.y + 1.2, z: e.z }, among) ||
      hasLineOfSight(from, { x: e.x, y: e.y + 1.65, z: e.z }, among)
    );
  }

  private raiderSeesPlayer(e: EnemyEntity) {
    const from = { x: e.x, y: e.y + 1.35, z: e.z };
    const p = e.prey;
    return (p.crouching ? [0.7, 1] : [1.2, 1.65]).some((h) => hasLineOfSight(from, { x: p.x, y: p.y + h, z: p.z }, this.activeObstacles));
  }

  private throwProjectile(kind: 'molotov' | 'brick' | 'bottle' | 'smoke' | 'spore') {
    if (this.act?.kind === 'lanzar' || this.vaultTimer > 0 || this.execTimer > 0 || this.activeZipline || this.hp <= 0) return;
    if (kind === 'molotov' && this.inventory.molotovs <= 0) {
      this.showBanner('Sin Cóctel Molotov · Fabrica en [Tab]');
      return;
    }
    if (kind === 'brick' && this.inventory.bricks <= 0) {
      this.showBanner('Sin ladrillos de distracción');
      return;
    }
    if (kind === 'bottle' && this.inventory.bottles <= 0) {
      this.showBanner('Sin botellas señuelo · Fabrica en [Tab]');
      return;
    }
    if (kind === 'smoke' && this.inventory.smokeGrenades <= 0) {
      this.showBanner('Sin granadas de humo · Se hacen en una mesa de trabajo');
      return;
    }
    if (kind === 'spore' && this.inventory.sporeBombs <= 0) {
      this.showBanner('Sin bombas de esporas · Se hacen en una mesa de trabajo');
      return;
    }
    const mesh = this.projectileMesh(kind);
    this.reloadTimer = 0;
    // La mano lo lleva atrás y lo suelta; la puntería cuenta al soltarlo.
    if (this.dropAct(), !this.startAct('lanzar', 0.62, 0.4, () => this.launch(kind, mesh), undefined, mesh)) return;
    if (this.avatar) {
      mesh.scale.setScalar(1 / this.avatar.height);
      mesh.position.set(0, 0.1, 0.04);
      this.avatar.carry(mesh);
    }
    this.pYaw = this.camYaw + Math.PI;
  }

  private toss(kind: ThrowKind, mesh: THREE.Mesh, at: Vec3, v: Vec3, mine: boolean) {
    mesh.scale.setScalar(1);
    mesh.position.set(at.x, at.y, at.z);
    this.scene.add(mesh);
    this.projectiles.push({ ...at, vx: v.x, vy: v.y, vz: v.z, kind, mine, mesh });
  }

  private launch(kind: 'molotov' | 'brick' | 'bottle' | 'smoke' | 'spore', mesh: THREE.Mesh) {
    if (kind === 'molotov') this.inventory.molotovs -= 1;
    else if (kind === 'brick') this.inventory.bricks -= 1;
    else if (kind === 'spore') this.inventory.sporeBombs -= 1;
    else if (kind === 'bottle') {
      this.inventory.bottles -= 1;
      this.advanceRadioMission('use_distraction', 1);
    } else {
      this.inventory.smokeGrenades -= 1;
      this.advanceRadioMission('use_distraction', 1);
    }

    const aim = this.getAimDir();
    const from = this.avatar ? mesh.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(this.px, this.py + 1.5, this.pz);
    const v = { x: aim.x * 14, y: 5.5 + aim.y * 12, z: aim.z * 14 };
    this.send({ t: 'throw', kind, at: { x: from.x, y: from.y, z: from.z }, v });
    this.toss(kind, mesh, from, v, true);
    gameAudio.meleeSwing(false);
    this.emitHud();
  }

  private projectileMesh(kind: 'molotov' | 'brick' | 'bottle' | 'smoke' | 'spore') {
    const geo =
      kind === 'molotov' || kind === 'bottle'
        ? new THREE.CylinderGeometry(0.08, 0.1, 0.28, 7)
        : kind === 'smoke' || kind === 'spore'
          ? new THREE.CylinderGeometry(0.095, 0.095, 0.24, 8)
          : new THREE.BoxGeometry(0.22, 0.12, 0.14);
    const color =
      kind === 'molotov'
        ? 0xd96e26
        : kind === 'bottle'
          ? 0x76b08a
          : kind === 'smoke'
            ? 0x9aa4ab
            : kind === 'spore'
              ? 0x89ba34
              : 0x9c4d3a;
    return new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        color,
        emissive: kind === 'molotov' ? 0xff7b1f : kind === 'smoke' ? 0x3a4a54 : kind === 'spore' ? 0x4f7817 : 0x000000,
        emissiveIntensity: kind === 'molotov' ? 0.9 : kind === 'smoke' ? 0.45 : kind === 'spore' ? 0.85 : 0,
      })
    );
  }

  private placeTrap() {
    this.placeTrapAt(this.px, this.py, this.pz);
  }

  private placeTrapAt(x: number, y: number, z: number) {
    if (this.inventory.traps <= 0) {
      this.showBanner('Sin trampas de clavos · Se hacen en una mesa de trabajo');
      return;
    }
    this.inventory.traps -= 1;
    this.putBuild({ kind: 'trap', x, y, z });
    this.showBanner('Trampa de clavos colocada');
    this.emitHud();
  }

  private damageEnemy(
    e: EnemyEntity,
    amount: number,
    isStealth: boolean,
    isCrit = false,
    calloutText?: string
  ) {
    if (e.state === 'dead') return;
    const stealthSkillMult = isStealth && this.unlockedSkills.includes('stealth_blade') ? 1.4 : 1.0;
    this.wound(e, Math.round((isStealth ? amount * 2 : amount) * stealthSkillMult), isCrit, calloutText);
    if ((e.state as EnemyAIState) === 'dead') this.bounty(e, isStealth, isCrit);
  }

  /** Daño de torretas, trampas, fuego o Mateo: solo cuenta donde se lleva la partida. */
  private worldHurt(...hit: Parameters<CerrosGameEngine['damageEnemy']>) {
    if (!this.guest) this.damageEnemy(...hit);
  }

  /** Le quita vida y, si no le queda, cae. */
  private wound(e: EnemyEntity, finalDmg: number, isCrit: boolean, calloutText?: string) {
    e.hp -= finalDmg;
    e.hitFlash = 0.11;
    e.alert = 1;
    // El golpe delata de dónde vino, aunque no vea a quien lo dio.
    e.mind.lost = 0;
    if (e.state === 'patrol' || e.state === 'investigate') e.state = 'chase';
    // Dense blood splatter & spark particles
    this.spawnBurst(e.x, e.y + 1.25, e.z, BLOOD[e.type === 'saqueador' ? 'vivo' : 'infectado'], isCrit ? 20 : 12, 4.2);
    if (isCrit) {
      this.spawnBurst(e.x, e.y + 1.55, e.z, 0xffe48a, 8, 5.1);
    }
    if (calloutText) {
      this.addCallout(e.x, e.y + 1.9, e.z, calloutText, isCrit ? 'crit' : 'normal');
    }

    if (e.hp <= 0) this.fell(e);
  }

  private fell(e: EnemyEntity) {
      if (e.out !== undefined) {
        // Cae sobre el asfalto, no dentro de la tierra.
        e.out = undefined;
        e.climb = null;
        e.y = this.nav.floor(e.x, e.z);
        e.rig.root.position.y = e.y;
      }
      e.state = 'dead';
      e.hasToken = false;
      // El cuerpo cae y queda un momento en el suelo.
      e.koTimer = e.avatar ? 14 : 0.48;
      // Sin golpe que lo empuje cae hacia el lado contrario de quien juega; `strike` lo corrige si lo hubo.
      const away = Math.hypot(e.x - this.px, e.z - this.pz) || 1;
      e.fall = { x: (e.x - this.px) / away, z: (e.z - this.pz) / away, power: 0.15 };
      const fallen = this.enemies.filter((o) => o.state === 'dead' && o.avatar && o.koTimer > 0.8);
      if (fallen.length > 7) fallen.sort((a, b) => a.koTimer - b.koTimer)[0].koTimer = 0.8;
      e.rig.telegraphMesh.visible = false;
      e.rig.listenBeacon.visible = false;
      if (e.rig.laserLine) e.rig.laserLine.visible = false;
      gameAudio.from(e, (a) => a.enemyKill(e.type), 1.8);
  }

  /** Lo que gana quien lo eliminó. */
  private bounty(e: EnemyEntity, isStealth: boolean, isCrit: boolean) {
      this.kills += 1;
      const pts =
        e.type === 'jefe' ? 850 : e.type === 'bruto' ? 220 : e.type === 'chasqueador' ? 140 : e.type === 'saqueador' ? 130 : e.type === 'trepador' ? 120 : 80;
      this.score += pts + (isStealth ? 50 : 0) + (isCrit ? 25 : 0);
      if (e.type === 'jefe') {
        this.skillPoints += 2;
        this.inventory.scrap += 4;
        this.inventory.shotgunAmmo += 4;
        this.showBanner('¡COLOSO DE MONSERRATE derrotado! (+2 PH · +4 Chatarra)');
      } else if (this.kills % 5 === 0) {
        this.skillPoints += 1;
        this.showBanner('+1 Punto de habilidad (PH) · Pulsa [O]');
      }
      if (isStealth || isCrit) {
        this.advanceRadioMission('tactical_kills', 1);
      }
      if (e.type === 'saqueador') {
        this.inventory.pistolAmmo += 4;
        this.inventory.scrap += 1;
      } else if (Math.random() < 0.42) {
        this.inventory.scrap += 1;
      }
      this.saveBestRecords();
  }

  private alertByNoise(nx: number, nz: number, radius: number, by?: EnemyEntity) {
    if (this.guest) return this.send({ t: 'noise', x: nx, z: nz, r: radius });
    for (const e of this.enemies) {
      if (e.state === 'dead' || e === by || (by && !rivals(e.type, by.type))) continue;
      if (Math.hypot(e.x - nx, e.z - nz) > radius * HEARING[e.type]) continue;
      if (e.state === 'chase') {
        // Ya lo había perdido de vista: el ruido le dice por dónde va.
        if (!e.prey.foe && e.mind.lost > 0) e.mind.seen = { x: nx, z: nz };
      } else if (e.state === 'patrol' || e.state === 'investigate') {
        if (e.state === 'patrol') {
          e.alert = Math.max(e.alert, 0.55);
          gameAudio.from(e, (a) => a.enemyAlert(e.type), 2);
          this.addCallout(e.x, e.y + 2, e.z, '?', 'normal');
        }
        this.lookInto(e, { x: nx, z: nz }, Math.max(6, e.mind.search));
      }
    }
  }

  // === Lo que piensan los enemigos ===

  /** Va a mirar qué hay ahí y, al llegar, revisa los rincones cercanos mientras le dure la búsqueda. */
  private lookInto(e: EnemyEntity, at: Flat, secs: number) {
    const m = e.mind;
    e.state = 'investigate';
    e.hasToken = false;
    [e.patrolX, e.patrolZ] = [at.x, at.z];
    m.seen = { x: at.x, z: at.z };
    m.search = secs;
    m.spots = null;
    m.going = m.wait = 0;
    m.cover = m.flee = m.to = null;
  }

  /** Dice algo en voz alta: se lee sobre la cabeza y lo entiende quien juega. */
  private bark(e: EnemyEntity, text: string) {
    if (Math.hypot(e.x - this.px, e.z - this.pz) > 30) return;
    this.addCallout(e.x, e.y + 2, e.z, text, 'normal');
  }

  /** Lo que se le oye al encontrar o perder a alguien. */
  private moodBark(e: EnemyEntity, found: boolean) {
    this.bark(e, e.type !== 'saqueador' ? (found ? '!' : '?') : found ? '¡Ahí está!' : '¿Dónde se metió?');
  }

  /** Lo notó: los suyos que estén cerca van a donde lo vio. Los infectados no se hablan, pero los errantes se siguen. */
  private callOut(e: EnemyEntity) {
    const reach = MIND[e.type].call;
    for (const o of this.enemies) {
      if (!reach || o === e || o.type !== e.type || (o.state !== 'patrol' && o.state !== 'investigate') || Math.abs(o.y - e.y) > 4 || Math.hypot(o.x - e.x, o.z - e.z) > reach) continue;
      this.lookInto(o, e.prey, MIND[o.type].search);
      o.alert = Math.max(o.alert, 0.85);
    }
  }

  /** Nota a su presa ahora: los chasqueadores la oyen y los demás la ven. */
  private senses(e: EnemyEntity, dist: number, dt: number) {
    const m = e.mind;
    const p = e.prey;
    if ((m.seesIn -= dt) <= 0) {
      m.seesIn = 0.15;
      m.sees = dist < 34 && this.raiderSeesPlayer(e);
    }
    if (dist < 1.4 && Math.abs(p.y - e.y) < 1.6) return true;
    if (e.type === 'chasqueador' && !p.foe) return this.loudness(p) * HEARING.chasqueador > dist;
    return m.sees && !(p.inSmoke && dist > 2.6);
  }

  private loudness(p: Prey) {
    return this.simTime - p.loudAt < 0.95 ? p.loud : 0;
  }

  /** Mientras lo persigue puede perderlo de vista. Las hordas saben a dónde van y el Coloso no suelta a nadie. */
  private losesPrey(e: EnemyEntity, dist: number, dt: number) {
    const m = e.mind;
    const p = e.prey;
    if (this.senses(e, dist, dt) || e.fromWave || e.hunts || p === this.civil) {
      m.lost = 0;
      m.seen = { x: p.x, z: p.z };
      return false;
    }
    m.lost += dt;
    if (m.lost < MIND[e.type].grace) return false;
    // Alcanzó a ver hacia dónde salió corriendo, no más.
    if (m.lost - dt < MIND[e.type].grace && !p.foe) m.seen = { x: p.x, z: p.z };
    m.rival = null;
    this.lookInto(e, m.seen, MIND[e.type].search);
    if (p.foe) return true;
    e.alert = 0.9;
    this.moodBark(e, false);
    return true;
  }

  /** Lo llevó hasta donde creía que estabas: mira, revisa los escondites y, si no aparece nadie, se devuelve. */
  private searchAround(e: EnemyEntity, dt: number) {
    const m = e.mind;
    const left = Math.hypot(e.patrolX - e.x, e.patrolZ - e.z);
    if (m.spots) m.search -= dt;
    if (m.wait > 0) {
      m.wait -= dt;
      e.yaw += Math.sin(this.simTime * 2.1 + e.id) * 1.7 * dt;
      return;
    }
    m.going += dt;
    if (left > 1.2 && m.going < 14) {
      this.stride(e, { x: e.patrolX, z: e.patrolZ }, e.speed * (m.spots ? 0.45 : 0.62), dt);
      return;
    }
    if (!m.spots) {
      m.spots = hideouts(m.seen, e.y, e, this.activeObstacles, this.canStand(e.y));
      // A campo abierto no hay rincones: da una vuelta por ahí.
      for (let i = 0; i < 8 && m.spots.length < 3; i++) {
        const p = this.spotAround(e, m.seen, 6);
        if (p) m.spots.push(p);
      }
    }
    const next = m.search > 0 ? m.spots.shift() : undefined;
    m.going = 0;
    m.wait = 1 + Math.random();
    if (next) [e.patrolX, e.patrolZ] = [next.x, next.z];
    else if (m.search <= 0 || e.type === 'bruto') {
      e.state = 'patrol';
      e.alert = Math.min(e.alert, 0.2);
      m.going = 0;
      m.to = m.home;
    }
  }

  private canStand(y: number) {
    return (x: number, z: number) => this.nav.free(x, z) && Math.abs(this.nav.floor(x, z) - y) < 0.9;
  }

  /** Camina hacia un punto fijo mirando por dónde va. */
  private stride(e: EnemyEntity, to: Flat, speed: number, dt: number) {
    const res = this.walkStep(e, { x: to.x, y: this.nav.floor(to.x, to.z), z: to.z }, `punto${NavGrid.cell(to.x, to.z)}`, speed * dt, 0.45);
    e.yaw += Math.atan2(Math.sin(res.yaw - e.yaw), Math.cos(res.yaw - e.yaw)) * Math.min(1, dt * 7);
    e.x = res.x;
    e.z = res.z;
    e.walkPhase += dt * 6;
  }

  /** Un punto al azar alrededor de otro, al que llega en línea recta. */
  private spotAround(e: EnemyEntity, at: Flat, reach: number): Flat | null {
    const a = Math.random() * Math.PI * 2;
    const r = (0.3 + 0.7 * Math.random()) * reach;
    const p = { x: at.x + Math.sin(a) * r, z: at.z + Math.cos(a) * r };
    return this.canStand(e.y)(p.x, p.z) && this.nav.clear(e.x, e.z, p.x, p.z) ? p : null;
  }

  /** Tranquilo: camina por su zona, se detiene, come o conversa. */
  private stroll(e: EnemyEntity, dist: number, dt: number) {
    const m = e.mind;
    if (m.still) return;
    // Le pareció ver u oír algo: se queda quieto y se voltea a mirar.
    if (e.alert > 0.3) {
      const face = Math.atan2(e.prey.x - e.x, e.prey.z - e.z);
      e.yaw += Math.atan2(Math.sin(face - e.yaw), Math.cos(face - e.yaw)) * Math.min(1, dt * 2.5);
      return;
    }
    // El vigía de un techo no se baja: barre la calle con la mirada.
    if (e.y - this.nav.floor(e.x, e.z) > 1.2 || !MIND[e.type].roam) {
      e.yaw += Math.sin(this.simTime * 0.5 + e.id) * 0.7 * dt;
      return;
    }
    if (dist > 60) return;
    if (m.wait > 0) {
      m.wait -= dt;
      const mate = e.type === 'saqueador' ? this.enemies.find((o) => o !== e && o.type === 'saqueador' && o.state === 'patrol' && Math.hypot(o.x - e.x, o.z - e.z) < 4.5) : undefined;
      const face = mate ? Math.atan2(mate.x - e.x, mate.z - e.z) : null;
      if (face !== null) e.yaw += Math.atan2(Math.sin(face - e.yaw), Math.cos(face - e.yaw)) * Math.min(1, dt * 3);
      else if (!m.eats) e.yaw += Math.sin(this.simTime * 0.8 + e.id) * 0.8 * dt;
      return;
    }
    m.eats = false;
    if (!m.to) {
      for (let i = 0; i < 6 && !m.to; i++) {
        m.to = this.spotAround(e, m.home, MIND[e.type].roam);
      }
      m.going = 0;
      if (!m.to) { m.wait = 3; return; }
    }
    m.going += dt;
    if (Math.hypot(m.to.x - e.x, m.to.z - e.z) > 0.6 && m.going < 40) return this.stride(e, m.to, MIND[e.type].walk, dt);
    // No pudo volver: se queda por donde llegó.
    if (m.going >= 40) m.home = { x: e.x, z: e.z };
    m.to = null;
    m.wait = 2 + Math.random() * 5;
    m.eats = e.type === 'errante' && Math.random() < 0.35;
  }

  /** El grupo se reparte: uno presiona, otro rodea y otro cubre. Quien queda solo y herido se va. */
  private planRaider(e: EnemyEntity, dt: number) {
    const m = e.mind;
    if ((m.roleIn -= dt) > 0) return;
    m.roleIn = 2.5;
    const p = e.prey;
    const team = this.enemies.filter((o) => o.type === 'saqueador' && !o.disarmed && o.state !== 'dead' && o.state !== 'patrol' && o.state !== 'investigate' && Math.hypot(o.x - e.x, o.z - e.z) < 26).map((o) => o.id);
    if (team.length > 1) m.pack = true;
    const was = m.role;
    m.role = roleOf(team, e.id);
    m.cover = m.role === 'cubre' ? coverSpot(e, p, this.activeObstacles, this.canStand(e.y)) : null;
    if (m.pack && team.length < 2 && !m.fled && !e.fromWave && e.hp < e.maxHp * 0.6) {
      m.flee = escape(e, p, this.canStand(e.y));
      m.fled = true;
      m.going = 0;
      if (m.flee) this.bark(e, '¡Me voy!');
    } else if (team.length > 1 && m.role !== was && m.role !== 'presiona') this.bark(e, m.role === 'rodea' ? '¡Le doy la vuelta!' : '¡Te cubro!');
  }

  /** Corre lejos; si se salva, se queda allá. */
  private runAway(e: EnemyEntity, dt: number) {
    const m = e.mind;
    m.going += dt;
    if (m.going < 9 && Math.hypot(m.flee!.x - e.x, m.flee!.z - e.z) > 1) return this.stride(e, m.flee!, e.speed * 1.25, dt);
    m.flee = null;
    m.home = { x: e.x, z: e.z };
    e.state = 'patrol';
    e.alert = 0.2;
    m.wait = 3;
  }

  /** El enemigo del otro bando al que tiene más cerca que a ti. */
  private rivalOf(e: EnemyEntity, dt: number): EnemyEntity | null {
    const m = e.mind;
    const far = (o: EnemyEntity) => Math.hypot(o.x - e.x, o.z - e.z);
    const fit = (o: EnemyEntity) => o.state !== 'dead' && o.out === undefined && Math.abs(o.y - e.y) < 1.6;
    if (e.fromWave || e.hunts || e.type === 'jefe' || e.out !== undefined || this.simTime < e.grudge) m.rival = null;
    else if (m.rival && (!fit(m.rival) || far(m.rival) > 20)) m.rival = null;
    else if (!m.rival && (m.rivalIn -= dt) <= 0) {
      m.rivalIn = 0.4;
      const you = Math.min(...this.preys.map((p) => Math.hypot(p.x - e.x, p.z - e.z)));
      // Lejos de quien juega se dejan quietos: la pelea tiene que poder verse o aprovecharse.
      if (you > 45) return null;
      const reach = Math.min(e.type === 'saqueador' ? 13 : 9, e.state === 'patrol' || e.state === 'investigate' ? Infinity : you * 0.6);
      const near = this.enemies.filter((o) => rivals(e.type, o.type) && !o.fromWave && fit(o) && far(o) < reach).sort((a, b) => far(a) - far(b))[0];
      if (near && hasLineOfSight({ x: e.x, y: e.y + 1.35, z: e.z }, { x: near.x, y: near.y + 1.2, z: near.z }, this.activeObstacles)) m.rival = near;
    }
    return m.rival;
  }

  /** El golpe de un enemigo a otro. No da puntos ni munición. */
  private clash(e: EnemyEntity, foe: EnemyEntity) {
    if (foe.state === 'dead') return;
    const d = Math.hypot(foe.x - e.x, foe.z - e.z) || 1;
    gameAudio.from(foe, (a) => a.meleeHit(e.type === 'bruto'), 2);
    this.wound(foe, Math.round(e.damage * 1.5), false);
    this.strike(foe, (foe.x - e.x) / d, (foe.z - e.z) / d, 0.25, 0, [], false);
    if (this.simTime >= foe.grudge && !foe.fromWave && !foe.hunts && foe.type !== 'jefe') foe.mind.rival = e;
  }

  /** A quién puede golpear lo que lanza el cuerpo entero. */
  private inPath(e: EnemyEntity) {
    return e.prey.foe ? [...this.preys, e.prey] : this.preys;
  }

  /** Cuánto te ha notado: una pelea entre ellos no cuenta. */
  private alertOf(e: EnemyEntity) {
    return e.feud ? Math.min(e.alert, 0.2) : e.alert;
  }

  /** La barricada que le estorba al bruto. */
  private barricadeAhead(e: EnemyEntity, reach: number, yaw = e.yaw) {
    return this.placedBarricades.find((b) => {
      const [dx, dz] = [b.x - e.x, b.z - e.z];
      const d = Math.hypot(dx, dz);
      return d < reach && Math.abs(b.y - e.y) < 1 && (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / (d || 1) > 0.8;
    });
  }

  private smash(x: number, z: number) {
    const i = this.placedBarricades.findIndex((b) => Math.hypot(b.x - x, b.z - z) < 0.3);
    if (i < 0) return;
    const [b] = this.placedBarricades.splice(i, 1);
    this.scene.remove(b.mesh);
    this.rebuildActiveObstacles();
    this.spawnBurst(b.x, b.y + 0.5, b.z, 0x9c8b68, 22, 4.6);
    gameAudio.from(b, (a) => { a.bodyFall(false); a.meleeHit(true); }, 3);
    if (!this.guest) this.send({ t: 'smash', x, z });
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count: number, speed: number, push = { x: 0, z: 0 }) {
    for (let i = 0; i < count; i++) {
      const at = this.particleCursor;
      const slot = this.particles[at];
      this.particleCursor = (this.particleCursor + 1) % this.particleCount;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.7);
      slot.vx = Math.cos(a) * s + push.x;
      slot.vy = 1.2 + Math.random() * speed * 0.85;
      slot.vz = Math.sin(a) * s + push.z;
      slot.life = 0.25 + Math.random() * 0.35;
      slot.maxLife = slot.life;
      slot.scale = 0.65 + Math.random() * 0.75;
      slot.color.setHex(colorHex);
      // Chispas y fuego brillan; polvo y sangre no.
      if (colorHex >> 16 === 0xff) slot.color.multiplyScalar(3);
      this.particleMesh.setColorAt(at, slot.color);
    }
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  private getMoveInputVector() {
    if (this.down > 0) return { mx: 0, mz: 0 };
    let forward = this.virtualMoveY;
    let right = this.virtualMoveX;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) right += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) right -= 1;

    const camFwdX = -Math.sin(this.camYaw);
    const camFwdZ = -Math.cos(this.camYaw);
    const camRightX = Math.cos(this.camYaw);
    const camRightZ = -Math.sin(this.camYaw);
    let mx = camFwdX * forward + camRightX * right;
    let mz = camFwdZ * forward + camRightZ * right;
    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }
    return { mx, mz };
  }

  /** La cabina siempre funciona, pero arriba la oyen llegar. */
  private climbing(t: Track, y: number, dt: number): number {
    return THREE.MathUtils.damp(t.slope, Math.hypot(t.vx, t.vz) > 0.3 ? this.slopeAt(t.x, y, t.z, t.vx, t.vz) : 0, 8, dt);
  }

  /** Pendiente de la escalera bajo los pies en la dirección (x, z): sube > 0, baja < 0. */
  private slopeAt(x: number, y: number, z: number, dx: number, dz: number): number {
    const d = Math.hypot(dx, dz);
    if (d < 1e-3) return 0;
    const at = (s: number) => floorUnder(x + (dx / d) * s, z + (dz / d) * s, y + 0.6, this.activeObstacles);
    const [a, b, c] = [at(-0.45), at(0), at(0.45)];
    // Un solo desnivel es un andén o una caja, no una escalera.
    return (b - a) * (c - b) > 0 && Math.abs(c - a) < 0.9 ? (c - a) / 0.9 : 0;
  }

  private grabZipline(line: ZiplineDef) {
    const { from } = zipSpan(line);
    const bar = zipBar(line, from);
    this.zip = {
      grab: 0, dur: 0.5 + 0.09 * Math.hypot(bar.x - this.px, bar.z - this.pz), s: from, v: 0, swing: 0, swingV: 0,
      from: { x: this.px, y: this.py, z: this.pz, yaw: this.pYaw },
    };
    this.isAiming = this.isCrouching = this.isGuarding = this.buildMode = false;
    this.isMoving = this.isSprinting = false;
    this.slideTimer = this.rollTimer = this.dodgeTimer = this.wallRunTimer = 0;
    this.squashY = 0.84;
    gameAudio.vault();
    this.showBanner(`Deslizando por ${line.label}`);
  }

  /** Toma impulso, salta a la barra, se desliza colgado y se suelta antes del poste. */
  private rideZipline(line: ZiplineDef, dt: number) {
    const z = this.zip;
    const span = zipSpan(line);
    const hang = ZIP_REACH * (this.avatar?.height ?? 1);
    const yaw = Math.atan2(line.endX - line.startX, line.endZ - line.startZ);
    let pull = 0;
    if (z.grab < 1) {
      z.grab = Math.min(1, z.grab + dt / z.dur);
      if (z.grab === 1) {
        z.v = 1.5;
        z.swingV = 1.6;
        gameAudio.ziplineWhoosh();
      }
    } else {
      const before = z.v;
      z.v = Math.min(z.v + 6.5 * dt, 10.5, Math.sqrt(2 * 9 * Math.max(0, span.to - z.s) + 4));
      pull = (z.v - before) / Math.max(dt, 1e-4);
      z.s = Math.min(span.to, z.s + z.v * dt);
    }
    // Las piernas se quedan atrás al arrancar y se adelantan al frenar.
    const rest = THREE.MathUtils.clamp(pull / 18, -0.45, 0.45);
    z.swingV += ((rest - z.swing) * 22 - z.swingV * 3.2) * dt;
    z.swing += z.swingV * dt;
    const bar = zipBar(line, z.s);
    const walk = THREE.MathUtils.smoothstep(z.grab, 0, 0.95);
    const leap = THREE.MathUtils.smoothstep(z.grab, 0.4, 1);
    // Rodea el poste por el lado en el que ya estaba.
    const side = (z.from.x - bar.x) * Math.cos(yaw) - (z.from.z - bar.z) * Math.sin(yaw) >= 0 ? 1 : -1;
    const round = side * 0.42 * Math.sin(Math.PI * walk);
    this.px = THREE.MathUtils.lerp(z.from.x, bar.x, walk) + Math.cos(yaw) * round;
    this.py = THREE.MathUtils.lerp(z.from.y, bar.y - hang, leap);
    this.pz = THREE.MathUtils.lerp(z.from.z, bar.z, walk) - Math.sin(yaw) * round;
    this.pYaw = z.from.yaw + Math.atan2(Math.sin(yaw - z.from.yaw), Math.cos(yaw - z.from.yaw)) * THREE.MathUtils.smoothstep(z.grab, 0, 0.5);
    this.trolleyAt[line.id] = z.s;
    this.vy = 0;
    this.grounded = false;
    this.floorY = this.airPeakY = this.py;
    if (z.s < span.to) return;
    // Se suelta casi a ras de piso y cae de pie.
    this.activeZipline = null;
    this.floorY = this.nav.floor(this.px, this.pz);
    this.squashY = 0.85;
    gameAudio.landingRoll();
  }

  private placeTrolleys(dt: number) {
    for (const line of this.district.ziplines) {
      const trolley = this.world.trolleys[line.id];
      if (!trolley) continue;
      const { from } = zipSpan(line);
      const far = this.mateHere && this.mate!.now!.trolley?.line === line.id ? this.mate!.now!.trolley.s : null;
      const s = far ?? Math.max(from, (this.trolleyAt[line.id] ?? from) - (this.activeZipline === line ? 0 : 5 * dt));
      this.trolleyAt[line.id] = s;
      const bar = zipBar(line, s);
      trolley.position.set(bar.x, bar.y, bar.z);
    }
  }

  private boardCabin(line: ZiplineDef) {
    this.isAiming = this.isCrouching = this.buildMode = false;
    const up = line.endY > line.startY;
    if (up) {
      this.gatherCrowd(line);
      this.setAllyCallout('Nos están oyendo subir. Alista el arma.');
    }
    this.showBanner(up ? 'El cable chilla: los infectados de arriba ya te oyeron' : 'Bajando por el cable');
  }

  private runs(line: ZiplineDef) {
    return !this.blackout() && cableRuns(this.district.id, line.cabin?.needs, this.collected);
  }

  private upOf(line: ZiplineDef) {
    return this.cabinUp[line.cabin!.rope] ?? 1;
  }

  /** Los que acuden a la estación adonde llega esa línea. */
  private crowdAt(line: ZiplineDef) {
    return (this.district.crowd ?? []).filter(([, x, z]) => Math.hypot(x - line.endX, z - line.endZ) < 26);
  }

  private gatherCrowd(line: ZiplineDef) {
    if (this.guest) return;
    const near = this.enemies.filter((e) => e.state !== 'dead' && Math.hypot(e.x - line.endX, e.z - line.endZ) < 26 && e.y > line.endY - 1).length;
    // shortcut: tope de siete arriba, para que ir y volver no llene la cima
    for (const [type, x, z] of this.crowdAt(line).slice(0, Math.max(0, 7 - near))) this.spawnEnemy(type, x, z, false);
  }

  /** Mueve las dos cabinas, una va y la otra viene, y devuelve dónde queda la ocupada. */
  private moveCabins(line: ZiplineDef, t: number) {
    const mine = line.endY > line.startY ? 1 - this.upOf(line) : this.upOf(line);
    const cabins = this.world.cabins[line.cabin!.rope];
    // Arranca y frena despacio.
    const at = ridePoint(line, THREE.MathUtils.smoothstep(t, 0, 1));
    const other = ridePoint(line, 1 - THREE.MathUtils.smoothstep(t, 0, 1));
    const side = (i: number) => (i ? CABLE_SIDE : -CABLE_SIDE);
    cabins[mine].position.set(at.x + side(mine), at.y, at.z);
    cabins[1 - mine].position.set(other.x + side(1 - mine), other.y, other.z);
    return { x: at.x + side(mine), y: at.y, z: at.z };
  }

  private rideCabin(line: ZiplineDef, dt: number) {
    const before = this.ziplineT;
    this.ziplineT += dt / line.cabin!.seconds;
    const t = Math.min(1, this.ziplineT);
    const up = line.endY > line.startY;
    const at = this.moveCabins(line, t);
    // De a dos, cada uno a su lado.
    this.px = at.x + (this.mate ? (this.guest ? -0.4 : 0.4) : 0);
    this.py = this.floorY = this.airPeakY = at.y + 0.14;
    this.pz = at.z;
    this.vy = 0;
    this.grounded = true;
    this.isMoving = this.isSprinting = false;
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    if (Math.floor(before * 9) !== Math.floor(t * 9)) {
      gameAudio.cableCar();
      const [spot] = this.crowdAt(line);
      // Se juntan afuera de la estación, no encima de la cabina: al bajar hay un respiro.
      if (up && spot) this.alertByNoise(spot[1], spot[2], 12);
    }
    if (t < 1) return;
    this.activeZipline = null;
    this.cabinUp = { ...this.cabinUp, [line.cabin!.rope]: 1 - this.upOf(line) };
    this.px = line.endX;
    this.py = this.floorY = this.airPeakY = line.endY;
    this.pz = line.endZ;
    if (this.allyMode === 'follow') {
      this.allyX = line.endX;
      this.allyY = line.endY;
      this.allyZ = line.endZ + (up ? -1.6 : 1.6);
    }
  }

  private getContextPrompt(): string | null {
    if (this.activeZipline || this.down > 0) return null;
    if (this.mateDownNear()) return `[E] Levantar a ${this.mate!.name}`;
    if (this.grabEnemy) {
      return '[Espacio / E] ¡Escapa del agarre!';
    }
    const duty = this.goalHere();
    if (duty) return duty.prompt;
    const way = this.nearPassage();
    if (way) return this.phase === 'horde' ? 'Paso cerrado mientras dure la horda' : `[E] Ir a ${way.label}`;
    for (const zDef of this.district.ziplines) {
      if (Math.hypot(this.px - zDef.startX, this.pz - zDef.startZ) < 2.6 && Math.abs(this.py - zDef.startY) < 1.8) {
        if (zDef.cabin && !this.runs(zDef)) return this.blackout() ? 'Cable detenido por el apagón' : 'TransMiCable sin corriente: prende los motores';
        return `[E] Usar ${zDef.label}`;
      }
    }
    const passing = this.streetHere();
    if (passing) return passing.prompt;
    if (this.dynamicEvent?.kind === 'flare' && Math.hypot(this.px - this.dynamicEvent.x, this.pz - this.dynamicEvent.z) < 2.8) {
      return '[E] Recoger suministro de bengala';
    }
    for (const note of this.district.notes) {
      if (!this.foundNotes.includes(note.id) && Math.hypot(this.px - note.x, this.pz - note.z) < 2.5 && Math.abs(this.py - (note.y ?? 0)) < 2.0) {
        return `[E] Recoger «${note.title}»`;
      }
    }
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      if (canExecuteEnemy({ playerX: this.px, playerZ: this.pz, enemyX: e.x, enemyZ: e.z, enemyState: e.state })) {
        return '[E] / [F] Ejecución cinemática';
      }
      if (
        canStealthTakedown({
          playerX: this.px, playerZ: this.pz, enemyX: e.x, enemyZ: e.z,
          enemyYaw: e.yaw, enemyState: e.state, isCrouching: this.isCrouching,
        })
      ) {
        return '[F] Eliminación silenciosa';
      }
    }
    if (this.buildMode) {
      return this.buildValid ? '[Clic / E] Colocar estructura · [B] Salir' : 'Zona bloqueada para construir';
    }
    const quest = this.questHere();
    if (quest) return quest.prompt;
    const nearDoorDef = findNearestDoor(this.px, this.pz, this.district.doors);
    if (nearDoorDef) {
      const dv = this.world.doorVisuals.find((d) => d.def.id === nearDoorDef.id);
      return dv?.isOpen ? `[E] Cerrar ${nearDoorDef.label}` : `[E] Abrir ${nearDoorDef.label}`;
    }
    const gate = this.atGate();
    if (gate) {
      const what = gate.nx ? 'puerta' : 'portón';
      const fix = this.shelter[gate.hp] < this.shelter.maxIntegrity ? `[U] Reparar ${what} (1 madera, 1 chatarra)` : '';
      if (this.shelter[gate.hp] <= 0) return fix;
      return `[E] ${this.shelter[gate.shut] ? 'Abrir' : 'Cerrar'} ${what}${fix && ` · ${fix}`}`;
    }
    if (this.atArmory() || this.workbench() === 'mesa') return '[E] Mesa de trabajo: mejoras y habilidades';
    if (this.atWardrobe()) return '[E] Armario: cambiarse de ropa';
    for (const l of this.lootNodes) {
      if (!l.collected && Math.hypot(this.px - l.x, this.pz - l.z) < 2.4 && Math.abs(this.py - l.y) < 2.2) {
        if (l.garment) return `[E] Recoger ${GARMENTS[l.garment].name.toLowerCase()}`;
        return l.rare ? '[E] Abrir alijo raro' : '[E] Saquear suministros';
      }
    }
    const zone = this.zoneHere();
    if (zone?.id === 'dormitorio') {
      if (this.phase !== 'horde' && this.restedWave !== this.wave && (this.hp < this.maxHp || this.bleeding > 0)) return '[E] Descansar: recupera toda la salud';
    } else if (zone) return `[E] Construir ${zone.name.toLowerCase()}: ${costText(zone.cost!)}`;
    const vt = findVaultTarget(this.px, this.pz, this.py, Math.sin(this.pYaw), Math.cos(this.pYaw), this.activeObstacles);
    if (vt) {
      return vt.isLedgeClimb ? '[Espacio] Escalar cornisa' : vt.obstacle.climbable ? '[Espacio] Trepar obstáculo' : '[Espacio] Saltar cobertura';
    }
    const wr = findWallRunTarget(this.px, this.pz, this.py, Math.cos(this.camYaw), -Math.sin(this.camYaw), this.activeObstacles);
    if (wr && this.isSprinting) {
      return '[Espacio] Impulso en muro';
    }
    return null;
  }

  private saveBestRecords() {
    if (this.score > this.bestScore) this.bestScore = this.score;
    if (this.wave > this.bestWave) this.bestWave = this.wave;
    try {
      if (!this.guest) localStorage.setItem(STORAGE_BEST_KEY, JSON.stringify({ bestScore: this.bestScore, bestWave: this.bestWave }));
    } catch {
      // ignore
    }
  }

  private triggerGameOver(victory: boolean, ending: Ending | null = null) {
    this.victory = victory;
    if (!this.guest) this.send({ t: 'over', victory, ending });
    this.saveBestRecords();
    this.setScreen('gameover');
    this.stageEnding(ending);
  }

  // === Main Simulation Step ===

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    this.watchFrameRate(rawDt);
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.simTime += dt;

    for (let i = 0; i < this.world.foliageSwayers.length; i++) {
      this.world.foliageSwayers[i].rotation.z = Math.sin(this.simTime * 0.9 + i) * 0.035;
    }
    for (const sg of this.world.sporeGroups) {
      sg.rotation.y += dt * 0.14;
    }

    this.updateAtmosphereAndRain(dt);
    this.pollPad(Math.min(rawDt, 0.1));

    if (this.live && !this.traveling) {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.stepSimulation(dt);
      }
      this.updateParticles(dt);
      this.updateEffects(dt);
    } else if (this.avatar && (this.screen === 'creator' || this.screen === 'wardrobe' || this.screen === 'gameover')) {
      this.updateAvatar(this.avatar, dt);
    }
    const signal = this.phase === 'horde' ? this.goal?.signal : null;
    if (this.screen !== 'title' && this.screen !== 'creator') this.storyCast.update(dt, this.simTime, this.district.id, this.collected, this.story !== null, !signal ? 'nada' : signal.off ? 'caido' : 'aire');

    this.syncMate(rawDt, dt);
    this.updateCamera(dt);
    Object.assign(gameAudio.ear, { x: this.px, y: this.py + 1.5, z: this.pz, yaw: this.camYaw });
    for (const r of this.repeats) r.of.update(r.animated);
    for (const m of this.merged) m.view(this.camera.position);
    this.city?.view(this.camera.position);
    this.lights.update(this.px, this.py + 1, this.pz, dt);
    this.reflect();
    this.present();

    this.hudTimer += dt;
    if (this.hudTimer >= 0.1) {
      this.hudTimer = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = requestAnimationFrame(this.tick);
  };

  private updateAtmosphereAndRain(dt: number) {
    // La última noche dura lo que dure la señal.
    if (this.live && !(this.phase === 'horde' && this.goal?.signal)) {
      this.dayCycle = (this.dayCycle + dt * 0.0055) % 1;
    }
    const tod = getDayNightState(this.dayCycle);
    this.timeOfDayPhase = tod.phase;
    this.timeOfDayLabel = tod.label;
    this.rainIntensity = THREE.MathUtils.damp(this.rainIntensity, tod.rainTarget, 0.8, dt);

    // Check if player is inside dark underground Estación Subterránea tunnel
    this.inTunnel =
      this.within(this.district.tunnel) && this.py < 3.6;

    // Andean thunderstorm lightning strikes
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
    } else if (this.screen === 'playing' && !this.inTunnel) {
      const chance = getLightningChancePerSec(this.rainIntensity, tod.nightFactor > 0.55);
      if (chance > 0 && Math.random() < chance * dt) {
        this.lightningFlash = 1.0;
        gameAudio.thunder();
      }
    }

    // Animate interactive hinged doors smoothly
    for (const dv of this.world.doorVisuals) {
      const targetAngle = dv.isOpen ? dv.def.openDir * (Math.PI * 0.54) : 0;
      dv.angle = THREE.MathUtils.damp(dv.angle, targetAngle, 10, dt);
      dv.pivot.rotation.y = dv.angle;
    }

    this.animateGate(dt);
    if (this.live) {
      this.showGoal(dt);
      this.showStreet(dt);
    }
    this.refuge?.update(this.simTime);
    this.bonfires?.update(this.simTime);

    // Flicker tunnel emergency lights
    for (let i = 0; i < this.world.tunnelLights.length; i++) {
      const tl = this.world.tunnelLights[i];
      const pulse = 0.72 + Math.sin(this.simTime * 5.2 + i * 2.1) * 0.28;
      tl.intensity = (Math.sin(this.simTime * 27 + i) > 0.92 ? 1.8 : 8.5) * pulse;
    }

    // Animate downed electrical cable arcs
    for (const ev of this.world.electricVisuals) {
      const sparkOn = !this.blackout() && Math.sin(this.simTime * 28 + ev.id.length) > -0.25;
      ev.sparkLine.visible = sparkOn;
      ev.glowLight.intensity = sparkOn ? 5.5 + Math.random() * 4 : this.power;
      if (sparkOn) {
        const attr = ev.sparkLine.geometry.attributes.position as THREE.BufferAttribute;
        const eh = this.district.electric.find((h) => h.id === ev.id);
        if (eh) {
          for (let k = 0; k < 4; k++) {
            attr.setXYZ(
              k,
              eh.x + (k - 1.5) * 0.36 + (Math.random() - 0.5) * 0.16,
              0.12 + (k % 2) * (0.42 + Math.random() * 0.25),
              eh.z + (Math.random() - 0.5) * 0.32
            );
          }
          attr.needsUpdate = true;
        }
      }
    }

    // Sky/fog interpolation across dusk -> night -> dawn + tunnel darkness + lightning flash
    const effectiveNight = this.inTunnel ? Math.max(tod.nightFactor, 0.95) : tod.nightFactor;
    if (tod.phase === 'atardecer' || tod.phase === 'anochecer') {
      _colSkyTmp.copy(_colDuskSky).lerp(_colNightSky, effectiveNight);
    } else if (tod.phase === 'noche') {
      _colSkyTmp.copy(_colNightSky);
    } else {
      _colSkyTmp.copy(_colDawnSky).lerp(_colNightSky, effectiveNight * 0.7);
    }
    if (this.lightningFlash > 0.05) {
      _colSkyTmp.lerp(new THREE.Color('#c8dcf0'), this.lightningFlash * 0.65);
    }
    (this.scene.background as THREE.Color).copy(_colSkyTmp);
    (this.scene.fog as THREE.FogExp2).color.copy(_colSkyTmp);
    (this.scene.fog as THREE.FogExp2).density = this.inTunnel ? 0.028 : 0.0102 + this.rainIntensity * 0.005 + (this.district.look.mist ?? 0) * THREE.MathUtils.clamp(1 - this.py / 11, 0, 1);

    this.sky.mesh.position.set(this.camera.position.x, 0, this.camera.position.z);
    this.sky.mesh.visible = !this.inTunnel;
    this.sky.uniforms.uHorizon.value.copy(_colSkyTmp);
    this.sky.uniforms.uTime.value = this.simTime;
    this.sky.uniforms.uNight.value = effectiveNight;
    this.sky.uniforms.uFlash.value = this.lightningFlash;
    this.dimStreet(dt);
    this.world.lampGlow.set(effectiveNight, this.simTime, this.power);
    if (this.city) this.city.wind.value = this.simTime * (1 + this.rainIntensity);
    this.splashes.points.visible = this.rainIntensity > 0.08 && !this.inTunnel && !this.underRoof();
    this.splashes.uniforms.uTime.value = this.simTime;
    this.splashes.uniforms.uRain.value = this.rainIntensity;
    this.splashes.uniforms.uCenter.value.set(this.px, this.floorY, this.pz);
    this.splashes.uniforms.uColor.value.copy(_colSkyTmp).multiplyScalar(1.6);

    const boltBoost = this.lightningFlash * 3.8;
    // El cuadro de sombras sigue a quien juega, a saltos para que no tiemblen los bordes.
    const sunZ = Math.round(this.pz / 8) * 8;
    const sunY = Math.round(this.py / 3) * 3;
    this.sunLight.position.set(28, 42 + sunY, sunZ - 16);
    this.sunLight.target.position.set(0, sunY, sunZ);
    this.sunLight.intensity = THREE.MathUtils.lerp(1.9, 0.35, effectiveNight) + boltBoost;
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.95, 0.32, effectiveNight) + boltBoost * 0.45;
    this.scene.environmentIntensity = THREE.MathUtils.lerp(1, 0.45, effectiveNight);
    this.rimLight.intensity = THREE.MathUtils.lerp(0.55, 0.28, effectiveNight);

    this.ground.update(this.simTime, this.rainIntensity, _colSkyTmp);
    this.night = effectiveNight;
    const warm = tod.phase === 'atardecer' || tod.phase === 'anochecer' ? _sunDusk : _sunDawn;
    this.sunLight.color.copy(warm).lerp(_sunNight, effectiveNight);

    const wind = 0.6 + this.rainIntensity;
    const tall = this.renderer.domElement.height / 2;
    animateFlames(this.simTime, tall, wind);
    this.drift.points.visible = !this.inTunnel && !this.underRoof();
    this.drift.uniforms.uTime.value = this.simTime;
    this.drift.uniforms.uWind.value = 0.7;
    this.drift.uniforms.uTall.value = tall;
    this.drift.uniforms.uCenter.value.copy(this.camera.position).setY(this.floorY);
    this.drift.uniforms.uSky.value.copy(_colSkyTmp).addScalar(0.05);

    // Tactical flashlight following player shoulder & camera aim
    const fActive = this.flashlightOn && this.live;
    // Se apaga con intensidad 0: si la luz saliera de la escena, se recompilarían todos los materiales.
    if (!fActive) this.flashlight.intensity = 0;
    this.flashlightCone.visible = fActive && (effectiveNight > 0.22 || this.inTunnel);
    if (fActive) {
      const fx = -Math.sin(this.camYaw);
      const fz = -Math.cos(this.camYaw);
      this.flashlight.position.set(this.px + fx * 0.35, this.py + 1.48, this.pz + fz * 0.35);
      const aim = this.getAimDir();
      _axisZ.set(aim.x, aim.y, aim.z);
      this.flashlightTarget.position.copy(this.flashlight.position).addScaledVector(_axisZ, 16);
      this.flashlight.intensity = 14 + effectiveNight * 95;
      this.flashlightCone.position.copy(this.flashlight.position).addScaledVector(_axisZ, 5.2);
      this.flashlightCone.quaternion.setFromUnitVectors(_UP, _axisZ.negate());
      (this.flashlightCone.material as THREE.ShaderMaterial).uniforms.uPower.value = 0.06 + effectiveNight * 0.2;
    }

    // Rain falling animation (hidden inside dark tunnel!)
    const rMat = this.rainLines.material as THREE.LineBasicMaterial;
    rMat.opacity = Math.min(0.45, this.rainIntensity * 0.42);
    this.rainLines.visible = this.rainIntensity > 0.08 && !this.inTunnel && !this.underRoof();
    if (this.rainLines.visible) {
      const fall = (18 + this.rainIntensity * 12) * dt;
      for (let i = 0; i < this.rainDropCount; i++) {
        const base = i * 6;
        let y = this.rainPositions[base + 1] - fall;
        if (y < this.py - 1) {
          y = this.py + 14 + Math.random() * 5;
          const nx = this.px + (Math.random() - 0.5) * 40;
          const nz = this.pz + (Math.random() - 0.5) * 40;
          this.rainPositions[base] = nx;
          this.rainPositions[base + 2] = nz;
        }
        this.rainPositions[base + 1] = y;
        this.rainPositions[base + 3] = this.rainPositions[base] + 0.14;
        this.rainPositions[base + 4] = y - 0.95;
        this.rainPositions[base + 5] = this.rainPositions[base + 2] + 0.08;
      }
      (this.rainLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  /** Dentro de un local o de un bus no llueve. */
  private underRoof() {
    return this.district.obstacles.some((o) => o.car && o.kind === 'terrace' && Math.abs(this.px - o.x) < o.w / 2 && Math.abs(this.pz - o.z) < o.d / 2 && this.py < BUS.roof) ||
      this.district.interiors.some((f) => Math.abs(this.px - f.x) < f.w / 2 && Math.abs(this.pz - f.z) < f.d / 2 && Math.abs(this.py - f.y) < 3);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) this.frameId = window.setTimeout(poll, 5);
      else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepSimulation(dt: number) {
    const mods = AGE_MODIFIERS[this.profile.ageGroup];

    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.meleeAnimTimer > 0) this.meleeAnimTimer -= dt;
    this.stepSwing(dt);
    if (this.meleeComboReset > 0) this.meleeComboReset -= dt;
    if (this.parryTimer > 0) this.parryTimer -= dt;
    if (this.parryCooldown > 0) this.parryCooldown -= dt;
    if (this.dodgeCooldown > 0) this.dodgeCooldown -= dt;
    if (this.jumpBuffer > 0) this.jumpBuffer -= dt;
    this.landTimer = Math.max(0, this.landTimer - dt);
    if (this.statusBannerTimer > 0) {
      this.statusBannerTimer -= dt;
      if (this.statusBannerTimer <= 0) this.statusBanner = null;
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      this.callouts[i].life -= dt;
      this.callouts[i].y += dt * 0.9;
      if (this.callouts[i].life <= 0) this.callouts.splice(i, 1);
    }

    this.hpGhost = THREE.MathUtils.damp(this.hpGhost, this.hp, 4.2, dt);
    this.posture = Math.min(this.maxPosture, this.posture + (this.isGuarding ? 6 : 22) * dt);
    this.trauma = Math.max(0, this.trauma - dt * 2.2);
    this.recoil = THREE.MathUtils.damp(this.recoil, 0, 9, dt);
    this.bloom = Math.max(0, this.bloom - dt * 1.8);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 3.0);
    if (this.hp > 0 && this.hasZone('enfermeria') && this.inRefuge() && this.damageFlash <= 0 && this.bleeding <= 0) this.hp = Math.min(this.maxHp, this.hp + 2 * dt);
    this.hitMarker = Math.max(0, this.hitMarker - dt * 1.4);
    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 10, dt);

    if (this.vaultTimer > 0 || this.grabEnemy || this.activeZipline || this.hp <= 0) this.dropAct();
    this.stepAct(dt);
    if (this.execTimer > 0) this.stepFinish(dt);
    else if (this.activeZipline && !this.activeZipline.cabin) {
      this.rideZipline(this.activeZipline, dt);
    } else if (this.rollTimer > 0) {
      this.rollTimer -= dt;
      const fx = Math.sin(this.pYaw);
      const fz = Math.cos(this.pYaw);
      const res = resolveCircleAABB(this.px + fx * 6.8 * dt, this.pz + fz * 6.8 * dt, this.py, 0.44, this.activeObstacles);
      this.px = res.x;
      this.pz = res.z;
      this.floorY = res.floorY;
      this.py = res.floorY;
    } else if (this.wallRunTimer > 0) {
      this.wallRunTimer -= dt;
      const fx = Math.sin(this.pYaw);
      const fz = Math.cos(this.pYaw);
      const res = resolveCircleAABB(this.px + (fx * 9.2 + this.wallDir.x * 4) * dt, this.pz + (fz * 9.2 + this.wallDir.z * 4) * dt, this.py, 0.44, this.activeObstacles);
      this.px = res.x;
      this.pz = res.z;
      this.py = Math.min(this.py + 1.65 * dt, this.headroom());
      this.airPeakY = Math.max(this.airPeakY, this.py);
    } else if (this.slideTimer > 0) {
      this.slideTimer -= dt;
      // Sale corriendo si no se soltó la carrera.
      if (this.slideTimer <= 0 && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualSprint)) this.isCrouching = false;
      const spd = 9.2 * (Math.max(0, this.slideTimer) / 0.46 + 0.35);
      const res = resolveCircleAABB(this.px + this.slideDir.x * spd * dt, this.pz + this.slideDir.z * spd * dt, this.py, 0.44, this.activeObstacles);
      this.px = res.x;
      this.pz = res.z;
      this.floorY = res.floorY;
      this.py = Math.max(this.floorY, this.py);
    } else if (this.vaultTimer > 0) {
      this.vaultTimer -= dt;
      const t = 1 - Math.max(0, this.vaultTimer / this.vaultDur);
      const move = this.vaultMove!;
      const at = movePose(move, t);
      this.px = at.x;
      this.py = at.y;
      this.pz = at.z;
      const turn = Math.atan2(move.to.x - move.from.x, move.to.z - move.from.z) - this.pYaw;
      this.pYaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 18);
      if (this.vaultTimer <= 0) {
        this.syncWeaponVisibility();
        this.py = move.to.y;
        this.floorY = move.to.y;
        this.airPeakY = this.py;
        this.squashY = 0.8;
        this.spawnBurst(this.px, this.py + 0.08, this.pz, 0x9b927d, 5, 1.8);
      }
    } else if (this.dodgeTimer > 0) {
      this.dodgeTimer -= dt;
      const d = DODGES[this.dodge];
      // El paso corto arranca de golpe y frena al apoyar.
      const pace = d.speed * (this.dodge === 'rodada' ? 1 : 1.5 * (0.35 + 0.65 * Math.max(0, this.dodgeTimer / d.secs)));
      const res = resolveCircleAABB(this.px + this.dodgeDir.x * pace * dt, this.pz + this.dodgeDir.z * pace * dt, this.py, 0.44, this.activeObstacles);
      this.px = res.x;
      this.pz = res.z;
      this.floorY = res.floorY;
    } else {
      const { mx, mz } = this.getMoveInputVector();
      const moving = Math.hypot(mx, mz) > 0.05;
      this.isMoving = moving;
      if (moving && this.act?.kind === 'reparar') this.dropAct();
      const wantSprint = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualSprint) && moving && !this.isCrouching && !this.isAiming && !this.isGuarding && this.act?.kind !== 'curar' && this.stamina > 8;
      this.isSprinting = wantSprint;
      if (wantSprint) this.stamina = Math.max(0, this.stamina - (this.perk('bermuda') ? 18.7 : 22) * (helped(this.collected, 'luzdary') ? 0.85 : 1) * dt);
      else this.stamina = Math.min(this.staminaCap(), this.stamina + (this.perk('camiseta') ? 23 : 20) * mods.staminaRegenMult * dt);

      const baseSpeed = this.listenMode ? 2.6 : this.act?.kind === 'curar' ? 3 : this.act?.kind === 'recoger' ? 3.4 : this.isGuarding ? 3.2 : this.isCrouching ? 3.6 : wantSprint ? 8.4 : this.isAiming ? 3.8 : 5.7;
      this.slope = THREE.MathUtils.damp(this.slope, this.grounded ? this.slopeAt(this.px, this.py, this.pz, mx, mz) : 0, 8, dt);
      // En las escaleras se afloja el paso.
      const speed = baseSpeed * mods.moveSpeedMult * stairPace(this.slope) * (this.landHard && this.landTimer > 0.25 ? 0.12 : 1);

      if (moving) {
        const res = resolveCircleAABB(this.px + mx * speed * dt, this.pz + mz * speed * dt, this.py, 0.44, this.activeObstacles);
        this.px = res.x;
        this.pz = res.z;
        this.floorY = res.floorY;

        const targetYaw = this.isAiming ? this.camYaw + Math.PI : Math.atan2(mx, mz);
        let diff = targetYaw - this.pYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.pYaw += diff * Math.min(1, dt * 13);

        this.walkPhase += dt * (wantSprint ? 13 : this.isCrouching ? 6 : 9);
        this.stepSoundAccum += dt * (wantSprint ? 2.4 : this.isCrouching ? 0.9 : 1.55);
        if (this.stepSoundAccum >= 0.72 && this.grounded) {
          this.stepSoundAccum = 0;
          this.me.loud = stepNoise(wantSprint ? 'correr' : this.isCrouching ? 'agachado' : 'andar', surfaceAt(this.district, this.activeObstacles, this.px, this.pz, this.py), (this.perk('tenis') ? 0.67 : 1) * (this.me.quiet ? 0.75 : 1));
          this.me.loudAt = this.simTime;
          this.alertByNoise(this.px, this.pz, this.me.loud);
        }
      } else {
        const res = resolveCircleAABB(this.px, this.pz, this.py, 0.44, this.activeObstacles);
        this.floorY = res.floorY;
        if (this.isAiming) this.pYaw = this.camYaw + Math.PI;
      }

      this.inCover = findAutoCover(this.px, this.pz, this.isCrouching, this.activeObstacles);

      if (this.grounded) {
        this.coyoteTimer = 0.1;
        this.airPeakY = this.py;
      } else {
        this.coyoteTimer -= dt;
        this.airPeakY = Math.max(this.airPeakY, this.py);
      }

      if (this.jumpBuffer > 0) {
        const vt = findVaultTarget(this.px, this.pz, this.py, Math.sin(this.pYaw), Math.cos(this.pYaw), this.activeObstacles);
        const wr = findWallRunTarget(this.px, this.pz, this.py, Math.cos(this.camYaw), -Math.sin(this.camYaw), this.activeObstacles);
        if (vt && this.stamina >= 10) this.startVault(vt, mods.vaultSpeedMult);
        else if (wr && (wantSprint || !this.grounded) && this.stamina >= 12) {
          this.jumpBuffer = 0;
          this.stamina -= 12;
          this.wallRunTimer = 0.5;
          // Corre a lo largo del muro, con el cuerpo pegado a él.
          const nx = wr.wallX - this.px;
          const nz = wr.wallZ - this.pz;
          const along = -nz * Math.sin(this.pYaw) + nx * Math.cos(this.pYaw) >= 0 ? 1 : -1;
          this.pYaw = Math.atan2(-nz * along, nx * along);
          this.wallRunSide = nx * -Math.cos(this.pYaw) + nz * Math.sin(this.pYaw) > 0 ? 1 : -1;
          this.wallDir = { x: nx / Math.hypot(nx, nz), z: nz / Math.hypot(nx, nz) };
          this.grounded = false;
          this.airRun = true;
          this.vy = 5.4;
          gameAudio.wallRun();
          this.addCallout(this.px, this.py + 2.0, this.pz, 'IMPULSO MURO', 'parry');
        } else if (this.coyoteTimer > 0) {
          this.jumpBuffer = 0;
          this.coyoteTimer = 0;
          // Corriendo despega ya; quieto, primero flexiona.
          if (moving) this.leave();
          else this.jumpWind = 0.09;
        }
      }
      if (this.jumpWind > 0) {
        this.jumpWind -= dt;
        if (this.jumpWind <= 0 || moving) {
          this.jumpWind = 0;
          this.leave();
        }
      }
      this.ledgeAhead = null;
      if (!this.grounded && moving && this.vaultTimer <= 0) {
        const [fx, fz] = [Math.sin(this.pYaw), Math.cos(this.pYaw)];
        const ledge = (ahead: number) => {
          const t = findVaultTarget(this.px + fx * ahead, this.pz + fz * ahead, this.py, fx, fz, this.activeObstacles);
          return t?.isLedgeClimb ? t : null;
        };
        const near = ledge(0);
        // Estira los brazos al acercarse y se agarra solo al llegar.
        if (near && this.vy < 3.5 && this.stamina >= 10) this.startVault(near, mods.vaultSpeedMult);
        else {
          const t = near ?? ledge(1.1);
          if (t) this.ledgeAhead = { x: t.edgeX, y: t.edgeY, z: t.edgeZ };
        }
      }

      // Subir o bajar un escalón es seguir caminando: ni saltar de golpe ni caer.
      const rise = this.vaultTimer > 0 ? 0 : this.floorY - this.py;
      const step = this.grounded && this.vy === 0 && rise !== 0 && rise >= -0.45 && rise <= 0.72;
      if (step) this.py = Math.abs(rise) < 0.004 ? this.floorY : THREE.MathUtils.damp(this.py, this.floorY, 12, dt);
      else {
        this.vy -= 21 * dt;
        this.py += this.vy * dt;
      }
      const top = this.headroom();
      if (this.py > top) {
        this.py = top;
        this.vy = Math.min(0, this.vy);
      }
      if (step) this.airPeakY = this.py;
      else if (this.py <= this.floorY) {
        const dropH = this.airPeakY - this.floorY;
        if (!this.grounded && dropH >= 2.2 && !moving) {
          // Sin correr no rueda: cae agachado y apoya la mano.
          this.landHard = true;
          this.landTimer = LAND.hard;
          this.jolt(0.15);
          gameAudio.landingRoll();
          this.spawnBurst(this.px, this.floorY + 0.1, this.pz, 0x9b927d, 10, 2.5);
        } else if (!this.grounded && dropH >= 2.2) {
          // Automatic hero parkour landing roll off Monserrate / tall roofs!
          this.rollTimer = 0.42;
          gameAudio.landingRoll();
          this.spawnBurst(this.px, this.floorY + 0.1, this.pz, 0x9b927d, 10, 2.5);
          this.addCallout(this.px, this.floorY + 1.8, this.pz, 'RODAR DE CAÍDA', 'normal');
        } else if (!this.grounded && this.vy < -5) {
          this.landHard = false;
          this.landTimer = LAND.soft;
        }
        if (!this.grounded && this.vy < -2.5) gameAudio.land(surfaceAt(this.district, this.activeObstacles, this.px, this.pz, this.floorY), Math.min(1, -this.vy / 11));
        this.py = this.floorY;
        this.airPeakY = this.floorY;
        this.vy = 0;
        this.grounded = true;
      } else {
        if (this.grounded) this.airRun = this.pace() > 3.4;
        this.grounded = false;
      }
    }

    // Al rodar o esquivar también se sube el escalón de a poco.
    if (this.grounded && (this.rollTimer > 0 || this.dodgeTimer > 0) && this.py < this.floorY) {
      this.py = THREE.MathUtils.damp(this.py, this.floorY, 12, dt);
    }

    // Update Build Mode Ghost Preview position & validity
    if (this.buildMode) {
      const fx = -Math.sin(this.camYaw);
      const fz = -Math.cos(this.camYaw);
      const gx = this.px + fx * 3.1;
      const gz = this.pz + fz * 3.1;
      const gy = this.floorY;
      this.buildTarget = { x: gx, y: gy, z: gz };
      this.buildValid = isValidBuildPlacement(gx, gz, gy, this.activeObstacles);
      this.buildGhost.visible = true;
      this.buildGhost.position.set(gx, gy + (this.buildPiece === 'trap' ? 0.12 : 0.55), gz);
      this.buildGhost.scale.set(
        this.buildPiece === 'barricade' ? 1.0 : this.buildPiece === 'turret' ? 0.38 : 0.52,
        this.buildPiece === 'trap' ? 0.22 : this.buildPiece === 'turret' ? 1.1 : 1.0,
        this.buildPiece === 'barricade' ? 1.0 : 0.9
      );
      (this.buildGhost.material as THREE.MeshBasicMaterial).color.setHex(this.buildValid ? 0x5be38c : 0xe84838);
    } else {
      this.buildGhost.visible = false;
    }

    // Electric downed cable hazard check (safe if airborne or sliding swiftly over puddle edge!)
    this.electricZapCooldown = Math.max(0, this.electricZapCooldown - dt);
    this.inElectricHazard =
      this.py < 0.75 && !this.blackout() &&
      this.district.electric.some((eh) => Math.hypot(this.px - eh.x, this.pz - eh.z) < eh.radius);
    if (this.inElectricHazard && this.slideTimer <= 0 && this.electricZapCooldown <= 0) {
      this.electricZapCooldown = 0.65;
      this.hp -= this.perk('botas') ? 5 : 9;
      this.damageFlash = 0.65;
      this.jolt(0.35);
      gameAudio.electricZap();
      this.spawnBurst(this.px, this.py + 0.9, this.pz, 0x62d4ff, 12, 4.0);
      this.addCallout(this.px, this.py + 2.0, this.pz, '¡CHOQUE ELÉCTRICO!', 'disarm');
    }

    const inToxic = this.district.toxic.some((tz) => Math.hypot(this.px - tz.x, this.pz - tz.z) < tz.radius);
    if (inToxic) {
      this.hp -= (this.isCrouching ? 2.5 : 5.5) * (this.perk('pantalon') ? 0.7 : 1) * dt;
      if (Math.random() < 0.08) this.spawnBurst(this.px, this.py + 0.9, this.pz, 0x9ab842, 1, 1.2);
    }

    // Bleeding tick (stopped by Bandage [H])
    if (this.bleeding > 0) {
      const bRes = computeBleedingTick(this.bleeding, dt);
      this.bleeding = bRes.nextBleeding;
      this.hp -= bRes.hpLoss;
      if (Math.random() < 0.06) this.spawnBurst(this.px, this.py + 0.9, this.pz, 0xc42b23, 1, 1.4);
    }

    // Active reload animation countdown
    if (this.reloadTimer > 0) {
      this.reloadTimer = Math.max(0, this.reloadTimer - dt);
      if (this.reloadTimer === 0 && isRangedWeapon(this.weapon)) {
        this.inventory = applyReload(this.inventory, this.weapon);
      }
    }

    if (this.activeZipline?.cabin) this.rideCabin(this.activeZipline, dt);
    this.placeTrolleys(dt);

    // Clicker grab escape countdown
    if (this.grabEnemy) {
      this.grabTimer -= dt;
      this.grabProgress = Math.max(0, this.grabProgress - dt * 0.14);
      if (this.grabEnemy.state === 'dead') {
        this.grabEnemy = null;
      } else if (this.grabTimer <= 0) {
        const attacker = this.grabEnemy;
        this.grabEnemy = null;
        this.bleeding = 8.5;
        this.applyPlayerDamage(Math.round(attacker.damage * 1.15), true);
        this.showBanner('¡Mordida! Estás sangrando · Usa Vendaje [H]');
      }
    }

    // Dynamic Bogotá events (supply flares & quick ambushes)
    this.dynamicEventTimer -= dt;
    if (!this.guest) this.stepStreet(dt);
    if (this.dynamicEvent) {
      this.dynamicEvent.timer -= dt;
      if (this.dynamicEventMesh) {
        this.dynamicEventMesh.rotation.y += dt * 1.5;
      }
      if (this.dynamicEvent.timer <= 0) {
        if (this.dynamicEventMesh) {
          this.scene.remove(this.dynamicEventMesh);
          this.dynamicEventMesh = null;
        }
        this.dynamicEvent = null;
      }
    } else if (!this.guest && !this.street && this.phase === 'explore' && !this.hordeWaits() && this.dynamicEventTimer < 12) {
      if (!this.streetNext) {
        this.streetNext = pickStreet(this.streetLast, this.night > 0.35, Math.random());
        if (this.streetNext !== 'bengala') this.streetCast.load(this.streetNext, this.streetCount + 1);
      }
      if (this.dynamicEventTimer <= 0) this.launchNext();
    }

    // Periodic autosave every 22s during gameplay
    this.autosaveTimer -= dt;
    if (this.autosaveTimer <= 0) {
      this.autosaveTimer = 22;
      this.saveGameState();
    }

    // Subtle rotation for uncollected story note recorders
    for (const [nid, nm] of this.noteMeshes.entries()) {
      if (!this.foundNotes.includes(nid)) {
        nm.children[0].position.y = 0.25 + Math.sin(this.simTime * 3.0) * 0.05;
        nm.children[1].rotation.y += dt * 1.8;
      }
    }

    this.animatePlayerRig(dt);

    if (this.guest) {
      // Las oleadas las lleva quien creó la sala; aquí solo corre el reloj entre aviso y aviso.
      if (this.phase === 'explore' && this.district.id === 'centro' && !this.hordeWaits()) this.phaseTimer = Math.max(0, this.phaseTimer - dt);
    } else if (this.phase === 'explore') {
      // Lejos del refugio el reloj de la horda se detiene, para explorar sin apuro.
      if (this.guide) this.stepGuide();
      else if (this.district.id === 'centro' && !this.hordeWaits()) this.phaseTimer -= dt;
      // El vecino termina de llegar aunque ya no quede nadie.
      this.stepGoal(dt, 0);
      if (this.phaseTimer <= 0) this.triggerHordeWave();
    } else if (this.phase === 'horde') {
      const aliveWave = this.enemies.filter((e) => e.state !== 'dead' && e.fromWave).length;
      this.stepGoal(dt, aliveWave);
      if (aliveWave === 0 && this.goal?.signal) {
        if (this.goal.signal.left <= 0) void this.endNight();
      } else if (aliveWave === 0 && !this.goal?.siren?.on) {
        if (this.mode === 'resistencia' && this.wave >= this.maxWaves) {
          this.triggerGameOver(true);
          return;
        }
        this.goalDone = Boolean(this.goal && goalWon(this.goal, this.shelter));
        const aim = GOALS[goalOf(this.wave)].name;
        if (this.goalDone) this.goalPrize();
        this.wave += 1;
        this.phase = 'explore';
        this.phaseTimer = HORDE_REST[this.mode] + (this.hasZone('vigia') ? VIGIA_SECONDS : 0);
        this.dynamicEventTimer = Math.max(this.dynamicEventTimer, 7);
        this.harvest();
        if (helped(this.collected, 'abelardo')) {
          const s = this.shelter;
          for (const g of GATES) {
            // Lo derribado se levanta abierto, para no atrapar a nadie.
            if (s[g.hp] <= 0) s[g.shut] = false;
            s[g.hp] = Math.min(s.maxIntegrity, s[g.hp] + Math.round(s.maxIntegrity * 0.3));
          }
          this.rebuildActiveObstacles();
        }
        const help = SURVIVORS.filter((s) => ['rosa', 'hernan', 'abelardo', 'wilmer'].includes(s.id) && helped(this.collected, s.id)).map((s) => s.name);
        this.score += Math.round(200 * DIFFICULTY_META[this.difficulty].scoreMult);
        this.saveGameState();
        this.showBanner(`Oleada superada${this.goalDone ? ` · Objetivo cumplido: ${aim.toLowerCase()} (+1 PH y provisiones)` : ''} · ${this.mode === 'historia' ? 'Partida guardada' : 'Sigue'} (Oleada ${this.wave})${this.hasZone('huerta') ? ' · Huerta: +2 hierbas, +1 vendaje' : ''}${help.length ? ` · Ayudaron: ${help.join(', ')}` : ''}`);
        this.emitHud();
      }
    }

    if (this.shelter.turretBuilt && this.district.id === 'centro') {
      this.turretCooldown -= dt;
      let nearest: EnemyEntity | null = null;
      let bestD = 22;
      for (const e of this.enemies) {
        if (e.state === 'dead') continue;
        const d = Math.hypot(e.x - 3.2, e.z - 12.2);
        if (d < bestD && this.canHitEnemy({ x: 3.2, y: 3.0, z: 12.2 }, e)) {
          bestD = d;
          nearest = e;
        }
      }
      if (nearest) {
        this.world.turretHead.rotation.y = Math.atan2(3.2 - nearest.x, 12.2 - nearest.z);
        if (this.turretCooldown <= 0) {
          this.turretCooldown = 0.72;
          const engMult = this.unlockedSkills.includes('eng_shelter') ? 1.35 : 1.0;
          this.worldHurt(nearest, Math.round(28 * engMult), false);
          gameAudio.gunshot('pistol');
          const pos = this.tracerLine.geometry.attributes.position as THREE.BufferAttribute;
          pos.setXYZ(0, 3.2, 3.0, 12.2);
          pos.setXYZ(1, nearest.x, 1.3, nearest.z);
          pos.needsUpdate = true;
          this.tracerLine.visible = true;
          this.tracerTimer = 0.06;
        }
      }
    }

    // Free-placed automated sentry turrets targeting nearby enemies!
    for (const tur of this.placedTurrets) {
      tur.cooldown -= dt;
      let nearest: EnemyEntity | null = null;
      let bestD = 18;
      for (const e of this.enemies) {
        if (e.state === 'dead') continue;
        const d = Math.hypot(e.x - tur.x, e.z - tur.z);
        if (d < bestD && this.canHitEnemy({ x: tur.x, y: tur.y + 1.1, z: tur.z }, e)) {
          bestD = d;
          nearest = e;
        }
      }
      if (nearest) {
        tur.head.rotation.y = Math.atan2(tur.x - nearest.x, tur.z - nearest.z);
        if (tur.cooldown <= 0) {
          tur.cooldown = helped(this.collected, 'wilmer') ? 0.65 : 0.85;
          const engMult = this.unlockedSkills.includes('eng_shelter') ? 1.35 : 1.0;
          this.worldHurt(nearest, Math.round(24 * engMult), false);
          gameAudio.gunshot('pistol');
          const pos = this.tracerLine.geometry.attributes.position as THREE.BufferAttribute;
          pos.setXYZ(0, tur.x, tur.y + 1.1, tur.z);
          pos.setXYZ(1, nearest.x, nearest.y + 1.25, nearest.z);
          pos.needsUpdate = true;
          this.tracerLine.visible = true;
          this.tracerTimer = 0.06;
        }
      }
    }

    // Check radio mission location objectives
    if (this.inTunnel) this.advanceRadioMission('visit_tunnel', 1);
    if (this.district.id === 'chapinero' && this.pz < -36) this.advanceRadioMission('reach_lourdes', 1);
    if (this.district.id === 'monserrate' && this.py >= 11.5 && !this.activeZipline) this.advanceRadioMission('reach_monserrate', 1);

    this.updateSmokeClouds(dt);
    this.updatePeople(dt);
    this.updateAlly(dt);
    this.updateProjectiles(dt);
    this.updateFireZones(dt);
    this.updateTraps();
    this.blood.update(dt);
    this.updateEnemies(dt, inToxic);

    // Adaptive tension soundtrack scaled by combat state & boss presence
    const hasBoss = this.enemies.some((e) => e.state !== 'dead' && e.type === 'jefe');
    const maxAlert = this.enemies.reduce((acc, e) => (e.state !== 'dead' ? Math.max(acc, this.alertOf(e)) : acc), 0);
    const musicTension = hasBoss ? 1.0 : this.phase === 'horde' ? 0.82 : maxAlert >= 0.99 ? 0.78 : maxAlert >= 0.35 ? 0.45 : 0.1;
    gameAudio.updateMusic(dt, musicTension);
    const roofed = this.underRoof();
    gameAudio.setRoom(this.inTunnel ? 0.9 : roofed ? 0.35 : 0.05);
    this.stepMoans(dt);
    gameAudio.updateAmbience(dt, pickAmbience(this.district.id, this.px, this.pz, this.py, roofed, this.inTunnel, this.within(this.district.water)), { night: this.timeOfDayPhase === 'noche', rain: this.rainIntensity, roofed: roofed || this.inTunnel, calm: 1 - musicTension });

    if (this.hp <= 0) {
      this.hp = Math.max(0, this.hp);
      this.stayDown(dt);
    }
  }

  /** Lo que dan el refugio y los vecinos al superar una oleada. */
  private harvest() {
    if (this.hasZone('huerta')) {
      this.inventory.herbs += 2;
      this.inventory.bandages += 1;
    }
    if (helped(this.collected, 'wilmer') && !this.guest) for (const at of this.sprung) this.putBuild({ kind: 'trap', ...at }, false, true);
    this.sprung = [];
    if (helped(this.collected, 'rosa')) this.inventory.bandages += 2;
    if (helped(this.collected, 'hernan')) { this.inventory.arrows += 4; this.inventory.wood += 2; }
  }

  private updateSmokeClouds(dt: number) {
    this.inSmokeCloud = false;
    for (let i = this.smokeClouds.length - 1; i >= 0; i--) {
      const sc = this.smokeClouds[i];
      sc.life -= dt;
      if (!sc.isSpore && Math.hypot(this.px - sc.x, this.pz - sc.z) < sc.radius) {
        this.inSmokeCloud = true;
      }
      if (sc.isSpore && !this.guest) {
        for (const e of this.enemies) {
          if (e.state === 'dead') continue;
          if (Math.hypot(e.x - sc.x, e.z - sc.z) < sc.radius) {
            e.hp -= 18 * dt;
            e.posture -= 16 * dt;
            if (e.hp <= 0) this.damageEnemy(e, 1, false);
          }
        }
      }
      sc.group.rotation.y += dt * 0.25;
      const fade = Math.max(0, Math.min(1, sc.life / 2.0));
      sc.group.children.forEach((ch) => {
        const m = (ch as THREE.Mesh).material as THREE.MeshBasicMaterial;
        m.opacity = 0.42 * fade;
      });
      if (sc.life <= 0) {
        this.scene.remove(sc.group);
        this.smokeClouds.splice(i, 1);
      }
    }
  }

  private updateAlly(dt: number) {
    if (this.allyCalloutTimer > 0) {
      this.allyCalloutTimer -= dt;
      if (this.allyCalloutTimer <= 0) this.allyCallout = null;
    }
    if (this.allyMuzzleTimer > 0) {
      this.allyMuzzleTimer -= dt;
      if (this.allyMuzzleTimer <= 0) this.allyRig.muzzleFlash.visible = false;
    }
    if (this.allyCooldown > 0) this.allyCooldown -= dt;

    this.gateCallTimer -= dt;
    this.allyFixing = false;
    if (this.guest) return this.mirrorAlly(dt);
    if (this.allyAway) return;

    // Gentle HP recovery near shelter
    if (this.district.id === 'centro' && Math.hypot(this.allyX - SHELTER_GATE.x, this.allyZ - SHELTER_GATE.z) < 10) {
      this.allyHp = Math.min(this.allyMaxHp, this.allyHp + dt * 4);
    }

    if (this.activeZipline?.cabin && this.allyMode === 'follow') {
      // Va en la misma cabina.
      this.allyX = this.px + 0.45;
      this.allyY = this.py;
      this.allyZ = this.pz + (this.activeZipline.endZ > this.activeZipline.startZ ? -0.9 : 0.9);
      this.allyYaw = Math.atan2(0, this.activeZipline.endZ - this.activeZipline.startZ);
      this.allyWalkPhase = 0;
      this.allyRig.root.position.set(this.allyX, this.allyY, this.allyZ);
      this.allyRig.root.rotation.y = this.allyYaw;
      if (this.allyAvatar) this.poseAlly(dt, null);
      return;
    }

    let doing: string | null = null;
    // Arriba en la torre, o subiendo: nada más hasta volver a pisar el patio.
    const home = this.allyMode === 'guard' && this.district.id === 'centro';
    const gateHurt = this.shelter.integrity < this.shelter.maxIntegrity * ALLY_FIX.upTo;
    // Entre oleadas da vueltas por el patio; con horda o con el portón dañado, a su puesto.
    const beat = home && this.phase !== 'horde' && !gateHurt && inYard(this.allyX, this.allyZ) ? ALLY_BEATS[this.allyBeat] : null;
    if (beat?.tower && !this.hasZone('vigia')) this.allyBeat += 1;
    if (this.allyPerch > 0 || (beat?.tower && Math.hypot(this.allyX - beat.x, this.allyZ - beat.z) < 0.35)) {
      const up = Boolean(beat?.tower) && this.allyBeatTimer < beat!.secs;
      this.allyPerch = THREE.MathUtils.clamp(this.allyPerch + (up ? 1.3 : beat ? -1.4 : -3.4) * dt, 0, TOWER_LONG);
      let left = this.allyPerch;
      const i = Math.max(1, TOWER_WAY.findIndex((p, k) => k > 0 && (left -= Math.hypot(p[0] - TOWER_WAY[k - 1][0], p[2] - TOWER_WAY[k - 1][2])) <= 0.001));
      const [a, b] = [TOWER_WAY[i - 1], TOWER_WAY[i]];
      const k = 1 + left / Math.hypot(b[0] - a[0], b[2] - a[2]);
      this.allyX = a[0] + (b[0] - a[0]) * k;
      this.allyZ = a[2] + (b[2] - a[2]) * k;
      this.allyY = THREE.MathUtils.damp(this.allyY, floorUnder(this.allyX, this.allyZ, a[1] + (b[1] - a[1]) * k + 0.4, this.activeObstacles), 14, dt);
      const top = this.allyPerch >= TOWER_LONG;
      const face = top ? Math.PI : Math.atan2(b[0] - a[0], b[2] - a[2]) + (up ? 0 : Math.PI);
      this.allyYaw += Math.atan2(Math.sin(face - this.allyYaw), Math.cos(face - this.allyYaw)) * Math.min(1, dt * 7);
      if (top) {
        this.allyBeatTimer += dt;
        doing = beat?.clip ?? null;
      } else if (!up && this.allyPerch <= 0 && beat?.tower) {
        this.allyBeatTimer = 0;
        this.allyBeat += 1;
      }
      return this.allyGuns(dt, this.activeObstacles, doing);
    }
    const goalX = beat ? beat.x : this.allyMode === 'guard' ? this.district.guard.x : this.px - Math.cos(this.camYaw) * 2.2 * this.shoulderSide - Math.sin(this.camYaw) * 0.4;
    const goalZ = beat ? beat.z : this.allyMode === 'guard' ? this.district.guard.z : this.pz + Math.sin(this.camYaw) * 2.2 * this.shoulderSide - Math.cos(this.camYaw) * 0.4;
    // Con el portón cerrado de por medio pasa por el postigo, sin abrirles a los demás.
    if (this.gateBlocks()) {
      const inside = this.allyMode === 'guard' || this.playerInYard();
      const between = Math.abs(this.allyX - SHELTER_GATE.x) < 0.6 && Math.abs(this.allyZ - SHELTER_GATE.z) < 0.7;
      if (between || inside !== inYard(this.allyX, this.allyZ)) return this.passWicket(dt, inside ? 1 : -1);
    }
    const dxG = goalX - this.allyX;
    const dzG = goalZ - this.allyZ;
    const distG = Math.hypot(dxG, dzG);

    if (distG > (this.allyMode === 'guard' ? 0.3 : 1.2)) {
      const spd = (beat ? 1.5 : distG > 10 ? 7.4 : 4.8) * stairPace(this.allyTrack.slope);
      const guard = this.allyMode === 'guard';
      const me = { x: this.allyX, y: this.allyY, z: this.allyZ };
      const goal = { x: goalX, y: guard ? this.nav.floor(goalX, goalZ) : this.py, z: goalZ };
      // Si el lugar a tu lado queda detrás de algo, viene hacia ti y se detiene cerca.
      const beside = guard || (Math.abs(this.nav.floor(goalX, goalZ) - this.py) < 1 && this.nav.clear(me.x, me.z, goalX, goalZ));
      if (beside || Math.hypot(this.px - me.x, this.pz - me.z) > 2.2) {
        const res = this.walkStep(me, beside ? goal : { x: this.px, y: this.py, z: this.pz }, guard ? `guardia${beat ? this.allyBeat : ''}` : 'jugador', spd * dt, 0.44);
        this.allyX = res.x;
        this.allyZ = res.z;
        this.allyY = THREE.MathUtils.damp(this.allyY, res.floorY, 10, dt);
        this.allyYaw = res.yaw;
      }
      this.allyWalkPhase += dt * 9;
    } else {
      this.allyWalkPhase *= 0.9;
      if (beat) {
        this.allyYaw = THREE.MathUtils.damp(this.allyYaw, beat.yaw, 5, dt);
        this.allyBeatTimer += dt;
        doing = beat.clip ?? null;
        if (this.allyBeatTimer > beat.secs) {
          this.allyBeatTimer = 0;
          this.allyBeat = (this.allyBeat + 1) % ALLY_BEATS.length;
        }
      } else if (home) {
        this.allyYaw = Math.PI;
        if (this.phase !== 'horde' && gateHurt) this.allyRepairs(dt);
      } else if (this.allyMode === 'guard') {
        // Llegó a la salida del barrio: sigue camino al refugio.
        this.allyAway = true;
        return;
      }
    }
    this.allyGuns(dt, home && distG < 1 && this.allyMode === 'guard' && !beat ? this.throughGate : this.activeObstacles, doing);
  }

  /** Dispara al que tenga a tiro y coloca a Mateo en su sitio. */
  private allyGuns(dt: number, among: BoxObstacle[], doing: string | null) {
    this.allyDoing = doing;
    // Combat support: shoot closest enemy within range
    let nearest: EnemyEntity | null = null;
    let bestD = 20;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const d = Math.hypot(e.x - this.allyX, e.z - this.allyZ);
      if (
        d < bestD &&
        (this.alertOf(e) >= 0.9 || this.phase === 'horde') &&
        this.canHitEnemy({ x: this.allyX, y: this.allyY + 1.35, z: this.allyZ }, e, among)
      ) {
        bestD = d;
        nearest = e;
      }
    }
    if (nearest) {
      this.allyFixing = false;
      this.allyYaw = Math.atan2(nearest.x - this.allyX, nearest.z - this.allyZ);
      if (this.allyCooldown <= 0) {
        this.allyCooldown = 1.25;
        const dmg = this.unlockedSkills.includes('eng_shelter') ? 32 : 24;
        this.worldHurt(nearest, dmg, false, false, `Mateo ${dmg}`);
        this.allyRig.muzzleFlash.visible = true;
        spinFlash();
        this.allyMuzzleTimer = 0.08;
        gameAudio.from({ x: this.allyX, y: this.allyY, z: this.allyZ }, (a) => a.gunshot('pistol'), 6);
        const pos = this.tracerLine.geometry.attributes.position as THREE.BufferAttribute;
        pos.setXYZ(0, this.allyX, this.allyY + 1.25, this.allyZ);
        pos.setXYZ(1, nearest.x, nearest.y + 1.25, nearest.z);
        pos.needsUpdate = true;
        this.tracerLine.visible = true;
        this.tracerTimer = 0.06;
        if (Math.random() < 0.25 && !this.allyCallout) {
          this.setAllyCallout(nearest.type === 'jefe' ? '¡Dispara a la cabeza!' : '¡Blanco abatido!');
        }
      }
    }

    this.allyRig.root.position.set(this.allyX, this.allyY, this.allyZ);
    this.allyRig.root.rotation.y = this.allyYaw;
    if (this.allyAvatar) {
      this.poseAlly(dt, nearest, nearest ? null : doing);
      return;
    }
    const sw = Math.sin(this.allyWalkPhase) * 0.48;
    this.allyRig.leftLeg.rotation.x = sw;
    this.allyRig.rightLeg.rotation.x = -sw;
    this.allyRig.leftArm.rotation.x = -0.35 - sw * 0.3;
    this.allyRig.rightArm.rotation.x = nearest ? -1.15 : -0.35 + sw * 0.3;
  }

  /** Arregla el portón de a poco y gratis, hasta cierto punto: el resto pide materiales. */
  private allyRepairs(dt: number) {
    const s = this.shelter;
    const before = s.integrity;
    this.allyFixing = true;
    s.integrity = Math.min(s.maxIntegrity * ALLY_FIX.upTo, before + dt * ALLY_FIX.perSecond);
    if (before <= 0) {
      // Vuelve a su sitio abierto: así no atrapa a nadie al levantarse.
      s.gateShut = false;
      this.rebuildActiveObstacles();
    }
    if (Math.floor(this.simTime * 1.4) !== Math.floor((this.simTime - dt) * 1.4)) this.spawnBurst(this.allyX, 0.7, SHELTER_GATE.z + 0.2, 0xd0a060, 3, 1.6);
    if (s.integrity >= s.maxIntegrity * ALLY_FIX.upTo) this.mateoRadio('El portón quedó firme. Para dejarlo nuevo hace falta madera y chatarra.');
  }

  private loadAvatar() {
    const request = ++this.avatarRequest;
    PlayerAvatar.load(this.profile).then((avatar) => {
      if (request !== this.avatarRequest || this.disposed) return avatar.dispose();
      this.avatar?.dispose();
      this.avatar = avatar;
      this.playerRig.bodyPivot.visible = false;
      this.playerRig.root.add(avatar.root, this.playerRig.weaponMount);
      this.syncWeaponVisibility();
      this.animatePlayerRig(0);
    }).catch((err) => console.error('No se pudo cargar el personaje animado', err));
  }

  /** Mateo primero y después cada enemigo, de a uno para no congelar el menú. */
  private async loadCast() {
    // Con mala suerte (teléfono lento) se deja jugar igual y el resto carga en marcha.
    window.setTimeout(() => { this.ready = 1; }, 15000);
    try {
      const mateo = (await loadNpc(MATEO))();
      if (this.disposed) return;
      this.allyAvatar = mateo;
      this.allyRig.body.visible = false;
      mateo.root.scale.setScalar(mateo.height);
      this.allyRig.root.add(mateo.root, this.allyRig.gun);
      this.poseAlly(0, null);
      const looks = [...Object.values(ENEMY_LOOKS).flat(), ...SURVIVORS.map((s) => s.look)];
      const sample = new THREE.Group();
      for (const [i, look] of looks.entries()) {
        await new Promise((r) => window.setTimeout(r, 10));
        if (this.disposed) return;
        sample.add((await loadNpc(look))().root);
        this.ready = Math.max(this.ready, 0.95 * ((i + 1) / looks.length));
      }
      await this.warm(sample);
    } catch (err) {
      console.error('No se pudieron cargar los personajes animados', err);
    } finally {
      this.ready = 1;
    }
  }

  /** Compila los sombreadores en el menú; si no, el juego se congela la primera vez que aparece cada cosa. */
  private async warm(sample: THREE.Group) {
    const r = this.renderer;
    const before = r.getRenderTarget();
    // El acabado de cine dibuja en otro lienzo y eso cambia el sombreador.
    r.setRenderTarget(QUALITY[this.built].film ? this.finish.canvas : null);
    const jobs = [r.compileAsync(this.scene, this.camera), r.compileAsync(sample, this.camera, this.scene)];
    r.setRenderTarget(before);
    await Promise.all(jobs);
  }

  private async dressEnemy(e: EnemyEntity) {
    const looks = ENEMY_LOOKS[e.type];
    const make = await loadNpc(looks[e.id % looks.length]).catch(() => null);
    if (!make || this.disposed || e.state === 'dead' || !this.enemies.includes(e)) return;
    const avatar = make();
    e.avatar = avatar;
    // Se conserva la luz del jefe; el cuerpo de piezas se oculta.
    for (const c of e.rig.body.children) c.visible = c instanceof THREE.PointLight;
    avatar.root.scale.setScalar(avatar.height * e.rig.body.scale.x);
    e.rig.root.add(avatar.root);
    e.rig.hitMeshes = avatar.flashMeshes();
    if (e.rig.rifleMesh) {
      e.mount = new THREE.Group();
      e.rig.rifleMesh.position.set(0, 0, 0);
      e.mount.add(e.rig.rifleMesh);
      e.rig.root.add(e.mount);
    }
    this.poseEnemy(e, 0);
  }

  private poseEnemy(e: EnemyEntity, dt: number) {
    if (!e.avatar) return;
    follow(e.track, e.x, e.z, dt);
    const armed = e.type === 'saqueador' && !e.disarmed;
    const windup = e.type === 'jefe' ? 0.72 : e.type === 'bruto' ? 0.65 : 0.44;
    // Un solo gesto repartido entre aviso, golpe y recuperación: el impacto cae al final del aviso.
    const flying = Boolean(e.leap) && e.state === 'attack';
    const melee = armed || (e.leap && e.state !== 'recover') ? null
      : this.grabEnemy === e || (this.mateHere && this.mate!.now!.grab === e.id) ? 0.42 + 0.06 * Math.sin(this.simTime * 14)
      : e.state === 'windup' ? 0.45 * (1 - Math.max(0, e.stateTimer) / windup)
        : e.state === 'attack' ? 0.45 + 0.15 * (1 - Math.max(0, e.stateTimer) / (e.type === 'bruto' ? 0.48 : 0.2))
          : e.state === 'recover' ? 0.6 + 0.4 * (1 - Math.max(0, e.stateTimer) / 0.45)
            : null;
    const p = e.prey;
    const chest = p.y + (p.crouching ? 0.7 : 1.25) - e.y - 1.4;
    const reach = Math.hypot(p.x - e.x, p.z - e.z) || 1;
    const flat = Math.hypot(this.px - e.x, this.pz - e.z) || 1;
    e.avatar.setFar(flat > 18);
    // Más allá de una cuadra y media, entre la niebla, no se distingue.
    e.rig.root.visible = flat < 62;
    if (flat >= 62) return;
    e.track.slope = flat < 25 ? this.climbing(e.track, e.y, dt) : 0;
    const punch = e.type === 'saqueador' && !armed ? PUNCHES[e.id % 2] : null;
    const raised = armed && !e.low && (e.state === 'windup' || e.state === 'attack' || e.state === 'chase' || e.state === 'investigate');
    e.avatar.update(dt, {
      ...STANDING,
      weapon: armed ? 'shotgun' : 'machete',
      infected: e.type !== 'saqueador',
      slope: e.track.slope,
      // De lejos no se nota dónde pisan.
      ground: flat < 25 || e.state === 'dead' ? this.footing : undefined,
      walls: this.walls,
      vx: e.track.vx,
      vz: e.track.vz,
      yaw: e.yaw,
      dead: e.state === 'dead',
      fall: e.fall,
      hurt: e.hurt,
      melee: punch && melee !== null ? swingPose(melee, 1, { from: punch.from, hit: punch.hit, to: punch.to }, 0.45) : melee,
      swing: punch,
      victim: this.victimPose(e),
      shamble: e.type !== 'saqueador' && flat < 25 ? e.shamble : undefined,
      stumble: e.trip > 0 && e.state !== 'dead' ? 1 - e.trip / TRIP : null,
      vault: e.climb ?? null,
      windup: Boolean(e.leap) && e.state === 'windup',
      crouching: Boolean(e.low) || (Boolean(e.leap) && e.state === 'windup'),
      grounded: !flying,
      air: flying ? { vy: 9 * (e.stateTimer / e.leap!.secs - 0.5), run: true, ledge: null } : null,
      stagger: e.state === 'stagger' && e.dazed ? 0.42 + 0.08 * Math.sin(this.simTime * 5) : null,
      recoil: e.state === 'stagger' && !e.dazed ? 1 - Math.min(1, Math.max(0, e.stateTimer) / 0.42) : null,
      gunRaised: raised,
      gunDir: raised ? { x: Math.sin(e.yaw) * reach, y: chest, z: Math.cos(e.yaw) * reach } : viewDir(e.yaw + Math.PI, 0.6),
    }, e.mount);
  }

  /** Lo está rematando quien juega o su compañero. */
  private victimPose(e: EnemyEntity): AvatarState['victim'] {
    const mine = this.execTarget === e ? this.takedown : null;
    const his = !mine && this.mateHere && this.mate!.now!.fin?.id === e.id ? this.mate!.now!.fin : null;
    const f = mine?.f ?? (his && FINISHERS[his.weapon]?.[his.back ? 'back' : 'front']);
    return f ? { kind: f.victim, t: Math.min(1, (mine ?? his)!.t / Math.max(0.3, f.hit)) } : null;
  }

  private poseAlly(dt: number, target: EnemyEntity | null, doing: string | null = null) {
    if (!this.allyAvatar) return;
    follow(this.allyTrack, this.allyX, this.allyZ, dt);
    this.allyTrack.slope = this.climbing(this.allyTrack, this.allyY, dt);
    const speed = Math.hypot(this.allyTrack.vx, this.allyTrack.vz);
    const state: AvatarState = {
      ...STANDING,
      weapon: 'shotgun',
      vx: this.allyTrack.vx,
      vz: this.allyTrack.vz,
      yaw: this.allyYaw,
      ground: this.footing,
      slope: this.allyTrack.slope,
      sprinting: speed > 6.5,
      crouching: this.isCrouching && !target && speed < 5,
      kneel: this.allyFixing,
      doing,
      gunRaised: Boolean(target),
      gunDir: target ? { x: target.x - this.allyX, y: target.y + 1.2 - this.allyY - 1.4, z: target.z - this.allyZ } : viewDir(this.allyYaw + Math.PI, 0.6),
    };
    this.allyAvatar.update(dt, state, this.allyRig.gun);
  }

  private foundGarments(): GarmentId[] {
    // La ropa se lleva puesta a todos los barrios.
    return Object.values(DISTRICTS).flatMap((d) => d.loot.flatMap((l) => (l.garment && this.collected.has(l.id) ? [l.garment] : [])));
  }

  private perk(id: GarmentId): boolean {
    return hasPerk(id, this.profile.outfit, this.foundGarments());
  }

  /** Dónde apoya cada pie, sin contar lo que queda más arriba de la rodilla. */
  /** Pasos, golpes y armas que caen, de quien juega y de los demás. */
  private bodyNoise = (what: 'paso' | 'cuerpo' | 'arma', at: THREE.Vector3, power: number, who: PlayerAvatar) => {
    if (this.screen !== 'playing') return;
    const mine = who === this.avatar;
    const heavy = who.root.getWorldScale(_noiseScale).y > 1.13;
    if (what !== 'paso') return gameAudio.from(at, (a) => (what === 'arma' ? a.gunDrop() : a.thud(power, heavy)), 2);
    const on = surfaceAt(this.district, this.activeObstacles, at.x, at.z, at.y - 0.1);
    const wet = this.rainIntensity > 0.3 && !this.inTunnel && !this.underRoof();
    const pace = Math.min(1, power / 6.5);
    if (!mine) return gameAudio.from(at, (a) => a.footstep(on, Math.max(0.25, pace), heavy, wet), heavy ? 2.2 : 1);
    gameAudio.footstep(on, this.isCrouching ? pace * 0.25 : pace, false, wet);
    if (Math.random() < 0.25 + 0.5 * pace) gameAudio.rustle(this.isCrouching ? 0.2 : pace, true);
  };

  /** Cada tanto se oye a uno de los infectados que andan cerca. */
  private stepMoans(dt: number) {
    if ((this.moanIn -= dt) > 0) return;
    const near = this.enemies.filter((e) => e.state !== 'dead' && e.type !== 'saqueador' && e.out === undefined && Math.hypot(e.x - this.px, e.z - this.pz) < 26);
    this.moanIn = near.length ? 1.6 + (Math.random() * 7) / Math.sqrt(near.length) : 1;
    const e = near[Math.floor(Math.random() * near.length)];
    if (e) gameAudio.from({ x: e.x, y: e.y + 1.5, z: e.z }, (a) => a.moan(e.type, e.state === 'chase' || e.state === 'windup'), 1.8);
  }

  private footing = (x: number, z: number, y: number) => floorUnder(x, z, y + 0.5, this.activeObstacles);

  private walls = (x: number, z: number, y: number, r: number) => resolveCircleAABB(x, z, y, r, this.activeObstacles);

  /** Cómo cae quien juega: empujado por quien tenga encima o, si no hay nadie, de espaldas. */
  private myFall(): Fall {
    const near = this.enemies.filter((e) => e.state !== 'dead').map((e) => ({ x: this.px - e.x, z: this.pz - e.z, d: Math.hypot(this.px - e.x, this.pz - e.z) })).sort((a, b) => a.d - b.d)[0];
    if (near && near.d > 0.1 && near.d < 4) return { x: near.x / near.d, z: near.z / near.d, power: 0.35 };
    return { x: -Math.sin(this.pYaw), z: -Math.cos(this.pYaw), power: 0.05 };
  }

  private neckAt = new THREE.Vector3();
  /** El cuello de quien se remata; ya suelto, queda donde estaba. */
  private victimNeck() {
    return this.execTarget?.avatar?.neck(this.neckAt) ?? this.neckAt;
  }

  private updateAvatar(avatar: PlayerAvatar, dt: number) {
    const prev = this.avatarPrev;
    follow(prev, this.px, this.pz, dt);
    this.avatarRoll = (this.dodgeTimer > 0 && this.dodge === 'rodada') || this.rollTimer > 0 ? (this.rollTimer > 0 ? 0.14 : 0.32) : Math.max(0, this.avatarRoll - dt);
    const dodging = this.dodgeTimer > 0;
    avatar.root.scale.setScalar(avatar.height);
    this.updateSwap(dt);
    const raised = (this.isAiming || this.attackCooldown > 0) && !this.swap && !this.takedown;
    const wrap = this.act?.kind === 'curar' ? THREE.MathUtils.smoothstep(this.act.t, 0.15, 0.8) : 0;
    avatar.setBandage(wrap || (this.simTime < this.bandageUntil ? 1 : 0));
    const pose: AvatarState = {
      weapon: this.takedown ? this.takedown.weapon : this.swap ? (this.swap.t < 0.5 ? this.swap.from : this.swap.to) : this.weapon,
      swap: this.swap,
      vx: prev.vx,
      vz: prev.vz,
      yaw: this.pYaw,
      grounded: this.grounded,
      crouching: this.isCrouching,
      sprinting: this.isSprinting && this.isMoving,
      guarding: this.isGuarding || this.parryTimer > 0,
      dead: this.hp <= 0,
      // Con alguien que pueda levantarlo usa la animación.
      fall: this.hp <= 0 && !this.mateHere ? (this.pose.fall ?? this.myFall()) : undefined,
      walls: this.walls,
      gunRaised: raised && this.reloadTimer <= 0,
      gunDir: raised && this.reloadTimer <= 0 ? this.getAimDir() : viewDir(this.pYaw + Math.PI, 0.6),
      reload: this.reloadTimer > 0 ? 1 - this.reloadTimer / getWeaponReloadDuration(this.weapon) : null,
      melee: this.meleeAnimTimer > 0 ? swingPose(this.meleeAnimDur - this.meleeAnimTimer, this.meleeAnimDur, this.swingMove) : null,
      swing: this.swingMove,
      finish: this.takedown ? { f: this.takedown.f, t: this.takedown.t, neck: this.victimNeck() } : null,
      step: dodging && this.dodge !== 'rodada' && this.grounded ? { t: 1 - this.dodgeTimer / DODGES[this.dodge].secs, ...this.dodgeDir } : null,
      act: this.act?.kind === 'reparar' ? null : (this.act as AvatarState['act']),
      kneel: this.act?.kind === 'reparar',
      vault: this.vaultTimer > 0 ? { ...this.vaultMove!, t: 1 - this.vaultTimer / this.vaultDur } : null,
      slide: this.slideTimer > 0 ? 1 - this.slideTimer / 0.46 : null,
      air: this.grounded || this.vaultTimer > 0 ? null : { vy: this.vy, run: this.airRun, ledge: this.ledgeAhead },
      windup: this.jumpWind > 0,
      land: this.landTimer > 0 && this.grounded ? { t: 1 - this.landTimer / (this.landHard ? LAND.hard : LAND.soft), hard: this.landHard } : null,
      wallRunSide: this.wallRunTimer > 0 ? this.wallRunSide : 0,
      ground: this.footing,
      slope: this.slope,
      zipline: this.activeZipline && !this.activeZipline.cabin
        ? { grab: this.zip.grab, swing: this.zip.swing, bar: zipBar(this.activeZipline, this.zip.s) } : null,
      // El giro se ve entero aunque el impulso dure menos.
      roll: this.avatarRoll > 0 && this.grounded,
      rollYaw: dodging ? Math.atan2(this.dodgeDir.x, this.dodgeDir.z) : this.pYaw,
    };
    this.pose = pose;
    avatar.update(dt, pose, this.playerRig.weaponMount);
  }

  private animatePlayerRig(dt: number) {
    if (this.avatar) {
      this.playerRig.root.position.set(this.px, this.py, this.pz);
      this.playerRig.root.rotation.y = this.pYaw;
      this.updateAvatar(this.avatar, dt);
      return;
    }
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.pYaw;

    const crouchDrop = this.slideTimer > 0 ? 0.62 : this.isCrouching ? 0.8 : 1.0;
    this.playerRig.bodyPivot.scale.set(1 / Math.sqrt(this.squashY), this.squashY * crouchDrop, 1 / Math.sqrt(this.squashY));

    // Subtle idle breathing & natural head look-around
    const breath = Math.sin(this.simTime * 2.2) * 0.015;
    this.playerRig.torso.position.y = 1.01 + breath;
    this.playerRig.torso.rotation.z = this.wallRunTimer > 0 ? this.wallRunSide * -0.34 : 0;
    this.playerRig.torso.rotation.x =
      this.rollTimer > 0
        ? (1 - this.rollTimer / 0.42) * Math.PI * 2
        : this.slideTimer > 0
          ? -0.46
          : this.execTimer > 0
            ? 0.55
            : this.vaultTimer > 0
              ? 0.68
              : this.dodgeTimer > 0
                ? 1.15
                : this.isCrouching
                  ? 0.36
                  : this.isSprinting
                    ? 0.19
                    : 0.04;

    const swinging = this.meleeAnimTimer > 0 || this.execTimer > 0;
    const isMoving = this.keys.has('KeyW') || this.keys.has('KeyS') || this.keys.has('KeyA') || this.keys.has('KeyD') ||
      this.keys.has('ArrowUp') || this.keys.has('ArrowDown') || this.keys.has('ArrowLeft') || this.keys.has('ArrowRight');

    // Articulated leg stride + knee bend!
    const legAmp = isMoving && this.grounded && this.slideTimer <= 0 ? (this.isSprinting ? 0.72 : 0.46) : 0;
    const stride = Math.sin(this.walkPhase) * legAmp;
    this.playerRig.leftLeg.rotation.x = this.slideTimer > 0 ? -0.9 : this.wallRunTimer > 0 ? Math.sin(this.simTime * 16) * 0.7 : stride;
    this.playerRig.rightLeg.rotation.x = this.slideTimer > 0 ? 0.45 : this.wallRunTimer > 0 ? -Math.sin(this.simTime * 16) * 0.7 : -stride;
    this.playerRig.leftShin.rotation.x = this.slideTimer > 0 ? 0.85 : Math.max(0, -stride * 0.78 + (isMoving ? 0.12 : 0.03));
    this.playerRig.rightShin.rotation.x = this.slideTimer > 0 ? 0.35 : Math.max(0, stride * 0.78 + (isMoving ? 0.12 : 0.03));

    // Expressive head subtle scan when idle/stealth
    this.playerRig.head.rotation.y = isMoving ? 0 : Math.sin(this.simTime * 0.85) * 0.11;
    this.playerRig.head.rotation.x = this.isCrouching ? -0.22 : 0;

    if (swinging) {
      const p = this.execTimer > 0 ? Math.sin((1 - this.execTimer / 0.62) * Math.PI) : 1 - this.meleeAnimTimer / this.meleeAnimDur;
      const arc = Math.sin(p * Math.PI);
      const dir = this.meleeComboStep === 2 ? -1 : 1;
      this.playerRig.rightArm.rotation.x = -1.4 + arc * 1.2;
      this.playerRig.rightArm.rotation.z = dir * (0.95 - arc * 1.9);
      this.playerRig.rightForearm.rotation.x = -0.55;
      this.playerRig.torso.rotation.y = -dir * (arc * 0.48);
    } else if (this.reloadTimer > 0) {
      const rWave = Math.sin(this.reloadTimer * 12) * 0.25;
      this.playerRig.rightArm.rotation.x = -0.82 + rWave;
      this.playerRig.rightArm.rotation.z = -0.28;
      this.playerRig.rightForearm.rotation.x = -0.95;
      this.playerRig.leftArm.rotation.x = -0.92 - rWave;
      this.playerRig.leftForearm.rotation.x = -0.95;
      this.playerRig.torso.rotation.y = 0.18;
    } else if (this.parryTimer > 0 || this.isGuarding) {
      this.playerRig.rightArm.rotation.x = -1.25;
      this.playerRig.rightArm.rotation.z = -0.6;
      this.playerRig.rightForearm.rotation.x = -0.95;
      this.playerRig.leftArm.rotation.x = -1.05;
      this.playerRig.leftForearm.rotation.x = -0.85;
    } else if (this.isAiming || !WEAPON_META[this.weapon].isMelee) {
      // Arma arriba al apuntar o disparar; si no, en guardia baja.
      const raised = this.isAiming || this.attackCooldown > 0;
      const lift = raised ? this.camPitch - this.recoil : 0;
      const pose = raised ? [-1.42 + lift, -0.18, -1.2 + lift, -0.52] : [-0.55, -0.75, -0.6, -0.95];
      const rig = this.playerRig;
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, pose[0], 14, dt);
      rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, 0, 14, dt);
      rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, pose[1], 14, dt);
      rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, pose[2], 12, dt);
      rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, pose[3], 12, dt);
      rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, 0, 12, dt);
    } else if (this.inCover) {
      this.playerRig.torso.rotation.y = THREE.MathUtils.damp(this.playerRig.torso.rotation.y, -0.35, 10, dt);
      this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.x, -0.55, 10, dt);
      this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.x, -0.68, 10, dt);
    } else {
      this.playerRig.rightArm.rotation.x = -stride * 0.72;
      this.playerRig.rightArm.rotation.z = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.z, -0.08, 10, dt);
      this.playerRig.rightForearm.rotation.x = THREE.MathUtils.damp(this.playerRig.rightForearm.rotation.x, isMoving ? -0.35 : -0.15, 10, dt);
      this.playerRig.leftArm.rotation.x = stride * 0.72;
      this.playerRig.leftForearm.rotation.x = THREE.MathUtils.damp(this.playerRig.leftForearm.rotation.x, isMoving ? -0.35 : -0.15, 10, dt);
      this.playerRig.torso.rotation.y = THREE.MathUtils.damp(this.playerRig.torso.rotation.y, 0, 10, dt);
    }
    this.orientWeapon();
  }

  /** El cañón sigue la mira en vez de heredar el giro del antebrazo. */
  private orientWeapon() {
    const mount = this.playerRig.weaponMount;
    if (!isRangedWeapon(this.weapon)) {
      mount.quaternion.identity();
      return;
    }
    const raised = this.isAiming || this.attackCooldown > 0;
    const d = raised ? this.getAimDir() : viewDir(this.pYaw + Math.PI, 0.6);
    _axisZ.set(d.x, d.y, d.z);
    _axisX.crossVectors(_UP, _axisZ).normalize();
    _axisY.crossVectors(_axisZ, _axisX);
    mount.quaternion.setFromRotationMatrix(_mat4.makeBasis(_axisX, _axisY, _axisZ));
    mount.parent!.updateWorldMatrix(true, false);
    mount.parent!.matrixWorld.decompose(_v3, _parentQuat, _scale);
    mount.quaternion.premultiply(_parentQuat.invert());
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.vy -= 18 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.rotation.x += dt * 10;

      // Contra un risco se rompe en el piso de donde venía.
      const gy = this.nav.floor(p.x, p.z) > p.y + 0.6 ? this.nav.floor(p.x - p.vx * dt * 3, p.z - p.vz * dt * 3) : this.nav.floor(p.x, p.z);
      if (p.y <= gy + 0.15 || this.nav.floor(p.x, p.z) > p.y + 0.6) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        if (p.kind === 'molotov') {
          gameAudio.molotovBreak();
          this.spawnBurst(p.x, gy + 0.4, p.z, 0xff8a2b, 22, 5.2);
          this.lights.flash({ x: p.x, y: gy + 1.4, z: p.z }, 0xff8a2b, 70, 18);
          const fMesh = new THREE.Mesh(
            new THREE.CircleGeometry(3.4, 20),
            new THREE.MeshBasicMaterial({ color: 0xff6e1f, transparent: true, opacity: 0.48, depthWrite: false })
          );
          fMesh.rotation.x = -Math.PI / 2;
          fMesh.position.set(p.x, gy + 0.06, p.z);
          const blaze = buildPlume(2.7, 1.5, 70, 14);
          blaze.rotation.x = Math.PI / 2;
          const light = new THREE.PointLight(0xff7a2a, 34, 16, 1.5);
          light.position.z = 1.2;
          fMesh.add(blaze, light);
          this.lights.add(fMesh);
          this.scene.add(fMesh);
          this.fireZones.push({ x: p.x, z: p.z, radius: 3.4, life: 6.5, mesh: fMesh });
          if (!this.guest) this.alertByNoise(p.x, p.z, 18);
        } else if (p.kind === 'bottle') {
          gameAudio.from({ x: p.x, y: gy, z: p.z }, (a) => a.bottleBreak(), 3);
          this.spawnBurst(p.x, gy + 0.25, p.z, 0xc9f2d8, 16, 4.2);
          if (!this.guest) this.alertByNoise(p.x, p.z, 30);
          if (p.mine) this.showBanner('Botella rota · ¡Chasqueadores distraídos!');
        } else if (p.kind === 'smoke' || p.kind === 'spore') {
          const isSpore = p.kind === 'spore';
          if (isSpore) gameAudio.sporeBurst();
          else gameAudio.smokeHiss();
          const sg = new THREE.Group();
          const sMat = new THREE.MeshBasicMaterial({
            color: isSpore ? 0x89ba34 : 0xb4bec2,
            transparent: true,
            opacity: isSpore ? 0.44 : 0.42,
            depthWrite: false,
          });
          for (let j = 0; j < 7; j++) {
            const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6 + (j % 3) * 0.55, 1), sMat.clone());
            const a = (j / 7) * Math.PI * 2;
            puff.position.set(Math.cos(a) * (j === 0 ? 0 : 1.7), 1.0 + (j % 2) * 0.85, Math.sin(a) * (j === 0 ? 0 : 1.7));
            sg.add(puff);
          }
          sg.position.set(p.x, gy, p.z);
          this.scene.add(sg);
          this.smokeClouds.push({
            x: p.x,
            y: gy,
            z: p.z,
            radius: isSpore ? 4.8 : 4.5,
            life: isSpore ? 8.0 : 9.5,
            maxLife: isSpore ? 8.0 : 9.5,
            isSpore,
            group: sg,
          });
          if (p.mine) this.showBanner(isSpore ? '¡Nube de esporas desplegada! Enemigos debilitados' : 'Nube de humo desplegada · Sigilo reforzado');
        } else {
          gameAudio.from({ x: p.x, y: gy, z: p.z }, (a) => a.meleeHit(false), 3);
          this.spawnBurst(p.x, gy + 0.25, p.z, 0x9c4d3a, 7, 2.8);
          if (!this.guest) this.alertByNoise(p.x, p.z, 22);
          if (p.mine) this.showBanner('Ladrillo lanzado · Enemigos distraídos');
        }
      }
    }
  }

  private updateFireZones(dt: number) {
    for (let i = this.fireZones.length - 1; i >= 0; i--) {
      const f = this.fireZones[i];
      f.life -= dt;
      if (Math.random() < 0.22) {
        this.spawnBurst(
          f.x + (Math.random() - 0.5) * f.radius,
          f.mesh.position.y + 0.19,
          f.z + (Math.random() - 0.5) * f.radius,
          Math.random() < 0.5 ? 0xffa638 : 0xff4b1f,
          1,
          2.0
        );
      }
      if (!this.guest) for (const e of this.enemies) {
        if (e.state === 'dead') continue;
        if (Math.hypot(e.x - f.x, e.z - f.z) < f.radius) {
          e.burnTimer = 2.0;
          e.hp -= 22 * dt;
          if (e.hp <= 0) this.damageEnemy(e, 1, false);
        }
      }
      if (f.life <= 0) {
        this.scene.remove(f.mesh);
        f.mesh.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
        this.fireZones.splice(i, 1);
      }
    }
  }

  private updateTraps() {
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const t = this.traps[i];
      if (t.triggered) continue;
      for (const e of this.enemies) {
        if (e.state === 'dead') continue;
        if (Math.hypot(e.x - t.x, e.z - t.z) < 1.1) {
          t.triggered = true;
          this.scene.remove(t.mesh);
          this.traps.splice(i, 1);
          this.sprung.push({ x: t.x, y: t.y, z: t.z });
          this.worldHurt(e, 95, false, true, 'TRAMPA');
          if (e.hp > 0) {
            e.state = 'stagger';
            e.dazed = true;
            e.stateTimer = 1.4;
          }
          this.spawnBurst(t.x, this.nav.floor(t.x, t.z) + 0.35, t.z, 0xd4a448, 12, 4.2);
          gameAudio.from({ x: t.x, y: 0, z: t.z }, (a) => { a.rebarClang(); a.meleeHit(true); }, 3);
          break;
        }
      }
    }
  }

  private tripUp(e: EnemyEntity) {
    e.trip = TRIP;
    e.tripIn = 6 + Math.random() * 10;
  }

  private updateEnemies(dt: number, playerInToxic: boolean) {
    let activeTokens = this.enemies.filter((e) => e.hasToken && e.state !== 'dead').length;
    const isNight = this.timeOfDayPhase === 'noche';
    this.lookAround(playerInToxic);

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      if (Math.abs(e.shoveX) + Math.abs(e.shoveZ) > 0.05) {
        const slid = resolveCircleAABB(e.x + e.shoveX * dt, e.z + e.shoveZ * dt, e.y, 0.48, this.activeObstacles);
        e.x = slid.x;
        e.z = slid.z;
        const keep = Math.exp(-7 * dt);
        e.shoveX *= keep;
        e.shoveZ *= keep;
        if (e.state === 'dead') e.rig.root.position.set(e.x, e.rig.root.position.y, e.z);
      }

      if (e.state === 'dead') {
        e.koTimer -= dt;
        if (e.avatar) {
          // Ya quieto en el piso no hace falta volver a calcularlo.
          if (e.koTimer > 9.5) this.poseEnemy(e, dt);
          if (e.koTimer <= 12.9 && e.koTimer + dt > 12.9) {
            const [hx, hz] = e.avatar.chest();
            const wide = (e.type === 'bruto' || e.type === 'jefe' ? 1.9 : 1.25) * (0.85 + Math.random() * 0.3);
            // En una escalera o al borde el charco quedaría en el aire.
            const flat = [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].every(([a, b]) => Math.abs(floorUnder(hx + a * wide, hz + b * wide, e.y + 0.5, this.activeObstacles) - e.y) < 0.1);
            if (flat) this.blood.pool(hx, e.y, hz, wide, BLOOD[e.type === 'saqueador' ? 'vivo' : 'infectado']);
          }
          if (e.koTimer < 0.8) e.rig.root.position.y -= dt * 0.6;
        } else {
          e.rig.body.rotation.x = THREE.MathUtils.damp(e.rig.body.rotation.x, -Math.PI / 2, 9, dt);
          e.rig.root.position.y = Math.max(-0.2, e.rig.root.position.y - dt * 0.45);
        }
        if (e.koTimer <= 0) {
          this.removeEnemy(e);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      // Mientras lo rematan no hace nada más.
      const held = this.mateHere && this.mate!.now!.fin?.id === e.id ? this.mate!.now!.fin : null;
      if (held && !held.back) e.yaw = held.yaw;
      if (e === this.execTarget || (held && !this.guest)) {
        e.rig.root.position.set(e.x, e.y, e.z);
        e.rig.root.rotation.y = e.yaw;
        this.poseEnemy(e, dt);
        continue;
      }

      // Listen mode x-ray beacon visible through walls!
      e.rig.listenBeacon.visible = this.listenMode && Math.hypot(e.x - this.px, e.z - this.pz) < 32;
      if (e.rig.listenBeacon.visible) {
        e.rig.listenBeacon.scale.setScalar(1 + Math.sin(this.simTime * 5 + e.id) * 0.14);
      }

      if (e.attackCooldown > 0) e.attackCooldown -= dt;
      if (e.trip > 0) e.trip -= dt;
      if (e.burnTimer > 0 && !this.guest) {
        e.burnTimer -= dt;
        e.hp -= 8 * dt;
        if (e.hp <= 0) {
          this.damageEnemy(e, 1, false);
          continue;
        }
      }

      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        for (const m of e.rig.hitMeshes) {
          const mat = m.material as THREE.MeshStandardMaterial;
          mat.emissive.setHex(0xc2452a);
          mat.emissiveIntensity = 0.13;
        }
      } else {
        for (const m of e.rig.hitMeshes) {
          const mat = m.material as THREE.MeshStandardMaterial;
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      }

      if (this.guest) {
        this.puppet(e, dt);
        continue;
      }

      if (e.out !== undefined) {
        this.climbOut(e, dt);
        continue;
      }

      const prey = this.pickPrey(e, dt);
      const m = e.mind;
      e.low = false;
      const dxP = prey.x - e.x;
      const dzP = prey.z - e.z;
      const distP = Math.hypot(dxP, dzP) || 0.01;
      const dotP = (dxP * Math.sin(e.yaw) + dzP * Math.cos(e.yaw)) / distP;

      if (e.state === 'patrol' || e.state === 'investigate') {
        const near = this.senses(e, distP, dt);
        const seen = computeDetectionRate({
          dist: distP,
          isCrouching: prey.crouching,
          inCover: prey.inCover,
          inToxicFog: prey.inToxic,
          inSmoke: prey.inSmoke,
          hasStealthSteps: prey.quiet,
          enemyType: e.type,
          ageGroup: prey.age,
          dotForward: dotP,
          isNight,
          dark: this.blackout() && !prey.lit,
        });
        // Detrás de un muro no se ve, y el chasqueador solo oye.
        const rate = e.type === 'chasqueador' ? soundRate(this.loudness(prey), distP) : near ? seen : Math.min(seen, -0.4);
        // Mientras busca sigue atento.
        e.alert = THREE.MathUtils.clamp(e.alert + rate * (rate > 0 && prey.gorra ? 0.9 : 1) * dt, e.state === 'investigate' ? Math.min(e.alert, 0.4) : 0, 1);
        if (prey.foe || e.alert >= 1) {
          e.state = 'chase';
          m.lost = 0;
          gameAudio.from(e, (a) => a.enemyAlert(e.type), 2);
          if (!prey.foe) {
            this.moodBark(e, true);
            this.callOut(e);
          }
        }
      }

      const distGate = Math.hypot(e.x - SHELTER_GATE.x, e.z - SHELTER_GATE.z);
      if (e.state !== 'windup' && e.state !== 'attack') e.leap = null;
      const floodSlow = this.district.id === 'centro' && distGate < 9 ? 1 - 0.1 * this.shelter.floodlightLevel : 1.0;

      if (e.state === 'stagger') {
        e.stateTimer -= dt;
        e.rig.telegraphMesh.visible = false;
        if (e.rig.laserLine) e.rig.laserLine.visible = false;
        if (e.stateTimer <= 0) e.state = 'chase';
      } else if (e.state === 'patrol') {
        this.stroll(e, distP, dt);
        e.low = m.eats && m.wait > 0;
      } else if (e.state === 'investigate') {
        this.searchAround(e, dt);
      } else if (e.state === 'windup') {
        e.stateTimer -= dt;
        this.telegraph(e, distP);
        if (e.stateTimer <= 0 && e.leap) {
          e.rig.telegraphMesh.visible = false;
          e.state = 'attack';
          e.stateTimer = e.leap.secs;
          e.leap.from = { x: e.x, y: e.y, z: e.z };
        } else if (e.stateTimer <= 0) {
          e.rig.telegraphMesh.visible = false;
          if (e.rig.laserLine) e.rig.laserLine.visible = false;
          e.state = 'attack';
          e.stateTimer = 0.2;

          const gate = this.besieges(e);
          if (gate) {
            this.hitGate(e, gate);
            e.chargeVx = e.chargeVz = 0;
          } else if (e.type === 'saqueador' && !e.disarmed) {
            gameAudio.from(e, (a) => a.gunshot('raider'), 6);
            // El disparo llama a los infectados: se puede usar en su contra.
            if (!e.fromWave) this.alertByNoise(e.x, e.z, 18, e);
            if (distP < 22 && this.raiderSeesPlayer(e)) this.assault(e, 'tiro');
          } else if (e.type === 'bruto') {
            e.chargeVx = Math.sin(e.yaw) * 11.5;
            e.chargeVz = Math.cos(e.yaw) * 11.5;
            e.stateTimer = 0.48;
          } else {
            if (distP < (e.type === 'jefe' ? 3.1 : 2.25) && this.canStrike(e)) this.assault(e, 'golpe');
          }
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.leap) {
          Object.assign(e, leapAt(e.leap, 1 - Math.max(0, e.stateTimer) / e.leap.secs));
          if (e.stateTimer <= 0) {
            for (const p of this.inPath(e)) if (Math.hypot(p.x - e.x, p.z - e.z) < 1.7 && this.canStrike(e, p)) this.assault(e, 'embiste', p);
            gameAudio.from(e, (a) => a.bodyFall(false));
          }
        }
        if (e.type === 'bruto') {
          const res = resolveCircleAABB(e.x + e.chargeVx * dt, e.z + e.chargeVz * dt, e.y, 0.58, this.activeObstacles);
          e.x = res.x;
          e.z = res.z;
          const wall = this.barricadeAhead(e, 1.9);
          if (wall) this.smash(wall.x, wall.z);
          for (const p of this.inPath(e)) {
            if (e.stateTimer <= 0 || Math.hypot(p.x - e.x, p.z - e.z) >= 1.55 || (p === this.me && this.dodgeTimer > 0) || !this.canStrike(e, p)) continue;
            this.assault(e, 'embiste', p);
            e.stateTimer = 0;
          }
        }
        if (e.stateTimer <= 0) {
          e.state = 'recover';
          e.stateTimer = 0.45;
          e.attackCooldown = e.type === 'saqueador' ? 1.65 : e.type === 'bruto' ? 1.9 : e.leap ? 1.7 : 1.05;
          e.hasToken = false;
        }
      } else if (e.state === 'recover') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) e.state = 'chase';
      } else if (e.state === 'chase' && m.flee) {
        this.runAway(e, dt);
      } else if (e.state === 'chase' && !this.losesPrey(e, distP, dt)) {
        const targetShelter = this.besieges(e);
        let tx = targetShelter ? targetShelter.x + targetShelter.nx * 0.95 : prey.x;
        // Los separadores de afuera dejan un solo paso: se golpea desde ahí.
        let tz = targetShelter ? targetShelter.z + targetShelter.nz * 0.95 : prey.z;
        const gunner = e.type === 'saqueador' && !e.disarmed && !targetShelter;
        if (gunner) this.planRaider(e, dt);
        else m.cover = null;
        if (gunner && m.cover) {
          tx = m.cover.x;
          tz = m.cover.z;
        } else if (gunner && m.role === 'rodea' && distP < 17 && distP > 6.5) {
          const flank = computeFlankTarget(e.x, e.z, prey.x, prey.z, e.id % 2 === 0 ? 1 : -1, 9.2);
          tx = flank.x;
          tz = flank.z;
        }
        // Mientras lo miran, el trepador da vueltas agachado; salta cuando le dan la espalda o se cansa de esperar.
        const watched = (-dxP * Math.sin(prey.face) - dzP * Math.cos(prey.face)) / distP > 0.45;
        const lurks = e.type === 'trepador' && !e.fromWave && !targetShelter && !prey.foe && distP > 4 && distP < 13 && watched && m.stalk > 0;
        if (e.type === 'trepador') m.stalk = lurks ? m.stalk - dt : Math.min(5, m.stalk + dt * 0.3);
        if (lurks) {
          const ring = computeFlankTarget(e.x, e.z, prey.x, prey.z, e.id % 2 === 0 ? 1 : -1, 9);
          tx = ring.x;
          tz = ring.z;
          e.low = true;
        }
        if (!targetShelter && !m.cover && !this.nav.clear(e.x, e.z, tx, tz)) {
          tx = prey.x;
          tz = prey.z;
        }
        const d = Math.hypot(tx - e.x, tz - e.z);
        let faceYaw = targetShelter ? Math.atan2(targetShelter.nx ? targetShelter.x - e.x : tx - e.x, targetShelter.z - e.z) : Math.atan2(dxP, dzP);

        const attackRange = targetShelter ? (e.type === 'jefe' ? 2.7 : 1.85) : gunner ? (m.role === 'presiona' ? 7.5 : 13.5) : e.type === 'bruto' ? 6.8 : e.type === 'jefe' ? 2.7 : 1.85;
        const raiderBlind = !targetShelter && e.type === 'saqueador' && !e.disarmed && (prey.inSmoke || !this.raiderSeesPlayer(e));
        // De cerca hay que poder tocarte, y el bruto necesita pista libre para embestir.
        const outOfReach = !targetShelter && (e.type !== 'saqueador' || e.disarmed) &&
          (Boolean(e.climb) || !this.canStrike(e) || (e.type === 'bruto' && distP > 2.2 && !this.nav.clear(e.x, e.z, prey.x, prey.z) && !this.barricadeAhead(e, 5, Math.atan2(dxP, dzP))));
        // A cubierto: se asoma a disparar y se agacha mientras recarga.
        const posted = m.cover !== null && d < 0.7;
        const shoots = gunner && distP < 15 && !raiderBlind && e.attackCooldown <= 0 && (e.hasToken || acquireAttackToken(activeTokens, 3));
        e.low ||= posted && !raiderBlind && e.attackCooldown > 0.4;
        const relocates = gunner && !shoots && d > 0.7 && (m.cover !== null || (m.role === 'rodea' && distP < 17 && distP > 6.5));
        const rise = Math.abs(prey.y - e.y);
        if (e.type === 'trepador' && !lurks && !targetShelter && e.attackCooldown <= 0 && e.trip <= 0 && !e.climb && distP < 24 && (rise > 1.2 || (distP > 3 && distP < 8))) {
          e.leap = planLeap(e, prey, this.activeObstacles);
          e.attackCooldown = 0.5;
          if (e.leap) {
            faceYaw = Math.atan2(e.leap.to.x - e.x, e.leap.to.z - e.z);
            e.state = 'windup';
            e.stateTimer = LEAP_WARNING;
            gameAudio.from(e, (a) => a.enemyAlert('trepador'), 2);
          }
        }
        if (e.leap) {
          // Ya se agachó: no da un paso más.
        } else if (relocates || lurks || (!shoots && !posted && (e.type === 'saqueador' && !targetShelter ? distP : d) > attackRange) || raiderBlind || (outOfReach && d > 0.9)) {
          if (e.trip <= 0 && e.type !== 'saqueador' && (e.tripIn -= dt) < 0 && !e.climb && distP > 3.2) this.tripUp(e);
          const spd = e.speed * e.shamble.pace * floodSlow * stairPace(e.track.slope) * (e.trip > 0 ? 0.35 : 1) * (lurks ? 0.55 : 1);
          const res = this.walkStep(e, { x: tx, y: targetShelter ? 0 : m.cover ? e.y : prey.y, z: tz }, targetShelter?.id ?? (m.cover ? `punto${NavGrid.cell(tx, tz)}` : prey.foe ? `rival${prey.foe.id}` : prey.mate ? 'socio' : prey === this.civil ? 'vecino' : 'jugador'), spd * dt, e.type === 'jefe' ? 0.68 : 0.45);
          // El vigía no se baja de su techo por perseguir a nadie.
          if (e.type !== 'saqueador' || e.y - floorUnder(res.x, res.z, e.y + 0.4, this.activeObstacles) < 1.2) {
            e.x = res.x;
            e.z = res.z;
          }
          if (!res.direct) faceYaw = res.yaw;
          e.walkPhase += dt * (e.type === 'chasqueador' ? 11 : 8);
        } else if (e.attackCooldown <= 0 && !outOfReach && (e.hasToken || acquireAttackToken(activeTokens, 3))) {
          if (!e.hasToken) {
            e.hasToken = true;
            activeTokens++;
          }
          e.state = 'windup';
          // Embiste derecho hacia su presa, aunque viniera rodeando la barricada.
          if (e.type === 'bruto' && !targetShelter) e.yaw = Math.atan2(dxP, dzP);
          e.stateTimer = e.type === 'jefe' ? 0.72 : e.type === 'bruto' ? 0.65 : e.type === 'saqueador' && !e.disarmed ? 0.78 : 0.44;
        }
        // Gira en vez de saltar de un ángulo a otro.
        const turn = Math.atan2(Math.sin(faceYaw - e.yaw), Math.cos(faceYaw - e.yaw));
        e.yaw += turn * Math.min(1, dt * 12);
      }

      if (!(e.leap && e.state === 'attack')) this.settleEnemy(e, dt);
      e.rig.root.position.set(e.x, e.y, e.z);
      e.rig.root.rotation.y = e.yaw;
      if (e.avatar) {
        this.poseEnemy(e, dt);
        continue;
      }
      const swing = Math.sin(e.walkPhase) * 0.52;
      e.rig.leftLeg.rotation.x = swing;
      e.rig.rightLeg.rotation.x = -swing;
      e.rig.leftArm.rotation.x = e.state === 'windup' ? -1.9 : -0.7 + swing * 0.4;
      e.rig.rightArm.rotation.x = e.state === 'windup' ? -1.9 : -0.7 - swing * 0.4;
    }
  }

  private applyPlayerDamage(dmg: number, causeBleed = false) {
    // Con las manos en un remate nadie lo interrumpe.
    if (this.activeZipline?.cabin || this.execTimer > 0 || this.hp <= 0 || this.simTime < this.safeUntil) return;
    const scaled = Math.max(1, Math.round(dmg * DIFFICULTY_META[this.difficulty].damageTakenMult * (this.perk('chaqueta') ? 0.9 : 1) * (helped(this.collected, 'blanca') ? 0.9 : 1)));
    this.hp = Math.max(0, this.hp - scaled);
    if (causeBleed && this.bleeding <= 0) {
      this.bleeding = this.perk('manga_larga') ? 5.25 : 7.5;
      this.showBanner('¡Herida abierta! Usa Vendaje [H] para detener el sangrado');
    }
    this.damageFlash = 0.75;
    this.avatar?.flinch(-Math.sin(this.pYaw), -Math.cos(this.pYaw), 0.4);
    this.jolt(0.55);
    this.hitstopTimer = 0.04;
    gameAudio.playerHurt(this.profile.body);
    this.spawnBurst(this.px, this.py + 1.2, this.pz, 0xc4362d, 10, 3.2);
  }

  private updateEffects(dt: number) {
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) this.muzzleFlashMesh.visible = false;
    }
    if (this.tracerTimer > 0) {
      this.tracerTimer -= dt;
      if (this.tracerTimer <= 0) this.tracerLine.visible = false;
    }
  }

  private updateParticles(dt: number) {
    let anyChange = false;
    for (let i = 0; i < this.particleCount; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyChange = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vy -= 12 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const s = p.scale * (p.life / p.maxLife);
      _v3.set(p.x, p.y, p.z);
      // Gotas: se alargan hacia donde van.
      const speed = Math.hypot(p.vx, p.vy, p.vz);
      _scale.set(s * 0.7, s * (0.7 + speed * 0.22), s * 0.7);
      _mat4.compose(_v3, _drop.setFromUnitVectors(_UP, _axisZ.set(p.vx, p.vy, p.vz).divideScalar(speed || 1)), _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
    }
    if (anyChange) this.particleMesh.instanceMatrix.needsUpdate = true;
  }

  private updateCamera(dt: number) {
    if (this.screen === 'title') {
      const t = this.simTime * 0.14;
      _camGoal.set(Math.sin(t) * 10 + 3.5, 6.8 + Math.sin(t * 1.4) * 0.9, 25.0 + Math.cos(t) * 2.5);
      _lookGoal.set(0, 2.8, -4.0);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 54, 4, dt);
    } else if (this.screen === 'creator' || this.screen === 'wardrobe') {
      // En el refugio la cámara mira hacia el armario.
      const front = this.screen === 'wardrobe' ? Math.PI / 2 : 0;
      const [fx, fz] = [Math.sin(front), Math.cos(front)];
      this.pYaw = front + Math.sin(this.simTime * 0.55) * 0.48 + 0.18;
      this.playerRig.root.rotation.y = this.pYaw;
      this.playerRig.root.position.set(this.px, this.py, this.pz);
      const eyes = (this.profile.heightCm / 100) * 0.915;
      // El panel ocupa la derecha: el personaje queda a la izquierda.
      const shift = this.creatorCloseUp ? 0.2 : 0.62;
      const back = this.creatorCloseUp ? 1.12 : 3.25;
      _lookGoal.set(this.px + fz * shift, this.py + (this.creatorCloseUp ? eyes - 0.03 : 0.95), this.pz - fx * shift);
      _camGoal.set(_lookGoal.x + fx * back, this.py + (this.creatorCloseUp ? eyes : 1.15), _lookGoal.z + fz * back);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 43, 6, dt);
    } else if (this.ending) {
      // A lo largo de la calle, con el portón a la derecha; mira bajo porque el relato tapa la mitad de abajo.
      const t = Math.sin(this.simTime * 0.12);
      _camGoal.set(7.4 + t * 0.9, 2.7, 8.9);
      _lookGoal.set(-2, -0.7, 7.6 + t * 0.4);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 50, 4, dt);
    } else {
      this.updatePlayCamera(dt);
      return;
    }

    this.playerRig.root.visible = true;
    // En el creador solo se ve a quien se está creando.
    this.allyRig.root.visible = this.screen === 'title';
    this.camera.updateProjectionMatrix();
    const alpha = 1 - Math.exp(-9.5 * dt);
    this.camPosCur.lerp(_camGoal, alpha);
    this.camLookCur.lerp(_lookGoal, alpha);
    this.camera.position.copy(this.camPosCur);
    this.camera.lookAt(this.camLookCur);
  }

  /** Cámara al hombro: la dirección es exacta y solo se suavizan distancia, altura y zoom. */
  private updatePlayCamera(dt: number) {
    const damp = THREE.MathUtils.damp;
    const isGrab = Boolean(this.grabEnemy);
    const isZip = Boolean(this.activeZipline && !this.activeZipline.cabin);
    const isExec = this.execTimer > 0;
    const dist = isGrab ? 2 : isExec ? 2.3 : isZip ? 4.5 : this.isAiming ? 1.45 : this.listenMode ? 2.2 : this.isSprinting ? 2.9 : 2.6;
    const side = (isGrab ? 0.35 : this.isAiming ? 0.6 : 0.5) * this.shoulderSide;
    const height = this.slideTimer > 0 ? 0.95 : this.isCrouching ? 1.3 : 1.62;
    const fov = isGrab ? 42 : isExec ? 44 : isZip ? 68 : this.isAiming ? 42 : this.listenMode ? 52 : this.isSprinting ? 64 : BASE_FOV;

    this.camHeight = damp(this.camHeight, height, 10, dt);
    this.camBaseY = damp(this.camBaseY, this.py, 16, dt);
    this.camera.fov = damp(this.camera.fov, fov, 11, dt);
    this.camera.updateProjectionMatrix();

    const pitch = clampPitch(this.camPitch - this.recoil);
    const dir = viewDir(this.camYaw, pitch);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);
    const head = { x: this.px, y: this.camBaseY + this.camHeight, z: this.pz };

    // Al chocar con algo se acerca de golpe y se aleja con suavidad.
    const sideSign = Math.sign(side);
    const sideFree = Math.max(0, rayWorld(head, { x: rightX * sideSign, y: 0, z: rightZ * sideSign }, Math.abs(side), this.activeObstacles, 0.2) - 0.02);
    this.camSide = damp(this.camSide, side, 10, dt);
    this.camSide = THREE.MathUtils.clamp(this.camSide, sideSign > 0 ? -0.6 : -sideFree, sideSign > 0 ? sideFree : 0.6);
    const pivot = { x: head.x + rightX * this.camSide, y: head.y, z: head.z + rightZ * this.camSide };
    const free = rayWorld(pivot, { x: -dir.x, y: -dir.y, z: -dir.z }, dist, this.activeObstacles, 0.2);
    this.camDist = Math.min(free, damp(this.camDist, dist, 9, dt));

    const shake = this.trauma * this.trauma * 0.05;
    this.camera.position.set(pivot.x - dir.x * this.camDist, pivot.y - dir.y * this.camDist, pivot.z - dir.z * this.camDist);
    this.kickYaw = damp(this.kickYaw, 0, 11, dt);
    this.kickRoll = damp(this.kickRoll, 0, 9, dt);
    this.camera.rotation.set(-pitch + (Math.random() - 0.5) * shake, this.camYaw + this.kickYaw + (Math.random() - 0.5) * shake, this.kickRoll);
    this.camera.updateMatrixWorld();

    // Nadie tapa la vista cuando la cámara queda encima.
    this.playerRig.root.visible = this.camDist > 0.6;
    this.allyRig.root.visible = !this.allyAway && Math.hypot(this.allyX - this.camera.position.x, this.allyZ - this.camera.position.z) > 0.9;
  }

  private emitHud() {
    let maxAlert = 0;
    const enemyBars: EnemyBarIndicator[] = [];
    const ranged = isRangedWeapon(this.weapon) ? this.weapon : null;
    const spread = ranged ? computeSpread(ranged, this.isAiming, this.isMoving, this.bloom) : 0;
    const pxPerTan = this.container.clientHeight / 2 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));

    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      maxAlert = Math.max(maxAlert, this.alertOf(e));
      // Show compact posture/HP bars for engaged/damaged/staggered enemies in front of camera
      if (e.hp < e.maxHp || e.posture < e.maxPosture || e.state === 'stagger' || e.disarmed) {
        _proj.set(e.x, e.y + (e.type === 'bruto' ? 2.55 : 2.15), e.z).project(this.camera);
        if (_proj.z >= -1 && _proj.z <= 1 && Math.abs(_proj.x) <= 0.96 && Math.abs(_proj.y) <= 0.96) {
          enemyBars.push({
            id: e.id,
            x: (_proj.x * 0.5 + 0.5) * 100,
            y: (-_proj.y * 0.5 + 0.5) * 100,
            hpPct: Math.max(0, Math.min(100, (e.hp / e.maxHp) * 100)),
            posturePct: Math.max(0, Math.min(100, (e.posture / e.maxPosture) * 100)),
            staggered: e.state === 'stagger',
            disarmed: e.disarmed,
            type: e.type,
          });
        }
      }
    }

    const floatingCallouts: FloatingCallout[] = [];
    for (const c of this.callouts) {
      _proj.set(c.x, c.y, c.z).project(this.camera);
      if (_proj.z >= -1 && _proj.z <= 1) {
        floatingCallouts.push({
          id: c.id,
          x: (_proj.x * 0.5 + 0.5) * 100,
          y: (-_proj.y * 0.5 + 0.5) * 100,
          text: c.text,
          tone: c.tone,
        });
      }
    }

    const stealthLevel = maxAlert >= 0.99 ? 2 : maxAlert >= 0.35 ? 1 : 0;
    const inToxicZone = this.district.toxic.some((tz) => Math.hypot(this.px - tz.x, this.pz - tz.z) < tz.radius);

    const parkourAction: ParkourAction =
      this.rollTimer > 0
        ? 'roll'
        : this.wallRunTimer > 0
          ? 'wallrun'
          : this.slideTimer > 0
            ? 'slide'
            : this.vaultTimer > 0
              ? this.vaultMove!.to.y > this.vaultMove!.from.y + 1.0
                ? 'climb'
                : 'vault'
              : 'none';
    const onMonserrate = this.district.id === 'monserrate' && this.py >= 11.5;

    const bossEntity = this.enemies.find((e) => e.state !== 'dead' && e.type === 'jefe');
    const activeMeleeDurability = isMeleeWeapon(this.weapon)
      ? this.inventory.weaponDurability[this.weapon]
      : this.inventory.weaponDurability.machete;

    this.onHudUpdate({
      screen: this.screen,
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      hpGhost: Math.round(this.hpGhost),
      stamina: Math.round(this.stamina),
      maxStamina: this.staminaCap(),
      posture: Math.round(this.posture),
      maxPosture: this.maxPosture,
      isGuarding: this.isGuarding,
      isCrouching: this.isCrouching,
      isSliding: this.slideTimer > 0,
      inCover: this.inCover,
      listenMode: this.listenMode,
      flashlightOn: this.flashlightOn,
      isExecuting: this.execTimer > 0,
      buildMode: this.buildMode,
      buildPiece: this.buildPiece,
      buildValid: this.buildValid,
      inTunnel: this.inTunnel,
      inElectricHazard: this.inElectricHazard,
      onMonserrate,
      parkourAction,
      stealthLevel,
      isAiming: this.isAiming,
      isSprinting: this.isSprinting,
      isVaulting: this.vaultTimer > 0,
      inToxicZone,
      inSmokeCloud: this.inSmokeCloud,
      rainIntensity: this.rainIntensity,
      lightningFlash: this.lightningFlash,
      timeOfDayLabel: this.timeOfDayLabel,
      timeOfDayPhase: this.timeOfDayPhase,
      weapon: this.weapon,
      loadout: this.loadout,
      atArmory: this.atArmory(),
      workbench: this.workbench(),
      benchesMinimap: this.district.benches,
      meleeComboStep: this.meleeComboStep,
      meleeLevel: this.inventory.meleeLevel,
      activeMeleeDurability,
      parryActive: this.parryTimer > 0,
      skillPoints: this.skillPoints,
      unlockedSkills: [...this.unlockedSkills],
      radioMission: { ...this.radioMission },
      radioMissionsDone: this.radioMissionsDone,
      ally: {
        name: 'Mateo',
        hp: Math.round(this.allyHp),
        maxHp: this.allyMaxHp,
        mode: this.allyMode,
        doing: this.allyMode === 'follow' ? 'Contigo' : this.allyFixing ? 'Repara el portón' : this.district.id === 'centro' || this.allyAway ? 'En el refugio' : 'De regreso',
        callout: this.allyCallout,
      },
      bossBar: bossEntity
        ? {
            name: this.activeBossName,
            hpPct: Math.max(0, Math.min(100, (bossEntity.hp / bossEntity.maxHp) * 100)),
            posturePct: Math.max(0, Math.min(100, (bossEntity.posture / bossEntity.maxPosture) * 100)),
          }
        : null,
      difficulty: this.difficulty,
      hasSavedGame: this.hasSavedGame,
      bleeding: Math.max(0, Number(this.bleeding.toFixed(1))),
      grabState: this.grabEnemy
        ? {
            enemyName: 'Chasqueador',
            progress: this.grabProgress,
            timeLeft: Math.max(0, Number(this.grabTimer.toFixed(1))),
          }
        : null,
      isReloading: this.reloadTimer > 0,
      reticleGap: Math.round(THREE.MathUtils.clamp(Math.tan(spread) * pxPerTan, 4, 120)),
      aimBlocked: Boolean(ranged && this.isAiming && this.traceShot(this.getAimDir(), WEAPON_META[ranged].range).blocked),
      needsMouseLock: !this.padOn && this.screen === 'playing' && !this.mouseLocked && this.canLockMouse,
      mouseSensitivity: this.mouseSensitivity,
      pad: !this.padOn ? null : /054c|sony|dualsense|dualshock|playstation/i.test(firstPad()?.id ?? '') ? 'sony' : 'xbox',
      vibration: this.padOn || ('vibrate' in navigator && window.matchMedia('(pointer: coarse)').matches) ? this.vibration : null,
      quality: this.quality,
      ready: this.ready,
      qualityChoice: this.qualityChoice,
      onZipline: Boolean(this.activeZipline && !this.activeZipline.cabin),
      inFloodedPark:
        this.within(this.district.water),
      foundNotes: [...this.foundNotes],
      foundGarments: this.foundGarments(),
      dynamicEvent: this.street ? this.streetHud(this.street) : this.dynamicEvent ? { ...this.dynamicEvent } : null,
      inventory: {
        ...this.inventory,
        weaponDurability: { ...this.inventory.weaponDurability },
        weaponMods: { ...this.inventory.weaponMods },
      },
      shelter: { ...this.shelter },
      wave: this.wave,
      maxWaves: this.mode === 'resistencia' ? this.maxWaves : 0,
      mode: this.mode,
      ending: this.ending,
      side: this.sideHud(),
      storyMinimap: this.phase === 'horde' ? [] : this.storyLeft() ?? [],
      phase: this.phase,
      phaseTimer: Math.max(0, Math.ceil(this.phaseTimer)),
      enemiesRemaining: this.enemies.filter((e) => e.state !== 'dead').length,
      kills: this.kills,
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      bestWave: this.bestWave,
      victory: this.victory,
      zoneName: this.district.zoneAt(this.px, this.pz, this.py),
      hasShelter: this.district.id === 'centro',
      goal: this.goalHud(),
      talk: this.talk && { name: this.talk.name, text: this.talk.text },
      done: [...this.collected].filter(isProgress),
      passagesMinimap: this.district.passages,
      objective: this.district.id !== 'centro' ? null : this.phase === 'horde' ? (this.goal && goalText(this.goal, this.shelter)) : this.story && calm(this.story) ? 'Reparen y descansen: la horda no llega sola' : `Sigue: ${GOALS[goalOf(this.wave)].name.toLowerCase()}`,
      guide: this.guide ? { n: this.guide.at + 1, of: GUIDE.length, title: GUIDE[this.guide.at].title, how: GUIDE[this.guide.at].how } : null,
      canGuide: !this.guide && !this.room && this.district.id === 'centro' && this.phase === 'explore',
      contextPrompt: this.screen === 'playing' ? this.getContextPrompt() : null,
      statusBanner: this.statusBanner,
      damageFlash: this.damageFlash,
      hitMarker: this.hitMarker,
      hitMarkerCrit: this.hitMarkerCrit,
      playerX: this.px,
      playerZ: this.pz,
      playerYaw: this.pYaw,
      enemiesMinimap: this.enemies.filter((e) => e.state !== 'dead').map((e) => ({ x: e.x, z: e.z, type: e.type, alert: this.alertOf(e) })),
      lootMinimap: this.lootNodes
        // La ropa y los alijos raros solo salen en el mapa de cerca o con una pista: encontrarlos es cosa de explorar.
        .filter((l) => !l.collected && ((!l.garment && !l.rare) || cacheKnown(l.id, this.collected, this.foundNotes) || Math.hypot(l.x - this.px, l.z - this.pz) < 12))
        .map((l) => ({ x: l.x, z: l.z, rare: l.rare })),
      floatingCallouts,
      enemyBars,
      ...this.coopHud(),
      muted: gameAudio.isMuted(),
      cameraHint: this.inCover ? 'Cobertura' : this.listenMode ? 'Escucha' : this.isAiming ? 'Apuntando' : this.isCrouching ? 'Sigilo' : 'Exploración',
    });
  }

  // === Dos jugadores ===

  /** Su personaje está en esta misma partida y en este barrio. */
  private get mateIn() {
    const s = this.mate?.now;
    return Boolean(s && this.room?.linked && s.live && s.run === this.run && s.area === this.district.id);
  }

  /** Está aquí y responde: si cambió de aplicación deja de contar. */
  private get mateHere() {
    return this.mateIn && this.mate!.silence < 2.5;
  }

  /** La partida corre: jugando, o con un menú abierto si hay alguien más. */
  private get live() {
    return this.screen === 'playing' || (this.mate !== null && IN_GAME.includes(this.screen));
  }

  private send(ev: CoopEvent) {
    if (this.mate) this.room?.event(ev);
  }

  /** Crea una sala, o entra a la de otro con su código. */
  public openRoom(host: boolean, code = '') {
    this.closeRoom();
    this.guest = !host;
    const on = (todo: (data: unknown) => void) => (data?: unknown) => {
      if (this.room !== room || this.disposed) return;
      try {
        todo(data);
      } catch (err) {
        console.warn('Mensaje del compañero sin efecto', err);
      }
    };
    const room: Room = new Room(host, cleanCode(code), {
      onChange: on(() => this.emitHud()),
      onJoin: on(() => { this.greetAt = performance.now(); }),
      onLeave: on(() => this.parted()),
      onSnap: on((d) => this.takeSnap(d as Parameters<CerrosGameEngine['takeSnap']>[0])),
      onEvent: on((d) => this.takeEvent(d as CoopEvent)),
    });
    this.room = room;
    this.emitHud();
  }

  public closeRoom() {
    const room = this.room;
    if (!room) return;
    this.room = null;
    room.leave();
    this.parted();
  }

  /** El otro ya no está: quien creó la sala sigue solo y el invitado vuelve al menú. */
  private parted() {
    const name = this.mate?.name;
    this.mate?.dispose();
    this.mate = null;
    this.greetAt = 0;
    this.together = false;
    this.points = [];
    if (this.mateRide) this.seatCabins();
    this.mateRide = null;
    if (!this.guest) {
      if (name) this.showBanner(`${name} se fue${this.room ? ' · La sala sigue abierta' : ''}`);
    } else {
      this.guest = this.room !== null && this.room.state.status !== 'closed';
      this.run = this.down = 0;
      this.traveling = false;
      this.curtain.style.opacity = '0';
      this.unlockedSkills = [];
      this.skillPoints = 1;
      this.loadSkills();
      if (IN_GAME.includes(this.screen) || this.screen === 'gameover') this.setScreen('title');
    }
    this.emitHud();
  }

  private loadSkills() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_SKILLS_KEY) ?? '{}');
      if (Array.isArray(saved.unlockedSkills)) this.unlockedSkills = saved.unlockedSkills;
      if (typeof saved.skillPoints === 'number') this.skillPoints = saved.skillPoints;
    } catch {
      // ignore storage errors
    }
  }

  /** Cada cuadro: manda lo propio y dibuja al otro. */
  private syncMate(rawDt: number, dt: number) {
    const room = this.room;
    if (!room?.linked) return;
    const now = performance.now();
    // El invitado se presenta cuando ya cargó: recién ahí puede recibir la partida.
    if (this.greetAt && now >= this.greetAt && (!this.guest || this.ready >= 1)) {
      this.greetAt = 0;
      room.event({ t: 'me', profile: this.profile } satisfies CoopEvent);
    }
    const mate = this.mate;
    if (!mate) return;

    if (this.startDue && this.live && !this.traveling && !this.activeZipline && this.grounded && this.hp > 0) {
      this.startDue = false;
      this.send({ t: 'start', w: this.startInfo() });
    }
    // Si por lo que sea quedó en otro barrio o en otra partida, pide que se la manden de nuevo.
    const s = mate.now;
    const astray = this.guest && this.run > 0 && s?.live && mate.silence < 1 && !this.traveling && (s.run !== this.run || s.area !== this.district.id);
    this.astray = astray ? this.astray + rawDt : 0;
    if (this.astray > 5) {
      this.astray = -10;
      this.send({ t: 'again' });
    }

    this.snapTimer -= rawDt;
    if (this.snapTimer <= 0) {
      this.snapTimer = 0.05;
      const n = this.snapCount++;
      const lead = !this.guest && this.live && !this.traveling;
      room.snap({ at: now, me: this.snapMe(), ...(lead && n % 2 === 0 && { foes: this.enemies.map((e) => this.foeRow(e)) }), ...(lead && n % 10 === 0 && { w: this.shared() }) });
    }

    const shown = this.mateIn && (IN_GAME.includes(this.screen) || this.screen === 'gameover');
    try {
      mate.update(dt, shown, this.footing);
    } catch (err) {
      console.warn('No se pudo dibujar al compañero', err);
    }
    this.watchRide();

    for (const p of this.points) {
      p.left -= rawDt;
      const e = p.foe === null ? null : this.enemies.find((o) => o.id === p.foe && o.state !== 'dead');
      if (e) { p.x = e.x; p.y = e.y + 1.2; p.z = e.z; }
      else if (p.foe !== null) p.left = 0;
    }
    this.points = this.points.filter((p) => p.left > 0);
  }

  private snapMe(): MateSnap {
    const act = this.act && this.act.kind !== 'reparar' ? { kind: this.act.kind, t: this.act.t, at: this.act.at } : null;
    const zip = this.activeZipline;
    const t = this.takedown;
    return {
      run: this.run, area: this.district.id, live: IN_GAME.includes(this.screen) && !this.traveling,
      x: this.px, y: this.py, z: this.pz, yaw: this.pYaw, hp: this.hp, max: this.maxHp, down: this.down,
      pose: { ...this.pose, act, ground: undefined, walls: undefined },
      held: this.inHand(), loadout: this.loadout, mods: this.inventory.weaponMods, level: this.inventory.meleeLevel,
      band: this.simTime < this.bandageUntil ? 1 : 0,
      beam: this.flashlightCone.visible ? this.getAimDir() : null,
      seen: { crouching: this.me.crouching, inCover: this.me.inCover, inToxic: this.me.inToxic, inSmoke: this.me.inSmoke, quiet: this.me.quiet, gorra: this.me.gorra, age: this.me.age },
      fin: t && this.execTarget ? { id: this.execTarget.id, weapon: t.weapon, back: t.side < 0, t: t.t, yaw: this.execTarget.yaw } : null,
      grab: this.grabEnemy?.id ?? null,
      ride: zip?.cabin ? { line: zip.id, t: Math.min(1, this.ziplineT) } : null,
      trolley: zip && !zip.cabin ? { line: zip.id, s: this.trolleyAt[zip.id] ?? this.zip.s } : null,
    };
  }

  private foeRow(e: EnemyEntity): FoeRow {
    const dead = e.state === 'dead';
    return [
      e.id, KINDS.indexOf(e.type), e.x, e.y, e.z, e.yaw, STATES.indexOf(e.state), Math.max(0, e.stateTimer), e.hp, e.maxHp, e.posture, e.alert,
      (e.fromWave ? FLAG.wave : 0) | (e.low ? FLAG.low : 0) | (e.feud ? FLAG.feud : 0) | (e.disarmed ? FLAG.disarmed : 0) | (e.dazed ? FLAG.dazed : 0) | (e.prey.mate ? FLAG.onGuest : 0),
      Math.max(0, e.trip), e.errand ?? 0, (dead ? e.fall : e.leap ?? e.climb) ?? 0,
    ];
  }

  private shared(): Shared {
    return {
      wave: this.wave, phase: this.phase, timer: this.phaseTimer, day: this.dayCycle, shelter: this.shelter,
      radio: [this.radioMissionIndex, this.radioMission.progress, this.radioMissionsDone],
      ally: { x: this.allyX, y: this.allyY, z: this.allyZ, yaw: this.allyYaw, away: this.allyAway, fixing: this.allyFixing, doing: this.allyDoing },
      cabinUp: this.cabinUp, goal: this.goal, street: this.street, won: this.goalDone,
    };
  }

  private startInfo(): Start {
    const builds: Build[] = [
      ...this.placedBarricades.map(({ x, y, z }) => ({ kind: 'barricade' as const, x, y, z })),
      ...this.placedTurrets.map(({ x, y, z }) => ({ kind: 'turret' as const, x, y, z })),
      ...this.traps.map(({ x, y, z }) => ({ kind: 'trap' as const, x, y, z })),
    ];
    const ev = this.dynamicEvent;
    return {
      run: this.run, difficulty: this.difficulty, mode: this.mode, area: this.district.id,
      at: { x: this.px, y: this.py, z: this.pz, yaw: this.camYaw },
      // shortcut: solo van las obras de este barrio; mandar las de `left` si se echan de menos al viajar.
      collected: [...this.collected], notes: [...this.foundNotes], builds,
      doors: this.world.doorVisuals.filter((d) => d.isOpen).map((d) => d.def.id),
      flare: ev?.kind === 'flare' ? { x: ev.x, z: ev.z, timer: ev.timer } : null,
      mods: this.inventory.weaponMods, level: this.inventory.meleeLevel, shared: this.shared(),
    };
  }

  /** El invitado entra, o vuelve a entrar, a la partida de quien creó la sala. */
  private takeStart(w: Start) {
    if (!this.guest || !(w.area in DISTRICTS) || !isPoint(w.at)) return;
    const again = w.run === this.run && IN_GAME.includes(this.screen);
    const kept = { inventory: this.inventory, weapon: this.weapon, loadout: this.loadout, hp: this.hp, score: this.score, kills: this.kills };
    this.run = w.run;
    this.difficulty = w.difficulty;
    if (!again) {
      this.unlockedSkills = [];
      this.skillPoints = 1;
    }
    this.startGame(w.area, w.mode === 'resistencia' ? 'resistencia' : 'historia');
    if (again) Object.assign(this, kept);
    else this.inventory = { ...this.inventory, weaponMods: { ...w.mods }, meleeLevel: w.level };
    this.collected = new Set(w.collected.filter((id) => typeof id === 'string'));
    this.foundNotes = w.notes.filter((id) => typeof id === 'string');
    this.maxHp = this.healthCap();
    if (!again) this.hp = this.hpGhost = this.maxHp;
    [this.radioMissionIndex, , this.radioMissionsDone] = w.shared.radio;
    this.radioMission = { ...createRadioMission(this.radioMissionIndex), progress: w.shared.radio[1] };
    this.wave = w.shared.wave;
    this.phase = w.shared.phase;
    this.dayCycle = w.shared.day;
    this.clearDynamicEntities();
    this.resetWorldEntities();
    for (const b of w.builds) this.putBuild(b, true, true);
    for (const dv of this.world.doorVisuals) dv.isOpen = w.doors.includes(dv.def.id);
    this.shelterHold = 0;
    this.takeShared(w.shared);
    this.rebuildActiveObstacles();
    this.placeAt(w.at.x, w.at.y, w.at.z, w.at.yaw);
    this.stepAside();
    this.clearDynamicEvent();
    if (w.flare) this.launchFlare(w.flare);
    this.syncWeaponVisibility();
    this.showBanner(`Estás en la partida de ${this.mate?.name} · [K] para señalar`);
    this.emitHud();
  }

  /** Aparece al lado del otro, no encima. */
  private stepAside() {
    const at = resolveCircleAABB(this.px - Math.cos(this.camYaw) * 1.3, this.pz + Math.sin(this.camYaw) * 1.3, this.py, 0.44, this.activeObstacles);
    this.px = at.x;
    this.pz = at.z;
  }

  private takeSnap(s: { at: number; me: unknown; foes?: unknown; w?: Shared }) {
    if (!this.mate || !s) return;
    this.mate.hear(s.at, s.me);
    if (!this.guest || !this.mateIn || this.traveling || !this.live) return;
    if (s.w) this.takeShared(s.w);
    if (Array.isArray(s.foes)) this.takeFoes(s.foes.filter(isRow), s.at);
  }

  private takeShared(w: Shared) {
    if (w.phase === 'horde' && this.phase !== 'horde') {
      gameAudio.hordeHorn();
      this.wave = w.wave;
      this.goal = w.goal ?? null;
      this.announceWave();
    } else if (w.wave > this.wave && w.phase === 'explore') {
      this.harvest();
      this.score += Math.round(200 * DIFFICULTY_META[this.difficulty].scoreMult);
      if (w.won) this.goalPrize();
      this.showBanner(`Oleada superada${w.won ? ' · Objetivo cumplido (+1 PH y provisiones)' : ''} · Sigue la ${w.wave}`);
    }
    this.wave = w.wave;
    this.phase = w.phase;
    this.phaseTimer = w.timer;
    if (Math.abs(w.day - this.dayCycle) > 0.02) this.dayCycle = w.day;
    if (this.simTime >= this.shelterHold) this.applyShelter(w.shelter);
    this.goal = w.goal ?? null;
    this.street = w.street ?? null;
    this.allyNet = w.ally;
    if (!this.activeZipline?.cabin && !this.mateRide && !this.together && JSON.stringify(w.cabinUp) !== JSON.stringify(this.cabinUp)) {
      this.cabinUp = w.cabinUp ?? {};
      this.seatCabins();
    }
  }

  /** Cada cabina en su estación. */
  private seatCabins() {
    for (const line of this.district.ziplines) if (line.cabin && line.endY > line.startY) this.moveCabins(line, 0);
  }

  private applyShelter(next: ShelterState) {
    const was = this.shelter;
    this.shelter = { ...was, ...next };
    for (const g of GATES) if (next[g.hp] < was[g.hp]) this.gateShake[g.id] = 1;
    this.world.turretGroup.visible = this.shelter.turretBuilt;
    this.world.floodlight.intensity = 18 + this.shelter.floodlightLevel * 10;
    const moved = GATES.find((g) => was[g.shut] !== this.shelter[g.shut]);
    if (moved || GATES.some((g) => was[g.hp] > 0 !== this.shelter[g.hp] > 0) || was.zones.length !== this.shelter.zones.length) {
      if (moved) gameAudio.doorCreak(!this.shelter[moved.shut]);
      this.rebuildActiveObstacles();
    }
  }

  /** Lo que el invitado le hizo al refugio. La vida del portón va como diferencia, porque también la mueven los enemigos. */
  private tellShelter(was: ShelterState) {
    // Quien lleva la partida lo manda en la próxima foto.
    if (!this.guest) { this.snapCount = 0; return; }
    const { integrity, sideHp, ...rest } = this.shelter;
    const set = Object.fromEntries(Object.entries(rest).filter(([k, v]) => was[k as keyof ShelterState] !== v));
    this.shelterHold = this.simTime + 1;
    this.send({ t: 'shelter', set, fix: integrity - was.integrity, side: sideHp - was.sideHp });
  }

  private takeFoes(rows: FoeRow[], at: number) {
    const gap = Math.max(0.03, (at - this.foesAt) / 1000);
    this.foesAt = at;
    const seen = new Set<number>();
    for (const r of rows) {
      const [id, kind, x, y, z, yaw, stateId, timer, hp, maxHp, posture, alert, flags, trip, errand, extra] = r;
      const state = STATES[stateId];
      seen.add(id);
      let e = this.enemies.find((o) => o.id === id);
      // Aquí cayó y allá no: el golpe no llegó a contar.
      if (e && e.state === 'dead' && state !== 'dead' && this.simTime > e.holdUntil) {
        this.removeEnemy(e);
        this.enemies.splice(this.enemies.indexOf(e), 1);
        e = undefined;
      }
      if (!e) {
        if (state === 'dead') continue;
        e = this.spawnEnemy(KINDS[kind], x, z, Boolean(flags & FLAG.wave), id);
        e.y = y;
        e.yaw = yaw;
      }
      if (e.state === 'dead') continue;
      const old = e.net;
      e.net = { x, y, z, yaw, vx: old && gap < 0.5 ? (x - old.x) / gap : 0, vz: old && gap < 0.5 ? (z - old.z) / gap : 0, age: 0 };
      e.maxHp = maxHp;
      e.errand = (errand || undefined) as PersonId | undefined;
      e.prey = flags & FLAG.onGuest ? this.me : this.other;
      e.trip = trip;
      const leap = state !== 'dead' && extra && typeof (extra as Leap).secs === 'number' ? (extra as Leap) : null;
      if (leap && !e.leap && Math.hypot(x - this.px, z - this.pz) < 45) gameAudio.from({ x, y, z }, (a) => a.enemyAlert('trepador'), 2);
      e.leap = leap;
      e.climb = state === 'dead' || leap ? null : (extra as EnemyEntity['climb']) || null;
      if (state === 'dead') {
        this.fell(e);
        if (extra) e.fall = extra as Fall;
        continue;
      }
      if (this.simTime < e.holdUntil) { e.hp = Math.min(e.hp, hp); continue; }
      if (flags & FLAG.disarmed) this.unarm(e);
      const near = Math.hypot(x - this.px, z - this.pz) < 45;
      e.low = Boolean(flags & FLAG.low);
      e.feud = Boolean(flags & FLAG.feud);
      const calm = e.state === 'patrol' || e.state === 'investigate';
      if (near && state === 'chase' && calm) gameAudio.from({ x, y, z }, (a) => a.enemyAlert(e.type), 2);
      if (!e.feud && (calm ? state === 'chase' : state === 'investigate')) this.moodBark(e, calm);
      if (near && state === 'attack' && e.state === 'windup' && e.type === 'saqueador' && !e.disarmed) gameAudio.from({ x, y, z }, (a) => a.gunshot('raider'), 6);
      e.state = state;
      e.stateTimer = timer;
      e.dazed = Boolean(flags & FLAG.dazed);
      e.hp = Math.max(0.1, hp);
      e.posture = posture;
      e.alert = alert;
    }
    for (const e of [...this.enemies]) {
      if (seen.has(e.id) || e.state === 'dead' || e === this.execTarget) continue;
      this.removeEnemy(e);
      this.enemies.splice(this.enemies.indexOf(e), 1);
    }
  }

  /** Enemigo en la pantalla del invitado: va a donde dijo quien lleva la partida. */
  private puppet(e: EnemyEntity, dt: number) {
    const n = e.net;
    if (n) {
      n.age += dt;
      const ahead = Math.min(n.age, 0.25);
      const [tx, tz] = [n.x + n.vx * ahead, n.z + n.vz * ahead];
      const jump = Math.hypot(tx - e.x, tz - e.z) > 4;
      if (jump || this.simTime >= e.holdUntil) {
        const k = jump ? 1 : 1 - Math.exp(-14 * dt);
        e.x += (tx - e.x) * k;
        e.z += (tz - e.z) * k;
        e.y += (n.y - e.y) * k;
        e.yaw += Math.atan2(Math.sin(n.yaw - e.yaw), Math.cos(n.yaw - e.yaw)) * k;
      }
    }
    if (e.stateTimer > 0) e.stateTimer -= dt;
    if (e.state === 'windup') this.telegraph(e, Math.hypot(e.prey.x - e.x, e.prey.z - e.z));
    else {
      e.rig.telegraphMesh.visible = false;
      if (e.rig.laserLine) e.rig.laserLine.visible = false;
    }
    e.rig.root.position.set(e.x, e.y, e.z);
    e.rig.root.rotation.y = e.yaw;
    this.poseEnemy(e, dt);
  }

  private telegraph(e: EnemyEntity, dist: number) {
    e.rig.telegraphMesh.visible = true;
    e.rig.telegraphMesh.scale.setScalar(1 + (1 - Math.max(0, e.stateTimer / 0.5)) * 0.35);
    if (e.type !== 'saqueador' || e.disarmed || !e.rig.laserLine) return;
    e.rig.laserLine.visible = true;
    const pos = e.rig.laserLine.geometry.attributes.position as THREE.BufferAttribute;
    pos.setXYZ(0, 0, 1.35, 0);
    pos.setXYZ(1, 0, 1.35, Math.min(20, dist));
    pos.needsUpdate = true;
  }

  /** Lo que los enemigos notan de cada uno, y a quiénes pueden perseguir. */
  private lookAround(inToxic: boolean) {
    Object.assign(this.me, {
      x: this.px, y: this.py, z: this.pz, crouching: this.isCrouching, inCover: this.inCover, inToxic, inSmoke: this.inSmokeCloud,
      quiet: this.unlockedSkills.includes('stealth_steps'), gorra: this.perk('gorra'), lit: this.flashlightOn, age: this.profile.ageGroup, face: this.pYaw,
    });
    this.preys = this.down > 0 ? [] : [this.me];
    if (this.mateHere) {
      const s = this.mate!.now!;
      Object.assign(this.other, { x: s.x, y: s.y, z: s.z, face: s.yaw, lit: s.beam !== null, ...s.seen });
      if (!s.down) this.preys.push(this.other);
    }
    const c = this.inDanger();
    if (c) this.preys.push(Object.assign(this.civil, { x: c.x, y: c.y, z: c.z, crouching: c.state === 'oculto' }));
    if (!this.preys.length) this.preys.push(this.me);
  }

  /** El vecino al que los enemigos pueden atacar ahora: el de la horda o el de la calle, que nunca coinciden. */
  private inDanger(): CivilState | null {
    const c = this.street ? this.street.who : this.goal?.civil;
    return c && (c.state === 'sigue' || (c.state === 'oculto' && c.wait <= 0)) ? c : null;
  }

  /** Persigue al más cercano, y por un rato a quien le acaba de pegar. */
  private pickPrey(e: EnemyEntity, dt = 0): Prey {
    const rival = this.rivalOf(e, dt);
    e.feud = rival !== null;
    if (rival) return (e.prey = Object.assign((rival.asPrey ??= { ...this.me, mate: false, crouching: false, inCover: false, inToxic: false, inSmoke: false, foe: rival }), { x: rival.x, y: rival.y, z: rival.z }));
    if (e.prey.foe) {
      // Se acabó la pelea: no por eso sabe dónde estás tú.
      e.prey = this.preys[0];
      e.alert = Math.min(e.alert, 0.5);
      if (e.state === 'chase' && this.simTime >= e.grudge) this.lookInto(e, e, 5);
    }
    if (e.hunts && this.preys.includes(this.civil) && this.simTime >= e.grudge) return (e.prey = this.civil);
    // En la calle solo atacan al vecino los que vienen por él; los demás no lo matan por pasar cerca.
    const preys = this.street ? this.preys.filter((p) => p !== this.civil) : this.preys;
    if (!preys.length) return (e.prey = this.me);
    if (!preys.includes(e.prey)) e.prey = preys[0];
    if (preys.length < 2) return e.prey;
    if (this.simTime < e.grudge) return e.prey;
    const far = (p: Prey) => Math.hypot(p.x - e.x, p.z - e.z) + Math.abs(p.y - e.y) * 2;
    const alt = preys.reduce((a, b) => (b !== e.prey && (a === e.prey || far(b) < far(a)) ? b : a));
    const calm = e.state === 'patrol' || e.state === 'investigate';
    if (far(alt) < far(e.prey) * (calm ? 1 : 0.7)) e.prey = alt;
    return e.prey;
  }

  /** El ataque alcanza a su presa. Si es el otro, se resuelve en su pantalla: ahí se sabe si lo esquivó. */
  private assault(e: EnemyEntity, how: AttackKind, p = e.prey) {
    if (p.foe) this.clash(e, p.foe);
    else if (p === this.civil) this.hurtCivil(e);
    else if (p.mate) this.send({ t: 'attack', id: e.id, how });
    else this.suffer(e, how);
  }

  private suffer(e: EnemyEntity, how: AttackKind) {
    if (this.hp <= 0) return;
    if (how === 'tiro') {
      if (this.dodgeTimer <= 0 && this.slideTimer <= 0) this.applyPlayerDamage(this.inCover ? Math.round(e.damage * 0.3) : e.damage);
      return;
    }
    if (how === 'embiste') {
      if (this.dodgeTimer <= 0) this.applyPlayerDamage(e.damage);
      return;
    }
    if (this.parryTimer > 0) {
      gameAudio.parry();
      e.state = 'stagger';
      e.dazed = true;
      e.stateTimer = 1.9;
      e.posture = e.maxPosture;
      e.hasToken = false;
      this.stamina = Math.min(this.staminaCap(), this.stamina + 25);
      this.hitstopTimer = 0.065;
      this.spawnBurst(this.px, this.py + 1.2, this.pz, 0xffd27a, 14, 4.5);
      this.addCallout(e.x, e.y + 2.2, e.z, 'PARADA!', 'parry');
      this.showBanner('¡Parada perfecta! Pulsa [E] para ejecutar');
      if (shouldDisarmOnHit(this.weapon, e.type, e.disarmed, true)) {
        this.disarmRaider(e);
      }
      this.tell(e, { dmg: 0, stun: 1.9, dazed: true, disarm: e.disarmed });
    } else if (this.isGuarding && this.posture >= 20) {
      this.posture -= 24;
      gameAudio.guardBlock();
      this.applyPlayerDamage(Math.round(e.damage * 0.28));
    } else if (this.dodgeTimer <= 0) {
      // Clicker grab trigger when unguarded and close!
      if (e.type === 'chasqueador' && !this.grabEnemy && this.execTimer <= 0 && Math.random() < (this.difficulty === 'realista' ? 0.55 : 0.36)) {
        this.grabEnemy = e;
        this.grabProgress = 0.2;
        this.grabTimer = 2.6;
        gameAudio.grabStruggle();
        this.showBanner('¡CHASQUEADOR TE AGARRÓ! Pulsa rápido [Espacio / E]');
      } else {
        const bleedChance = e.type === 'jefe' || this.difficulty === 'realista' ? 0.42 : 0.18;
        this.applyPlayerDamage(e.damage, Math.random() < bleedChance);
      }
    }
  }

  /** Le cuenta al otro el golpe que se acaba de dar aquí. */
  private tell(e: EnemyEntity, blow: Omit<Blow, 'id'>) {
    if (!this.mate) return;
    e.holdUntil = this.simTime + (e.hp <= 0 ? 1.5 : 0.35 + Math.min(0.6, (this.room?.state.pingMs ?? 0) / 1000));
    e.prey = this.me;
    e.grudge = this.simTime + 3;
    this.send({ t: 'blow', b: { id: e.id, ...blow } });
  }

  /** El mismo golpe, dado por el otro: aquí se ve y duele igual, pero el premio es suyo. */
  private takeBlow(b: Blow) {
    const e = this.enemies.find((o) => o.id === b.id);
    if (!e || e.state === 'dead' || !Number.isFinite(b.dmg)) return;
    e.prey = this.other;
    e.grudge = this.simTime + 3;
    e.holdUntil = this.simTime + 0.3;
    e.posture -= b.posture ?? 0;
    if (b.disarm) this.unarm(e);
    if (b.trip) this.tripUp(e);
    if (b.dmg > 0) this.wound(e, b.dmg, Boolean(b.crit), b.text);
    const p = b.push;
    if (p) this.strike(e, p.x, p.z, p.power, p.side, p.at.filter(isPoint), p.blade);
    if (b.hurt) e.hurt = b.hurt;
    if (e.hp <= 0) {
      if (b.fall) e.fall = b.fall;
      e.holdUntil = this.simTime + 1.5;
    } else if (b.stun) {
      e.state = 'stagger';
      e.stateTimer = b.stun;
      e.dazed = Boolean(b.dazed);
      if (b.dazed) {
        e.posture = e.maxPosture;
        e.hasToken = false;
      }
    }
  }

  /** Algo se encontró, se entregó o se activó: vale para los dos. */
  private mark(...ids: string[]) {
    for (const id of ids) this.collected.add(id);
    this.send({ t: 'mark', ids });
  }

  private takeMarks(ids: string[]) {
    for (const id of ids) {
      if (typeof id !== 'string' || this.collected.has(id)) continue;
      this.collected.add(id);
      const loot = this.lootNodes.find((l) => l.id === id);
      if (loot) {
        loot.collected = true;
        loot.mesh.visible = false;
      }
      const s = SURVIVORS.find((o) => id.slice(4) === o.id);
      if (s && id.startsWith('hab_')) this.spawnErrandFoes(s);
      if (s && id.startsWith('enc_') && s.errand.kind === 'limpiar' && this.guest) this.showBanner(`Limpiaron ${s.errand.where} · Vuelvan con ${s.name}`);
      if (s && id.startsWith('sob_')) {
        this.people.leaving.add(s.id);
        this.skillPoints += 2;
        this.maxHp = this.healthCap();
        this.showBanner(`${s.name} se muda al refugio · ${s.perk} (+2 PH)`);
        this.rebuildActiveObstacles();
      }
      this.tellBeat(id);
      const d = this.district.id;
      const i = MISSIONS[d].points.findIndex((_, k) => pointId(d, k) === id);
      if (i >= 0 && !MISSIONS[d].points[i].hold) this.pointRings(i);
      if (id === `mis_${d}`) {
        this.skillPoints += MISSION_PH;
        gameAudio.radioChime();
        this.say('Mateo', MISSIONS[d].done);
        this.showBanner(`Misión cumplida: ${MISSIONS[d].title} (+${MISSION_PH} PH)`);
      }
    }
    this.saveGameState();
  }

  private takeEvent(ev: CoopEvent) {
    if (ev.t === 'me') return this.meet(mateProfile(ev.profile));
    if (ev.t === 'start') return this.takeStart(ev.w);
    if (!this.mate) return;
    if (ev.t === 'over') { if (this.guest) this.triggerGameOver(ev.victory, ev.ending ?? null); return; }
    if (ev.t === 'back') { if (this.guest) this.afterEnding(); return; }
    if (ev.t === 'again') { this.startDue = !this.guest; return; }
    if (ev.t === 'travel') {
      const way = this.district.passages.find((p) => p.to === ev.to);
      if (this.guest && way) void this.travel(way, true);
      return;
    }
    // Lo demás solo tiene sentido si los dos están en la misma partida.
    if (!this.live || this.traveling) return;
    const name = this.mate.name;
    switch (ev.t) {
      case 'blow': return this.takeBlow(ev.b);
      case 'attack': {
        const e = this.enemies.find((o) => o.id === ev.id && o.state !== 'dead');
        // Lo que tarda el aviso alcanza para quitarse de ahí.
        if (e && (ev.how === 'tiro' || Math.hypot(e.x - this.px, e.z - this.pz) < 4)) this.suffer(e, ev.how);
        return;
      }
      case 'mark': return this.takeMarks(ev.ids);
      case 'note': {
        const note = this.district.notes.find((n) => n.id === ev.id);
        if (!note || this.foundNotes.includes(note.id)) return;
        this.foundNotes.push(note.id);
        const mesh = this.noteMeshes.get(note.id);
        if (mesh) mesh.visible = false;
        this.skillPoints += 1;
        this.showBanner(`${name} encontró «${note.title}» (+1 PH) · Pulsa [J] para leer`);
        return;
      }
      case 'door': {
        const dv = this.world.doorVisuals.find((d) => d.def.id === ev.id);
        if (!dv) return;
        dv.isOpen = Boolean(ev.open);
        gameAudio.from({ x: dv.def.hingeX, y: this.py, z: dv.def.hingeZ }, (a) => a.doorCreak(dv.isOpen), 2);
        this.rebuildActiveObstacles();
        return;
      }
      case 'shelter': {
        if (this.guest || !fine(ev.fix, ev.side)) return;
        const most = ev.set.maxIntegrity ?? this.shelter.maxIntegrity;
        const integrity = THREE.MathUtils.clamp(this.shelter.integrity + ev.fix, 0, most);
        const sideHp = THREE.MathUtils.clamp(this.shelter.sideHp + ev.side, 0, most);
        this.applyShelter({ ...this.shelter, ...ev.set, integrity, sideHp });
        this.saveGameState();
        return;
      }
      case 'build': if (isPoint(ev.b)) this.putBuild(ev.b, true); return;
      case 'throw': if (isPoint(ev.at) && isPoint(ev.v)) this.toss(ev.kind, this.projectileMesh(ev.kind), ev.at, ev.v, false); return;
      case 'noise':
        if (this.guest) return;
        // Lo más suave son pasos; un disparo ya lo lleva hasta ahí la alarma.
        Object.assign(this.other, { loud: Math.min(60, ev.r), loudAt: this.simTime });
        this.alertByNoise(ev.x, ev.z, Math.min(60, ev.r));
        return;
      case 'smash': if (this.guest) this.smash(ev.x, ev.z); return;
      case 'shot': {
        const m = this.mate;
        if (!isPoint(ev.to) || Math.hypot(m.x - this.px, m.z - this.pz) > 60) return;
        const from = m.rig.weaponMount.localToWorld(new THREE.Vector3(0, 0.08, 0.5));
        this.trace(from, ev.to);
        gameAudio.from(m, (a) => (ev.quiet ? a.silencedShot() : a.gunshot(ev.w === 'ballesta' ? 'bow' : ev.w)), ev.quiet ? 2 : 6);
        if (ev.w !== 'pistol' && ev.w !== 'shotgun') return;
        this.spawnBurst(from.x, from.y, from.z, 0xffb45a, 4, 2);
        this.lights.flash(from, 0xffb45a, 26, 12);
        return;
      }
      case 'radio': return this.advanceRadioMission(ev.id, Math.min(5, ev.n), true);
      case 'flare':
        if (ev.f && fine(ev.f.x, ev.f.z, ev.f.timer)) this.launchFlare(ev.f);
        else this.clearDynamicEvent();
        return;
      case 'horde': if (!this.guest) this.triggerHordeWave(); return;
      case 'goal': if (!this.guest && ['sirena', 'vecino', 'radio', 'noche'].includes(ev.what)) this.advanceGoal(ev.what, true); return;
      case 'street': if (!this.guest && (ev.what === 'libre' || ev.what === 'luz')) this.advanceStreet(ev.what, ev.n); return;
      case 'hour': if (!this.guest) this.cycleTimeOfDay(); return;
      case 'go': {
        const way = this.district.passages.find((p) => p.to === ev.to);
        if (this.guest || !way) return;
        if (Math.hypot(this.mate.now!.x - this.px, this.mate.now!.z - this.pz) < 9) void this.travel(way);
        else this.showBanner(`${name} quiere ir a ${way.label}: acércate al paso`);
        return;
      }
      case 'hold': this.startHold(ev.i); return;
      case 'board': {
        const line = this.district.ziplines.find((z) => z.id === ev.line && z.cabin);
        if (!line) return;
        if (!this.activeZipline && this.hp > 0 && !this.grabEnemy && Math.hypot(this.px - line.startX, this.pz - line.startZ) < 5 && Math.abs(this.py - line.startY) < 1.8) {
          this.endFinish();
          this.activeZipline = line;
          this.ziplineT = 0;
          this.boardCabin(line);
        } else if (line.endY > line.startY) this.gatherCrowd(line);
        return;
      }
      case 'revive':
        if (!this.down) return;
        this.down = 0;
        this.hp = Math.round(this.maxHp * DOWN.hp);
        this.posture = this.maxPosture;
        this.safeUntil = this.simTime + 1.5;
        gameAudio.heal();
        this.showBanner(`${name} te levantó`);
        return;
      case 'lost': if (!this.guest) this.triggerGameOver(false); return;
      case 'mateo': return this.mateoRadio(ev.text.slice(0, 160));
      case 'point': if (isPoint(ev)) this.addPoint({ ...ev, label: ev.label.slice(0, 40) }, false); return;
    }
  }

  /** Llega el personaje del otro, o se cambió de ropa. */
  private meet(profile: CharacterProfile) {
    const old = this.mate;
    this.mate = new Mate(profile, this.textures.contactShadowMap, new THREE.Mesh(this.flashlightCone.geometry, this.flashlightCone.material), old);
    old?.dispose();
    this.scene.add(this.mate.rig.root, this.mate.cone);
    if (old) return;
    gameAudio.radioChime();
    this.guide = null;
    if (!this.guest) {
      this.startDue = true;
      // Con alguien más, Mateo cuida el refugio.
      if (this.allyMode === 'follow') this.allyMode = 'guard';
      this.showBanner(`${this.mate.name} entró a tu partida · [K] para señalarle algo`);
    }
    this.emitHud();
  }

  private launchFlare(f: Flare) {
    this.clearDynamicEvent();
    const { x: fx, z: fz } = f;
    const fg = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.55, 18, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xff7a2f, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.y = 9;
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.55, 0.65),
      new THREE.MeshStandardMaterial({ color: 0xd96b27, emissive: 0xff621a, emissiveIntensity: 0.65 })
    );
    crate.position.y = 0.28;
    fg.add(beam, crate);
    fg.position.set(fx, this.nav.floor(fx, fz), fz);
    this.scene.add(fg);
    this.dynamicEventMesh = fg;
    this.dynamicEvent = { kind: 'flare', label: 'Bengala de suministro', x: fx, z: fz, timer: f.timer };
    gameAudio.flareLaunch();
    this.showBanner('¡Bengala naranja cerca! Recoge el suministro [E]');
  }

  /** El viaje del otro en el teleférico: se ven moverse las dos cabinas. */
  private watchRide() {
    const ride = this.mateIn ? this.mate!.now!.ride : null;
    const mine = this.activeZipline?.cabin ? this.activeZipline : null;
    if (ride && mine) this.together = true;
    if (!ride && !mine) this.together = false;
    if (this.together) {
      // Van en la misma cabina: cada uno en su lado, sin el atraso de la red.
      if (mine) this.mate!.rig.root.position.set(this.px + (this.guest ? 0.8 : -0.8), this.py, this.pz);
      return;
    }
    const line = ride && this.district.ziplines.find((z) => z.id === ride.line);
    if (ride && line) {
      this.mateRide = line.id;
      this.moveCabins(line, Math.min(1, ride.t));
    } else if (this.mateRide) {
      const rode = this.district.ziplines.find((z) => z.id === this.mateRide);
      this.mateRide = null;
      if (rode) this.cabinUp = { ...this.cabinUp, [rode.cabin!.rope]: 1 - this.upOf(rode) };
      this.seatCabins();
    }
  }

  /** Mateo lo lleva quien creó la sala: aquí solo se le ve. */
  private mirrorAlly(dt: number) {
    const a = this.allyNet;
    if (!a) return;
    this.allyAway = Boolean(a.away);
    if (this.allyAway) return;
    const k = Math.hypot(a.x - this.allyX, a.z - this.allyZ) > 4 ? 1 : 1 - Math.exp(-5 * dt);
    this.allyX += (a.x - this.allyX) * k;
    this.allyY += (a.y - this.allyY) * k;
    this.allyZ += (a.z - this.allyZ) * k;
    this.allyYaw += Math.atan2(Math.sin(a.yaw - this.allyYaw), Math.cos(a.yaw - this.allyYaw)) * k;
    this.allyFixing = Boolean(a.fixing);
    this.allyGuns(dt, this.throughGate, a.doing);
  }

  /** Sin vida: con alguien cerca se queda en el piso a esperar ayuda; a solas, se acabó. */
  private stayDown(dt: number) {
    const s = this.mate?.now;
    if (!this.mateIn || s!.down > 0) return this.lose();
    if (!this.down) {
      this.down = DOWN.wait;
      this.grabEnemy = null;
      this.bleeding = 0;
      this.swing = null;
      this.reloadTimer = this.slideTimer = 0;
      this.isAiming = this.isGuarding = this.buildMode = this.listenMode = false;
      this.endFinish();
      this.handleBlur();
      this.virtualMoveX = this.virtualMoveY = 0;
      if (this.screen !== 'playing') this.setScreen('playing');
      this.showBanner(`Caíste · ${this.mate!.name} puede levantarte`);
    }
    this.down -= dt;
    if (this.down <= 0) this.lose();
  }

  private lose() {
    if (!this.guest) return this.triggerGameOver(false);
    // Quien lleva la partida es quien la termina.
    this.down = 0.01;
    if (!this.lostSent) this.send({ t: 'lost' });
    this.lostSent = true;
  }

  private mateDownNear() {
    return this.mateHere && !this.down && this.mate!.now!.down > 0 && Math.hypot(this.mate!.x - this.px, this.mate!.z - this.pz) < DOWN.near && Math.abs(this.mate!.y - this.py) < 1.5;
  }

  /** Le señala al otro lo que hay en la mira. También desde el piso, para pedir ayuda. */
  private pointOut() {
    if (!this.mate || this.screen !== 'playing') return;
    const shot = this.castRay(this.camera.position, this.getAimDir(), 90);
    const near = (p: { x: number; y: number; z: number }) => Math.hypot(p.x - shot.end.x, p.y - shot.end.y, p.z - shot.end.z) < 2.2;
    const loot = this.lootNodes.find((l) => !l.collected && near(l));
    const foe = shot.enemy;
    const label = this.down > 0 ? '¡Ayuda!' : foe ? FOE_NAMES[foe.type] : loot ? (loot.rare ? 'Alijo' : 'Provisiones') : 'Aquí';
    const at = this.down > 0 ? { x: this.px, y: this.py + 0.6, z: this.pz } : foe ? { x: foe.x, y: foe.y + 1.2, z: foe.z } : shot.end;
    const point = { ...at, foe: this.down > 0 ? null : foe?.id ?? null, label };
    this.send({ t: 'point', ...point });
    this.addPoint(point, true);
  }

  private addPoint(p: { x: number; y: number; z: number; foe: number | null; label: string }, mine: boolean) {
    this.points = this.points.filter((o) => o.mine !== mine);
    this.points.push({ id: ++this.pointCount, x: p.x, y: p.y, z: p.z, foe: p.foe, label: p.label, mine, left: POINT_SECS });
    gameAudio.tapePickup();
    this.emitHud();
  }

  /** Dónde se ve un punto, en % de la pantalla; si queda por fuera, pegado al borde. */
  private onScreen(x: number, y: number, z: number) {
    _proj.set(x, y, z).applyMatrix4(this.camera.matrixWorldInverse);
    const behind = _proj.z > -0.1;
    _proj.applyMatrix4(this.camera.projectionMatrix);
    let [sx, sy] = behind ? [-_proj.x, -_proj.y] : [_proj.x, _proj.y];
    const over = Math.max(Math.abs(sx) / 0.9, Math.abs(sy) / 0.72);
    const edge = behind || over > 1;
    if (edge) { sx /= over || 1; sy /= over || 1; }
    return { x: (sx * 0.5 + 0.5) * 100, y: (-sy * 0.5 + 0.5) * 100, edge };
  }

  private coopHud(): Pick<HudSnapshot, 'room' | 'mate' | 'down' | 'points'> {
    const m = this.mate;
    const s = m?.now;
    const inside = this.mateIn;
    const dist = (p: { x: number; z: number }) => Math.round(Math.hypot(p.x - this.px, p.z - this.pz));
    return {
      room: this.room && { ...this.room.state },
      mate: m && {
        name: m.name, hp: Math.round(s?.hp ?? 0), maxHp: s?.max ?? 100, down: Math.ceil(s?.down ?? 0), away: !this.mateHere,
        inside, dist: dist(m), ...this.onScreen(m.x, m.y + (s?.down ? 0.7 : 2.1), m.z), mapX: m.x, mapZ: m.z,
      },
      down: Math.ceil(this.down),
      points: this.points.map((p) => ({ id: p.id, label: p.label, mine: p.mine, dist: dist(p), ...this.onScreen(p.x, p.y, p.z) })),
    };
  }

  public dispose() {
    window.clearTimeout(this.avatarTimer);
    if (PlayerAvatar.noise === this.bodyNoise) PlayerAvatar.noise = null;
    this.avatar?.dispose();
    this.allyAvatar?.dispose();
    this.people.dispose();
    this.hordeCast.dispose();
    this.streetCast.dispose();
    this.storyCast.dispose();
    this.blood.dispose();
    for (const e of this.enemies) e.avatar?.dispose();
    this.disposed = true;
    this.room?.leave();
    this.mate?.dispose();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('pointerdown', this.handlePointer, true);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    document.removeEventListener('pointerlockchange', this.handleLockChange);
    const dom = this.renderer.domElement;
    dom.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);

    this.playerRig.dispose();
    this.traffic?.dispose();
    this.unsettle();
    this.refuge?.dispose();
    this.bonfires?.dispose();
    this.finish.dispose();
    this.ground.dispose();
    this.city?.dispose();
    this.world.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    this.curtain.remove();
    if (dom.parentElement === this.container) this.container.removeChild(dom);
  }
}
