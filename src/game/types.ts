import type { StreetKind } from './street';
import type { GuideStep } from './guide';
export type GameScreen = 'title' | 'creator' | 'playing' | 'paused' | 'crafting' | 'skills' | 'journal' | 'wardrobe' | 'transmitir' | 'gameover';

/** La historia, o resistir cinco oleadas de una sentada. */
export type GameMode = 'historia' | 'resistencia';

export type DifficultyId = 'explorador' | 'superviviente' | 'realista';

export type CharacterSex = 'female' | 'male' | 'nonbinary';
export type AgeGroup = 'young' | 'adult' | 'elder';
export type CharacterEthnicity = 'mestizo' | 'afro' | 'indigena' | 'blanco' | 'palenquero';
export type HairStyle =
  | 'corto_tactico'
  | 'trenzas_afro'
  | 'recogido_alto'
  | 'largo_lacio'
  | 'rizado_volumen'
  | 'rapado_militar';

export type BodyBuild = 'delgada' | 'media' | 'atletica' | 'robusta';
export type FaceShape = 'ovalada' | 'redonda' | 'cuadrada' | 'alargada' | 'corazon';

export interface Outfit {
  top: 'camiseta' | 'manga_larga';
  topColor: string;
  outer: 'ninguna' | 'chaqueta' | 'chaleco';
  outerColor: string;
  legs: 'pantalon' | 'bermuda' | 'obra';
  legsColor: string;
  shoes: 'botas' | 'tenis';
  shoesColor: string;
  hat: 'ninguno' | 'gorra';
  hatColor: string;
}

/** Prendas con una versión mejorada escondida en la ciudad. */
export type GarmentId = 'camiseta' | 'manga_larga' | 'chaqueta' | 'chaleco' | 'pantalon' | 'bermuda' | 'obra' | 'botas' | 'tenis' | 'gorra';

export interface CharacterProfile {
  name: string;
  sex: CharacterSex;
  ageGroup: AgeGroup;
  ethnicity: CharacterEthnicity;
  skinTone: string;
  eyeColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  /** Cuerpo base; por defecto sigue al sexo elegido. */
  body: 'm' | 'f';
  build: BodyBuild;
  faceShape: FaceShape;
  heightCm: number;
  outfit: Outfit;
}

export type WeaponId = 'machete' | 'varilla' | 'bat' | 'hacha' | 'pistol' | 'shotgun' | 'bow' | 'ballesta';

export type RangedWeaponId = 'pistol' | 'shotgun' | 'bow' | 'ballesta';

/** Lo que se carga encima: un arma por espacio. El resto espera en el refugio. */
export interface Loadout {
  golpe: MeleeWeaponId;
  corta: 'pistol';
  larga: Exclude<RangedWeaponId, 'pistol'>;
}

export type HitZone = 'head' | 'torso' | 'legs';

export type ResourceId = 'scrap' | 'wood' | 'cloth' | 'alcohol' | 'gunpowder' | 'herbs';

export type BuildPieceId = 'barricade' | 'trap' | 'turret';

export type ParkourAction = 'none' | 'vault' | 'climb' | 'wallrun' | 'roll' | 'slide';

export interface WeaponModState {
  pistolSilencer: boolean;
  pistolLaser: boolean;
  shotgunChoke: boolean;
  bowStabilizer: boolean;
}

export type MeleeWeaponId = 'machete' | 'varilla' | 'bat' | 'hacha';

export type SkillId =
  | 'stealth_steps'
  | 'stealth_blade'
  | 'combat_posture'
  | 'combat_steady'
  | 'eng_repair'
  | 'eng_shelter';

export interface SkillDef {
  id: SkillId;
  branch: 'sigilo' | 'combate' | 'ingenieria';
  name: string;
  description: string;
  cost: number;
}

export interface RadioMissionState {
  id: string;
  title: string;
  description: string;
  radioQuote: string;
  progress: number;
  goal: number;
  rewardText: string;
  completed: boolean;
}

export interface AllyHudState {
  name: string;
  hp: number;
  maxHp: number;
  mode: 'follow' | 'guard';
  /** Lo que hace ahora, para el HUD. */
  doing: string;
  callout: string | null;
}

