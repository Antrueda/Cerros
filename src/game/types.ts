export type GameScreen = 'title' | 'creator' | 'playing' | 'paused' | 'crafting' | 'skills' | 'journal' | 'gameover';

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

export interface CharacterProfile {
  name: string;
  sex: CharacterSex;
  ageGroup: AgeGroup;
  ethnicity: CharacterEthnicity;
  skinTone: string;
  eyeColor: string;
  hairStyle: HairStyle;
  hairColor: string;
}

export type WeaponId = 'machete' | 'varilla' | 'bat' | 'hacha' | 'pistol' | 'shotgun' | 'bow' | 'ballesta';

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
  | 'floodlight_upgrade';

export interface CraftingRecipe {
  id: RecipeId;
  name: string;
  description: string;
  category: 'supervivencia' | 'armas' | 'accesorios' | 'refugio';
  cost: Partial<Record<ResourceId, number>>;
}

export type EnemyType = 'errante' | 'chasqueador' | 'bruto' | 'saqueador' | 'jefe';

export type EnemyAIState = 'patrol' | 'investigate' | 'chase' | 'windup' | 'attack' | 'recover' | 'stagger' | 'dead';

export type WavePhase = 'explore' | 'warning' | 'horde';

export type TimeOfDayPhase = 'atardecer' | 'anochecer' | 'noche' | 'amanecer';

export interface ShelterState {
  integrity: number;
  maxIntegrity: number;
  barricadeLevel: number;
  turretBuilt: boolean;
  floodlightLevel: number;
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
  onZipline: boolean;
  inFloodedPark: boolean;
  foundNotes: string[];
  dynamicEvent: DynamicEventState | null;
  inventory: Inventory;
  shelter: ShelterState;
  wave: number;
  maxWaves: number;
  phase: WavePhase;
  phaseTimer: number;
  enemiesRemaining: number;
  kills: number;
  score: number;
  bestScore: number;
  bestWave: number;
  victory: boolean;
  zoneName: string;
  contextPrompt: string | null;
  statusBanner: string | null;
  damageFlash: number;
  hitMarker: number;
  hitMarkerCrit: boolean;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  enemiesMinimap: Array<{ x: number; z: number; type: EnemyType; alert: number }>;
  lootMinimap: Array<{ x: number; z: number }>;
  floatingCallouts: FloatingCallout[];
  enemyBars: EnemyBarIndicator[];
  muted: boolean;
  cameraHint: string;
}

export interface StoryNoteDef {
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
  id: string;
  label: string;
  startX: number;
  startY: number;
  startZ: number;
  endX: number;
  endY: number;
  endZ: number;
}

export interface DynamicEventState {
  kind: 'flare' | 'ambush';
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
  skillPoints: number;
  unlockedSkills: SkillId[];
  foundNotes: string[];
  radioMissionIndex: number;
  radioMissionsDone: number;
  collectedLootIds: string[];
  playerX: number;
  playerZ: number;
  playerY: number;
  cycleProgress: number;
}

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
    | 'barricade'
    | 'terrace'
    | 'pillar';
  vaultable?: boolean;
  climbable?: boolean;
  color?: string;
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