export interface Inventory {
  scrap: number;
  wood: number;
  cloth: number;
  alcohol: number;
  gunpowder: number;
  herbs: number;
  bandages: number;
  molotovs: number;
  bricks: number;
  bottles: number;
  smokeGrenades: number;
  sporeBombs: number;
  traps: number;
  barricadeKits: number;
  turretKits: number;
  pistolAmmo: number;
  shotgunAmmo: number;
  arrows: number;
  crossbowBolts: number;
  /** Munición cargada; los campos de arriba son la reserva. */
  mag: Record<RangedWeaponId, number>;
  meleeLevel: number;
  weaponDurability: Record<MeleeWeaponId, number>;
  weaponMods: WeaponModState;
}

export type RecipeId =
  | 'bandage'
  | 'molotov'
  | 'bottle_decoy'
  | 'smoke_grenade'
  | 'spore_bomb'
  | 'repair_melee'
  | 'arrows'
  | 'crossbow_bolts'
  | 'ammo_pistol'
  | 'melee_upgrade'
  | 'mod_pistol_silencer'
  | 'mod_pistol_laser'
  | 'mod_shotgun_choke'
  | 'mod_bow_stabilizer'
  | 'spike_trap'
  | 'barricade_kit'
  | 'turret_kit'
  | 'barricade_repair'
  | 'turret_build'
  | 'floodlight_upgrade'
  | ZoneRecipeId;

export type ZoneId = 'dormitorio' | 'taller' | 'cocina' | 'enfermeria' | 'huerta' | 'vigia';
export type ZoneRecipeId = `zona_${Exclude<ZoneId, 'dormitorio' | 'taller'>}`;

export interface CraftingRecipe {
  id: RecipeId;
  name: string;
  description: string;
  category: 'supervivencia' | 'armas' | 'accesorios' | 'refugio';
  cost: Partial<Record<ResourceId, number>>;
}

export type EnemyType = 'errante' | 'chasqueador' | 'bruto' | 'saqueador' | 'jefe' | 'trepador';

export type EnemyAIState = 'patrol' | 'investigate' | 'chase' | 'windup' | 'attack' | 'recover' | 'stagger' | 'dead';

export type WavePhase = 'explore' | 'warning' | 'horde';

export type TimeOfDayPhase = 'atardecer' | 'anochecer' | 'noche' | 'amanecer';

export interface ShelterState {
  integrity: number;
  maxIntegrity: number;
  barricadeLevel: number;
  turretBuilt: boolean;
  floodlightLevel: number;
  /** Zonas del refugio ya levantadas. */
  zones: ZoneId[];
  /** El portón está cerrado; con integridad 0 queda derribado y no tapa nada. */
  gateShut: boolean;
  /** La puerta del callejón, por el oriente. Aguanta hasta `maxIntegrity`, como el portón. */
  sideHp: number;
  sideShut: boolean;
}

export interface AgeModifiers {
  label: string;
  perkText: string;
  moveSpeedMult: number;
  vaultSpeedMult: number;
  maxHpBonus: number;
  stealthFactor: number;
  staminaRegenMult: number;
}

export interface FloatingCallout {
  id: number;
  x: number; // viewport 0..100 %
  y: number; // viewport 0..100 %
  text: string;
  tone: 'normal' | 'crit' | 'exec' | 'disarm' | 'parry';
}

export interface EnemyBarIndicator {
  id: number;
  x: number;
  y: number;
  hpPct: number;
  posturePct: number;
  staggered: boolean;
  disarmed: boolean;
  type: EnemyType;
}

export interface HudSnapshot {
  screen: GameScreen;
  hp: number;
  maxHp: number;
  hpGhost: number;
  stamina: number;
  maxStamina: number;
  posture: number;
  maxPosture: number;
  isGuarding: boolean;
  isCrouching: boolean;
  isSliding: boolean;
  inCover: boolean;
  listenMode: boolean;
  flashlightOn: boolean;
  isExecuting: boolean;
  buildMode: boolean;
  buildPiece: BuildPieceId;
  buildValid: boolean;
  inTunnel: boolean;
  inElectricHazard: boolean;
  onMonserrate: boolean;
  parkourAction: ParkourAction;
  stealthLevel: number; // 0 hidden, 1 caution, 2 detected
  isAiming: boolean;
  isSprinting: boolean;
  isVaulting: boolean;
  inToxicZone: boolean;
  inSmokeCloud: boolean;
  rainIntensity: number;
  lightningFlash: number;
  timeOfDayLabel: string;
  timeOfDayPhase: TimeOfDayPhase;
  weapon: WeaponId;
  loadout: Loadout;
  /** Solo se cambian armas junto al banco del refugio. */
  atArmory: boolean;
  /** Dónde se está para mejorar: en el refugio se hace todo; en una mesa, lo de las armas y las habilidades. */
  workbench: 'refugio' | 'mesa' | null;
  benchesMinimap: Array<{ x: number; z: number }>;
  meleeComboStep: number;
  meleeLevel: number;
  activeMeleeDurability: number;
  parryActive: boolean;
  skillPoints: number;
  unlockedSkills: SkillId[];
  radioMission: RadioMissionState;
  radioMissionsDone: number;
  ally: AllyHudState;
  bossBar: { name: string; hpPct: number; posturePct: number } | null;
  difficulty: DifficultyId;
  hasSavedGame: boolean;
  bleeding: number;
  grabState: { enemyName: string; progress: number; timeLeft: number } | null;
  isReloading: boolean;
  /** Separación de la mira en píxeles. */
  reticleGap: number;
  aimBlocked: boolean;
  needsMouseLock: boolean;
  mouseSensitivity: number;
  /** Marca del mando en uso, para nombrar sus botones. */
  pad: 'xbox' | 'sony' | null;
  /** null: este aparato no vibra. */
  vibration: boolean | null;
  /** Nivel de imagen en uso y el que se eligió. */
  quality: import('./quality').QualityLevel;
  /** Carga de personajes y sombreadores, de 0 a 1. */
  ready: number;
  qualityChoice: import('./quality').QualityChoice;
  onZipline: boolean;
  inFloodedPark: boolean;
  foundNotes: string[];
  /** Prendas mejoradas ya encontradas. */
  foundGarments: GarmentId[];
  dynamicEvent: DynamicEventState | null;
  inventory: Inventory;
  shelter: ShelterState;
  wave: number;
  /** 0 cuando las oleadas no tienen fin. */
  maxWaves: number;
  mode: GameMode;
  /** El final que se está viendo. */
  ending: 'rescate' | 'barrio' | null;
  phase: WavePhase;
  phaseTimer: number;
  enemiesRemaining: number;
  kills: number;
  score: number;
  bestScore: number;
  bestWave: number;
  victory: boolean;
  zoneName: string;
  /** El refugio está en este barrio: aquí corre el reloj de la horda. */
  hasShelter: boolean;
  /** Lo siguiente por hacer: `angle` en grados desde el centro de la pantalla, hacia la derecha. */
  goal: { x: number; z: number; label: string; kind: 'encargo' | 'pista' | 'mision' | 'auxilio' | 'mesa'; dist: number; angle: number } | null;
  /** Otra cosa pendiente cerca, aparte de la historia. */
  side: HudSnapshot['goal'];
  /** Los demás lugares de la historia en este barrio, para el mapa. */
  storyMinimap: Array<{ x: number; z: number }>;
  /** Lo que alguien está diciendo. */
  talk: { name: string; text: string } | null;
  /** Marcas de encargos y misiones (ver survivors.ts). */
  done: string[];
  passagesMinimap: Array<{ x: number; z: number }>;
  /** Qué se juega en esta oleada, o en la que viene. */
  objective: string | null;
  /** Paso de los primeros minutos guiados. */
  guide: { n: number; of: number; title: string; how: GuideStep['how'] } | null;
  canGuide: boolean;
  contextPrompt: string | null;
  statusBanner: string | null;
  damageFlash: number;
  hitMarker: number;
  hitMarkerCrit: boolean;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  enemiesMinimap: Array<{ x: number; z: number; type: EnemyType; alert: number }>;
  lootMinimap: Array<{ x: number; z: number; rare?: boolean }>;
  floatingCallouts: FloatingCallout[];
  enemyBars: EnemyBarIndicator[];
  /** Sala abierta o a la que se entró; null si se juega a solas. */
  room: import('./net/room').RoomState | null;
  /** El otro jugador, si ya está. `x`, `y`: dónde se ve, en % de la pantalla; `edge`, si quedó por fuera. */
  mate: { name: string; hp: number; maxHp: number; down: number; away: boolean; inside: boolean; dist: number; x: number; y: number; edge: boolean; mapX: number; mapZ: number } | null;
  /** Segundos que quedan en el piso esperando ayuda. */
  down: number;
  /** Lo señalado por cualquiera de los dos. */
  points: Array<{ id: number; x: number; y: number; edge: boolean; label: string; dist: number; mine: boolean }>;
  muted: boolean;
  cameraHint: string;
}

export type DistrictId = 'centro' | 'chapinero' | 'monserrate' | 'bolivar';

export interface StoryNoteDef {
  /** Sin barrio: el centro. */
  district?: DistrictId;
  id: string;
  title: string;
  author: string;
  zone: string;
  date: string;
  text: string;
  x: number;
  z: number;
  y?: number;
}

export interface ZiplineDef {
  district?: DistrictId;
  id: string;
  label: string;
  startX: number;
  startY: number;
  startZ: number;
  endX: number;
  endY: number;
  endZ: number;
  /** Cabina de teleférico: por dónde la sostienen las torres, como [z, altura del piso]. */
  cabin?: {
    /** Par de cabinas que comparten la subida y la bajada. */
    rope: string;
    towers: Array<[number, number]>;
    seconds: number;
    /** Puntos de la misión del barrio que hay que activar para que se mueva. */
    needs?: number[];
  };
}

/** `timer` en 0: no se muestra cuenta atrás. */
export interface DynamicEventState {
  kind: 'flare' | 'ambush' | StreetKind;
  /** La horda espera mientras dura. */
  waits?: boolean;
  label: string;
  x: number;
  z: number;
  timer: number;
}

export interface SaveGameSnapshot {
  version: number;
  savedAt: number;
  difficulty: DifficultyId;
  hp: number;
  wave: number;
  kills: number;
  score: number;
  inventory: Inventory;
  shelter: ShelterState;
  weapon: WeaponId;
  /** Falta en partidas guardadas antes de los tres espacios. */
  loadout?: Loadout;
  skillPoints: number;
  unlockedSkills: SkillId[];
  foundNotes: string[];
  radioMissionIndex: number;
  radioMissionsDone: number;
  collectedLootIds: string[];
  /** Falta en partidas guardadas cuando solo existía el centro. */
  district?: DistrictId;
  playerX: number;
  playerZ: number;
  playerY: number;
  cycleProgress: number;
  allyMode?: 'follow' | 'guard';
}

export type CarModel = 'i10' | 'logan' | 'micruss' | 'camion' | 'moto' | 'bus' | 'dual';

export interface BoxObstacle {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  y?: number;
  kind:
    | 'wall'
    | 'barrier'
    | 'crate'
    | 'bus'
    | 'taxi'
    | 'building'
    | 'shelter_gate'
    | 'workbench'
    | 'wardrobe'
    | 'barricade'
    | 'terrace'
    | 'pillar';
  vaultable?: boolean;
  climbable?: boolean;
  /** Piso en el que se asienta algo macizo desde cero: de ahí para abajo queda dentro de la ladera y no se dibuja. */
  foot?: number;
  color?: string;
  /** Modelo que lo dibuja, hacia dónde mira en cuartos de vuelta y su pintura (sin color, taxi). */
  car?: { model: CarModel; turn: number; color?: string };
  /** Franja de vidrio, de una altura a otra: deja pasar las balas, no los cuerpos. */
  glass?: [number, number];
}

export interface InteractiveDoorDef {
  id: string;
  hingeX: number;
  hingeZ: number;
  w: number;
  d: number;
  h: number;
  orientation: 'ns' | 'ew'; // ns = doorway spans Z axis, ew = spans X axis
  openDir: 1 | -1;
  label: string;
}

export interface ElectricHazard {
  id: string;
  x: number;
  z: number;
  radius: number;
  poleX: number;
  poleZ: number;
}

export interface ToxicZone {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface InteriorFloorDef {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  y: number;
  color: number;
  ceilingY?: number;
  isTunnel?: boolean;
  label: string;
}
