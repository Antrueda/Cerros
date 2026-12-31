import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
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
import {
  AGE_MODIFIERS,
  acquireAttackToken,
  applyCraftRecipe,
  canExecuteEnemy,
  canStealthTakedown,
  computeBleedingTick,
  computeDetectionRate,
  computeFlankTarget,
  computeRangedDamage,
  createInitialInventory,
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
  getZoneName,
  isMeleeWeapon,
  isValidBuildPlacement,
  repairMeleeDurability,
  resolveCircleAABB,
  shouldDisarmOnHit,
  SKILL_TREE,
  STORY_NOTES,
  WEAPON_META,
  ZIPLINES,
} from './rules';
import { createProceduralTextures, type ProceduralTexturePack } from './textures';
import type {
  BoxObstacle,
  BuildPieceId,
  CharacterProfile,
  DifficultyId,
  DynamicEventState,
  EnemyAIState,
  EnemyBarIndicator,
  EnemyType,
  FloatingCallout,
  GameScreen,
  HudSnapshot,
  Inventory,
  ParkourAction,
  RadioMissionState,
  RecipeId,
  ResourceId,
  SaveGameSnapshot,
  ShelterState,
  SkillId,
  TimeOfDayPhase,
  WavePhase,
  WeaponId,
  ZiplineDef,
} from './types';
import {
  ELECTRIC_HAZARDS,
  ENEMY_SPAWN_POINTS,
  FLOODED_PARK_BOUNDS,
  INTERACTIVE_DOORS,
  LOOT_SEEDS,
  MONSERRATE_SUMMIT,
  SHELTER_GATE,
  TOXIC_ZONES,
  TUNNEL_BOUNDS,
  WORKBENCH_POS,
  WORLD_OBSTACLES,
} from './worldData';
import { buildBogotaWorld, type BuiltWorld } from './worldBuilder';

const STORAGE_BEST_KEY = 'cerros_ceniza_best_v1';
const STORAGE_SKILLS_KEY = 'cerros_ceniza_skills_v1';
const STORAGE_SAVE_KEY = 'cerros_ceniza_save_v1';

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

interface EnemyEntity {
  id: number;
  type: EnemyType;
  rig: EnemyRig;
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
  fromWave: boolean;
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
  kind: 'molotov' | 'brick' | 'bottle' | 'smoke' | 'spore';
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
const _v3b = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _colDuskSky = new THREE.Color('#666257');
const _colNightSky = new THREE.Color('#182029');
const _colDawnSky = new THREE.Color('#7a6c5d');
const _colSkyTmp = new THREE.Color();

export class CerrosGameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTexturePack;
  private world: BuiltWorld;
  private playerRig: CharacterRig;
  private isSoftwareGl: boolean;

  // Dynamic lighting & atmosphere
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private flashlight: THREE.SpotLight;
  private flashlightTarget: THREE.Object3D;
  private flashlightCone: THREE.Mesh;
  private rainLines: THREE.LineSegments;
  private rainPositions: Float32Array;
  private readonly rainDropCount = 340;
  private dayCycle = 0.08;
  private timeOfDayPhase: TimeOfDayPhase = 'atardecer';
  private timeOfDayLabel = 'Atardecer ceniza';
  private rainIntensity = 0.18;
  private flashlightOn = true;

  // Melee slash trail visual arc & Build Mode ghost preview
  private slashArcMesh: THREE.Mesh;
  private slashArcTimer = 0;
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
  private weapon: WeaponId = 'machete';

  // Player physics & combat state
  private px = 0;
  private pz = 16.6;
  private py = 0;
  private vy = 0;
  private floorY = 0;
  private pYaw = Math.PI;
  private camYaw = 0;
  private camPitch = 0.22;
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

  // Slide, Vault / Ledge Climb, Dodge, Execution
  private slideTimer = 0;
  private slideDir = { x: 0, z: -1 };
  private vaultTimer = 0;
  private vaultDur = 0.36;
  private vaultStart = { x: 0, y: 0, z: 0 };
  private vaultEnd = { x: 0, y: 0, z: 0 };
  private vaultPeakY = 1.5;

  private dodgeTimer = 0;
  private dodgeCooldown = 0;
  private dodgeDir = { x: 0, z: -1 };

  private wallRunTimer = 0;
  private wallRunSide: -1 | 1 = 1;
  private rollTimer = 0;
  private airPeakY = 0;

  private execTimer = 0;
  private execTarget: EnemyEntity | null = null;

  // Melee / Parry / Action states
  private attackCooldown = 0;
  private meleeAnimTimer = 0;
  private meleeAnimDur = 0.32;
  private meleeComboStep = 0;
  private meleeComboReset = 0;
  private parryTimer = 0;
  private parryCooldown = 0;
  private hitstopTimer = 0;
  private trauma = 0;
  private damageFlash = 0;
  private hitMarker = 0;
  private hitMarkerCrit = false;
  private squashY = 1;

  // Wave & Progression
  private wave = 1;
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
  private activeObstacles: BoxObstacle[] = [...WORLD_OBSTACLES];
  private muzzleFlashMesh: THREE.Mesh;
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
  private allyRig!: AllyRig;
  private allyX = -2.2;
  private allyY = 0;
  private allyZ = 15.8;
  private allyYaw = Math.PI;
  private allyHp = 100;
  private readonly allyMaxHp = 100;
  private allyMode: 'follow' | 'guard' = 'follow';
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
  private ziplineT = 0;
  private foundNotes: string[] = [];
  private noteMeshes: Map<string, THREE.Group> = new Map();
  private dynamicEvent: DynamicEventState | null = null;
  private dynamicEventTimer = 22;
  private dynamicEventMesh: THREE.Group | null = null;
  private activeBossName = 'Coloso de Monserrate';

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

  constructor(
    container: HTMLElement,
    initialProfile: CharacterProfile,
    onHudUpdate: (snap: HudSnapshot) => void,
    autostart: boolean
  ) {
    this.container = container;
    this.profile = { ...initialProfile };
    this.onHudUpdate = onHudUpdate;

    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_BEST_KEY) || '{}');
      if (typeof saved.bestScore === 'number') this.bestScore = saved.bestScore;
      if (typeof saved.bestWave === 'number') this.bestWave = saved.bestWave;
      const saveRaw = localStorage.getItem(STORAGE_SAVE_KEY);
      if (saveRaw) {
        const parsed = JSON.parse(saveRaw) as Partial<SaveGameSnapshot>;
        this.hasSavedGame = Boolean(parsed && parsed.version === 1);
      }
    } catch {
      // ignore
    }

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
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.dataset.testid = 'game-canvas';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#5a5b54');
    this.scene.fog = new THREE.FogExp2('#636056', 0.0108);

    this.camera = new THREE.PerspectiveCamera(
      56,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.2,
      220
    );

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.hemiLight = new THREE.HemisphereLight(0x9fb0ba, 0x453b2f, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffdfb0, 1.9);
    this.sunLight.position.set(28, 42, -16);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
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
      new THREE.MeshBasicMaterial({ color: 0xffe8b8, transparent: true, opacity: 0.045, side: THREE.DoubleSide, depthWrite: false })
    );
    this.flashlightCone.rotation.x = Math.PI / 2;
    this.scene.add(this.flashlightCone);

    // Build textures & Bogotá world
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.world = buildBogotaWorld(this.textures);
    this.scene.add(this.world.group);

    // Build player character
    this.playerRig = buildPlayerCharacter(this.profile, this.textures.contactShadowMap);
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.pYaw;
    this.scene.add(this.playerRig.root);

    // Build AI survivor companion Mateo
    this.allyRig = buildAllyMesh(this.textures.contactShadowMap);
    this.allyRig.root.position.set(this.allyX, this.allyY, this.allyZ);
    this.allyRig.root.rotation.y = this.allyYaw;
    this.scene.add(this.allyRig.root);

    // Load persisted unlocked skills if present
    try {
      const savedSkills = localStorage.getItem(STORAGE_SKILLS_KEY);
      if (savedSkills) {
        const parsed = JSON.parse(savedSkills);
        if (Array.isArray(parsed.unlockedSkills)) this.unlockedSkills = parsed.unlockedSkills;
        if (typeof parsed.skillPoints === 'number') this.skillPoints = parsed.skillPoints;
      }
    } catch {
      // ignore storage errors
    }

    // Melee Slash Trail Arc
    this.slashArcMesh = new THREE.Mesh(
      new THREE.RingGeometry(1.38, 1.88, 24, 1, -Math.PI * 0.42, Math.PI * 0.84),
      new THREE.MeshBasicMaterial({
        color: 0xffd27a,
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.slashArcMesh.rotation.x = -Math.PI / 2;
    this.slashArcMesh.visible = false;
    this.scene.add(this.slashArcMesh);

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
    this.muzzleFlashMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshBasicMaterial({ color: 0xffd27a })
    );
    this.muzzleFlashMesh.visible = false;
    this.scene.add(this.muzzleFlashMesh);

    const tGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    this.tracerLine = new THREE.Line(
      tGeo,
      new THREE.LineBasicMaterial({ color: 0xffe4a8, transparent: true, opacity: 0.9 })
    );
    this.tracerLine.visible = false;
    this.scene.add(this.tracerLine);

    // Zero-GC Instanced Particle Pool
    const pGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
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

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);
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
    this.listenMode = false;
  };

  private handleVisibility = () => {
    if (document.hidden) this.handleBlur();
  };

  private handleContextMenu = (e: MouseEvent) => e.preventDefault();
  private handleContextLost = (e: Event) => e.preventDefault();

  private handleMouseDown = (e: MouseEvent) => {
    gameAudio.unlock();
    if (this.screen !== 'playing') return;
    if (e.button === 0) {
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
    const dx = document.pointerLockElement === this.renderer.domElement ? e.movementX : this.isDraggingLook ? e.clientX - this.lastPointerX : 0;
    const dy = document.pointerLockElement === this.renderer.domElement ? e.movementY : this.isDraggingLook ? e.clientY - this.lastPointerY : 0;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    if (dx !== 0 || dy !== 0) {
      this.camYaw -= dx * 0.0048;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0036, 0.14, 0.85);
    }
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    gameAudio.unlock();
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) {
      if (this.screen === 'playing' || this.screen === 'crafting' || this.screen === 'title') {
        e.preventDefault();
      }
    }

    if (this.screen === 'title' && (code === 'Enter' || code === 'Space')) {
      this.startGame();
      return;
    }

    if (code === 'KeyM') {
      gameAudio.setMuted(!gameAudio.isMuted());
      this.emitHud();
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.buildMode) {
        this.buildMode = false;
        this.buildGhost.visible = false;
        this.emitHud();
        return;
      }
      if (this.screen === 'playing') this.setScreen('paused');
      else if (this.screen === 'crafting' || this.screen === 'skills' || this.screen === 'journal') {
        this.setScreen('playing');
      } else if (this.screen === 'paused') this.setScreen('playing');
      return;
    }

    if (code === 'Tab') {
      if (this.screen === 'playing') this.setScreen('crafting');
      else if (this.screen === 'crafting' || this.screen === 'skills' || this.screen === 'journal') {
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
      this.selectWeapon('machete');
    } else if (code === 'Digit2') {
      this.selectWeapon('varilla');
    } else if (code === 'Digit3') {
      this.selectWeapon('bat');
    } else if (code === 'Digit4') {
      this.selectWeapon('pistol');
    } else if (code === 'Digit5') {
      this.selectWeapon('shotgun');
    } else if (code === 'Digit6') {
      this.selectWeapon('bow');
    } else if (code === 'Digit7') {
      this.selectWeapon('hacha');
    } else if (code === 'Digit8') {
      this.selectWeapon('ballesta');
    } else if (code === 'Space') {
      this.jumpBuffer = 0.14;
    } else if (code === 'KeyQ') {
      this.tryDodge();
    } else if (code === 'KeyR') {
      this.isGuarding = true;
      this.tryParry();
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
    } else if (code === 'KeyK') {
      this.toggleAllyMode();
    } else if (code === 'KeyV') {
      this.placeTrap();
    } else if (code === 'KeyN' && this.phase === 'explore') {
      this.triggerHordeWave();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === 'KeyR' && !this.mouseDownRight) {
      this.isGuarding = false;
    }
  };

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
      localStorage.setItem(
        STORAGE_SKILLS_KEY,
        JSON.stringify({ unlockedSkills: this.unlockedSkills, skillPoints: this.skillPoints })
      );
    } catch {
      // ignore
    }
    gameAudio.skillUnlock();
    this.showBanner(`Habilidad desbloqueada: ${def.name}`);
    this.emitHud();
    return `Desbloqueada: ${def.name}`;
  }

  public toggleAllyMode() {
    this.allyMode = this.allyMode === 'follow' ? 'guard' : 'follow';
    this.setAllyCallout(this.allyMode === 'follow' ? '¡Voy contigo!' : 'Cubriendo el portón.');
    gameAudio.radioChime();
    this.showBanner(this.allyMode === 'follow' ? 'Mateo: Siguiéndote' : 'Mateo: Defendiendo el refugio');
    this.emitHud();
  }

  public repairActiveMelee() {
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

  public setVirtualMove(x: number, y: number) {
    this.virtualMoveX = Math.max(-1, Math.min(1, x));
    this.virtualMoveY = Math.max(-1, Math.min(1, y));
  }

  public addVirtualLook(dx: number, dy: number) {
    this.camYaw -= dx * 0.0065;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0045, 0.14, 0.85);
  }

  public triggerMobileAction(action: 'attack' | 'dodge' | 'crouch' | 'jump' | 'interact' | 'repair' | 'smoke' | 'bottle') {
    gameAudio.unlock();
    if (this.screen !== 'playing') return;
    if (action === 'attack') this.tryPrimaryAttack();
    else if (action === 'dodge') this.tryDodge();
    else if (action === 'crouch') {
      this.isCrouching = !this.isCrouching;
      this.emitHud();
    } else if (action === 'jump') this.jumpBuffer = 0.14;
    else if (action === 'interact') this.tryInteract();
    else if (action === 'repair') this.repairActiveMelee();
    else if (action === 'smoke') this.throwProjectile('smoke');
    else if (action === 'bottle') this.throwProjectile('bottle');
  }

  private setAllyCallout(text: string) {
    this.allyCallout = text;
    this.allyCalloutTimer = 3.2;
  }

  private advanceRadioMission(missionId: string, amount = 1) {
    if (this.radioMission.completed || this.radioMission.id !== missionId) return;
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
        this.showBanner('Sin kits de barricada · Fabrica en [Tab]');
        return;
      }
      this.inventory.barricadeKits -= 1;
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
      gameAudio.placeBuild();
      this.spawnBurst(x, y + 0.45, z, 0xd9a63b, 10, 2.8);
      this.showBanner('Barricada móvil desplegada');
    } else if (this.buildPiece === 'trap') {
      this.placeTrapAt(x, y, z);
    } else if (this.buildPiece === 'turret') {
      if (this.inventory.turretKits <= 0) {
        this.showBanner('Sin kits de torreta · Fabrica en [Tab]');
        return;
      }
      this.inventory.turretKits -= 1;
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
      gameAudio.placeBuild();
      this.spawnBurst(x, y + 0.8, z, 0x7ca37a, 12, 3.0);
      this.showBanner('Torreta portátil desplegada');
    }
    this.emitHud();
  }

  private rebuildActiveObstacles() {
    const list: BoxObstacle[] = [...WORLD_OBSTACLES];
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
    this.activeObstacles = list;
  }

  public toggleFlashlight() {
    this.flashlightOn = !this.flashlightOn;
    gameAudio.flashlightClick();
    this.showBanner(this.flashlightOn ? 'Linterna encendida' : 'Linterna apagada');
    this.emitHud();
  }

  public cycleTimeOfDay() {
    this.dayCycle = (this.dayCycle + 0.25) % 1;
    const st = getDayNightState(this.dayCycle);
    this.showBanner(`${st.label}`);
    this.emitHud();
  }

  public updateCharacterProfile(profile: CharacterProfile) {
    this.profile = { ...profile };
    this.scene.remove(this.playerRig.root);
    this.playerRig.dispose();
    this.playerRig = buildPlayerCharacter(this.profile, this.textures.contactShadowMap);
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.pYaw;
    this.syncWeaponVisibility();
    this.scene.add(this.playerRig.root);

    const mods = AGE_MODIFIERS[this.profile.ageGroup];
    this.maxHp = 100 + mods.maxHpBonus;
    this.hp = Math.min(this.hp, this.maxHp);
    this.emitHud();
  }

  public setScreen(screen: GameScreen) {
    this.screen = screen;
    document.body.dataset.state = screen === 'crafting' || screen === 'creator' ? 'paused' : screen;
    if (screen === 'creator') {
      this.px = 0;
      this.pz = 16.6;
      this.py = 0;
      this.pYaw = 0.18;
      this.playerRig.root.position.set(this.px, this.py, this.pz);
      this.playerRig.root.rotation.y = this.pYaw;
    }
    if (screen === 'playing') {
      this.keys.clear();
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
      this.isGuarding = false;
      (document.activeElement as HTMLElement)?.blur?.();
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
    this.trauma = Math.min(1, this.trauma + 0.14);
    gameAudio.grabStruggle();
    if (this.grabProgress >= 1) {
      const e = this.grabEnemy;
      this.grabEnemy = null;
      this.grabProgress = 0;
      this.grabTimer = 0;
      e.state = 'stagger';
      e.stateTimer = 2.0;
      e.posture = e.maxPosture;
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
    if (this.screen === 'title' || this.screen === 'creator' || this.screen === 'gameover') return;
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
        skillPoints: this.skillPoints,
        unlockedSkills: [...this.unlockedSkills],
        foundNotes: [...this.foundNotes],
        radioMissionIndex: this.radioMissionIndex,
        radioMissionsDone: this.radioMissionsDone,
        collectedLootIds: this.lootNodes.filter((l) => l.collected).map((l) => l.id),
        playerX: this.px,
        playerZ: this.pz,
        playerY: this.py,
        cycleProgress: this.dayCycle,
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
      };
      this.shelter = { ...createInitialShelter(), ...(snap.shelter ?? {}) };
      this.wave = Math.max(1, snap.wave ?? 1);
      this.kills = snap.kills ?? 0;
      this.score = snap.score ?? 0;
      this.hp = Math.max(20, Math.min(this.maxHp, snap.hp ?? this.maxHp));
      this.hpGhost = this.hp;
      this.weapon = snap.weapon ?? 'machete';
      this.skillPoints = snap.skillPoints ?? 1;
      this.unlockedSkills = Array.isArray(snap.unlockedSkills) ? [...snap.unlockedSkills] : [];
      this.foundNotes = Array.isArray(snap.foundNotes) ? [...snap.foundNotes] : [];
      this.radioMissionIndex = snap.radioMissionIndex ?? 0;
      this.radioMissionsDone = snap.radioMissionsDone ?? 0;
      this.radioMission = createRadioMission(this.radioMissionIndex);
      this.dayCycle = snap.cycleProgress ?? 0.08;
      this.px = snap.playerX ?? 0;
      this.pz = snap.playerZ ?? 16.6;
      this.py = snap.playerY ?? 0;
      for (const id of snap.collectedLootIds ?? []) {
        const l = this.lootNodes.find((n) => n.id === id);
        if (l) {
          l.collected = true;
          l.mesh.visible = false;
        }
      }
      for (const nid of this.foundNotes) {
        const nm = this.noteMeshes.get(nid);
        if (nm) nm.visible = false;
      }
      if (this.shelter.turretBuilt) this.world.turretGroup.visible = true;
      this.world.floodlight.intensity = 18 + this.shelter.floodlightLevel * 10;
      this.syncWeaponVisibility();
      this.showBanner(`Partida reanudada · Oleada ${this.wave} (${DIFFICULTY_META[this.difficulty].label})`);
      this.emitHud();
    } catch {
      this.startGame();
    }
  }

  public startGame() {
    gameAudio.unlock();
    this.inventory = createInitialInventory();
    this.shelter = createInitialShelter();
    const mods = AGE_MODIFIERS[this.profile.ageGroup];
    this.maxHp = 100 + mods.maxHpBonus;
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
    this.camPitch = 0.22;
    this.camPosCur.set(0.45, 3.6, 22.0);
    this.camLookCur.set(0.2, 1.45, 8.0);
    this.isCrouching = false;
    this.isAiming = false;
    this.isGuarding = false;
    this.listenMode = false;
    this.slideTimer = 0;
    this.execTimer = 0;
    this.execTarget = null;
    this.bleeding = 0;
    this.grabEnemy = null;
    this.grabProgress = 0;
    this.grabTimer = 0;
    this.reloadTimer = 0;
    this.activeZipline = null;
    this.ziplineT = 0;
    this.foundNotes = [];
    if (this.dynamicEventMesh) {
      this.scene.remove(this.dynamicEventMesh);
      this.dynamicEventMesh = null;
    }
    this.dynamicEvent = null;
    this.dynamicEventTimer = 18;
    this.autosaveTimer = 20;
    this.weapon = 'machete';
    this.dayCycle = 0.08;
    this.flashlightOn = true;
    this.syncWeaponVisibility();
    this.wave = 1;
    this.phase = 'explore';
    this.phaseTimer = 32;
    this.kills = 0;
    this.score = 0;
    this.victory = false;
    this.callouts = [];
    this.allyX = -2.2;
    this.allyY = 0;
    this.allyZ = 15.8;
    this.allyHp = this.allyMaxHp;
    this.allyMode = 'follow';
    this.setAllyCallout('Cubro tus espaldas. Pulsa [K] para dar órdenes.');
    this.radioMissionIndex = 0;
    this.radioMission = createRadioMission(0);
    for (const sc of this.smokeClouds) this.scene.remove(sc.group);
    this.smokeClouds = [];
    this.world.turretGroup.visible = false;
    this.world.floodlight.intensity = 18;
    this.clearDynamicEntities();
    this.resetWorldEntities();
    this.showBanner(`Explora Bogotá · Dificultad ${DIFFICULTY_META[this.difficulty].label}`);
    this.setScreen('playing');
    this.saveGameState();
  }

  public selectWeapon(w: WeaponId) {
    this.weapon = w;
    this.isAiming = false;
    this.isGuarding = false;
    this.syncWeaponVisibility();
    this.emitHud();
  }

  public craft(recipeId: RecipeId): string {
    const res = applyCraftRecipe(this.inventory, this.shelter, recipeId);
    this.inventory = res.inventory;
    this.shelter = res.shelter;
    if (res.ok) {
      gameAudio.craft();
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
    if (this.inventory.bandages <= 0 || (this.hp >= this.maxHp && this.bleeding <= 0)) return;
    this.inventory.bandages -= 1;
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

  public triggerHordeWave() {
    if (this.phase === 'horde') return;
    this.phase = 'horde';
    this.phaseTimer = 0;
    // Shift atmosphere dramatically toward night/rain storm on later waves!
    if (this.wave >= 2) this.dayCycle = Math.max(this.dayCycle, 0.56);
    gameAudio.hordeHorn();
    this.spawnWaveEnemies(this.wave);
    this.showBanner(`Oleada ${this.wave}: ¡Defiende el portón del Refugio!`);
    this.emitHud();
  }

  private syncWeaponVisibility() {
    (Object.keys(this.playerRig.weapons) as WeaponId[]).forEach((wid) => {
      this.playerRig.weapons[wid].visible = wid === this.weapon;
    });
    applyWeaponModVisuals(this.playerRig, this.inventory.weaponMods, this.inventory.meleeLevel);
  }

  private showBanner(text: string) {
    this.statusBanner = text;
    this.statusBannerTimer = 3.2;
  }

  private addCallout(x: number, y: number, z: number, text: string, tone: FloatingCallout['tone']) {
    this.callouts.push({ id: this.nextCalloutId++, x, y, z, text, tone, life: 0.95 });
    if (this.callouts.length > 10) this.callouts.shift();
  }

  private clearDynamicEntities() {
    for (const e of this.enemies) this.scene.remove(e.rig.root);
    this.enemies = [];
    for (const l of this.lootNodes) this.scene.remove(l.mesh);
    this.lootNodes = [];
    for (const f of this.fireZones) this.scene.remove(f.mesh);
    this.fireZones = [];
    for (const t of this.traps) this.scene.remove(t.mesh);
    this.traps = [];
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
    for (const seed of LOOT_SEEDS) {
      const sy = seed.y ?? 0;
      const g = new THREE.Group();
      const bag = new THREE.Mesh(
        new THREE.BoxGeometry(seed.rare ? 0.84 : 0.68, seed.rare ? 0.5 : 0.42, seed.rare ? 0.58 : 0.48),
        new THREE.MeshStandardMaterial({
          color: seed.rare ? 0x5c3e26 : 0x7f653f,
          roughness: 0.78,
        })
      );
      bag.position.y = seed.rare ? 0.25 : 0.21;
      bag.castShadow = true;
      const strap = new THREE.Mesh(
        new THREE.BoxGeometry(seed.rare ? 0.86 : 0.7, 0.09, 0.16),
        new THREE.MeshStandardMaterial({
          color: seed.rare ? 0xffd268 : 0xe0a63b,
          emissive: seed.rare ? 0xd98f1a : 0x996b14,
          emissiveIntensity: seed.rare ? 0.95 : 0.55,
        })
      );
      strap.position.y = seed.rare ? 0.51 : 0.43;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.46, seed.rare ? 0.72 : 0.58, 16),
        new THREE.MeshBasicMaterial({
          color: seed.rare ? 0xffdf7a : 0xe5b24c,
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
        mesh: g,
        collected: false,
        items: seed.items,
      });
    }

    // Clear and rebuild Story Note glowing tape recorders in 3D world
    for (const nm of this.noteMeshes.values()) this.scene.remove(nm);
    this.noteMeshes.clear();
    for (const note of STORY_NOTES) {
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
      this.noteMeshes.set(note.id, ng);
    }

    this.spawnEnemy('errante', -5.5, -2.5, false);
    this.spawnEnemy('errante', 7.2, -7.5, false);
    this.spawnEnemy('chasqueador', -19.0, -18.5, false);
    this.spawnEnemy('saqueador', 12.8, -18.5, false);
  }

  private spawnEnemy(type: EnemyType, x: number, z: number, fromWave: boolean) {
    const rig = buildEnemyMesh(type, this.textures.contactShadowMap);
    const diffMeta = DIFFICULTY_META[this.difficulty];
    const bossMeta = type === 'jefe' ? getBossMetaForWave(this.wave) : null;
    if (bossMeta) {
      rig.root.scale.setScalar(bossMeta.scale / 1.85);
      this.activeBossName = bossMeta.name;
    }
    rig.root.position.set(x, 0, z);
    const waveMult = (1 + (this.wave - 1) * 0.14) * diffMeta.enemyHpMult;
    const stats =
      type === 'jefe'
        ? { hp: bossMeta?.hpBase ?? 580, posture: this.wave === 2 ? 150 : 260, speed: this.wave === 2 ? 4.8 : 3.25, dmg: this.wave === 2 ? 28 : 38 }
        : type === 'errante'
          ? { hp: 74, posture: 70, speed: 4.5, dmg: 14 }
          : type === 'chasqueador'
            ? { hp: 115, posture: 95, speed: 5.2, dmg: 24 }
            : type === 'bruto'
              ? { hp: 240, posture: 165, speed: 3.3, dmg: 30 }
              : { hp: 88, posture: 80, speed: 3.9, dmg: 18 };
    if (type === 'jefe') {
      gameAudio.bossRoar();
      this.showBanner(`¡${this.activeBossName.toUpperCase()} ha aparecido!`);
      this.setAllyCallout(`¡Atención, ${this.activeBossName} en zona!`);
    }
    this.scene.add(rig.root);
    this.enemies.push({
      id: this.nextEnemyId++,
      type,
      rig,
      x,
      z,
      y: 0,
      yaw: Math.random() * Math.PI * 2,
      hp: Math.round(stats.hp * waveMult),
      maxHp: Math.round(stats.hp * waveMult),
      posture: stats.posture,
      maxPosture: stats.posture,
      disarmed: false,
      speed: stats.speed,
      damage: stats.dmg,
      state: fromWave ? 'chase' : 'patrol',
      alert: fromWave ? 1 : 0,
      stateTimer: 0,
      attackCooldown: 0.4 + Math.random() * 0.5,
      hitFlash: 0,
      walkPhase: Math.random() * 6,
      patrolX: x,
      patrolZ: z,
      hasToken: false,
      chargeVx: 0,
      chargeVz: 0,
      burnTimer: 0,
      koTimer: 0,
      fromWave,
    });
  }

  private spawnWaveEnemies(wave: number) {
    const comp = getWaveComposition(wave);
    let idx = 0;
    for (const group of comp) {
      for (let i = 0; i < group.count; i++) {
        const pt = ENEMY_SPAWN_POINTS[idx % ENEMY_SPAWN_POINTS.length];
        idx++;
        this.spawnEnemy(
          group.type,
          pt.x + (Math.random() - 0.5) * 4,
          pt.z + (Math.random() - 0.5) * 4,
          true
        );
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

  private tryDodge() {
    if (this.dodgeTimer > 0 || this.dodgeCooldown > 0 || this.vaultTimer > 0 || this.execTimer > 0 || this.stamina < 20) return;
    this.stamina -= 20;
    this.dodgeTimer = 0.28;
    this.dodgeCooldown = 0.52;
    this.isCrouching = false;
    this.slideTimer = 0;
    const { mx, mz } = this.getMoveInputVector();
    if (Math.hypot(mx, mz) > 0.1) {
      this.dodgeDir = { x: mx, z: mz };
      this.pYaw = Math.atan2(mx, mz);
    } else {
      this.dodgeDir = { x: Math.sin(this.pYaw), z: Math.cos(this.pYaw) };
    }
    gameAudio.dodge();
    this.spawnBurst(this.px, this.py + 0.18, this.pz, 0x9c927d, 6, 2.5);
  }

  private tryParry() {
    if (this.parryCooldown > 0) return;
    this.parryTimer = 0.34;
    this.parryCooldown = 0.62;
    gameAudio.meleeSwing(false);
    this.emitHud();
  }

  private tryExecutionOrStealth(): boolean {
    if (this.execTimer > 0) return false;
    // 1. Cinematic Execution on posture-broken / staggered enemy!
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      if (canExecuteEnemy({ playerX: this.px, playerZ: this.pz, enemyX: e.x, enemyZ: e.z, enemyState: e.state })) {
        this.execTarget = e;
        this.execTimer = 0.62;
        this.pYaw = Math.atan2(e.x - this.px, e.z - this.pz);
        gameAudio.execution();
        this.hitstopTimer = 0.08;
        this.trauma = Math.min(1, this.trauma + 0.65);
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
        this.execTarget = e;
        this.execTimer = 0.5;
        this.pYaw = Math.atan2(e.x - this.px, e.z - this.pz);
        gameAudio.stealthKill();
        this.trauma = Math.min(1, this.trauma + 0.48);
        this.addCallout(e.x, e.y + 2.0, e.z, '¡SIGILO!', 'exec');
        this.showBanner('¡Eliminación silenciosa!');
        return true;
      }
    }
    return false;
  }

  private tryInteract() {
    if (this.grabEnemy) {
      this.struggleGrabEscape();
      return;
    }
    if (this.tryExecutionOrStealth()) return;
    // Zipline interaction
    for (const zDef of ZIPLINES) {
      if (Math.hypot(this.px - zDef.startX, this.pz - zDef.startZ) < 2.6 && Math.abs(this.py - zDef.startY) < 1.8) {
        this.activeZipline = zDef;
        this.ziplineT = 0;
        gameAudio.ziplineWhoosh();
        this.showBanner(`Deslizando por ${zDef.label}`);
        this.emitHud();
        return;
      }
    }
    // Dynamic flare supply crate interaction
    if (this.dynamicEvent?.kind === 'flare' && Math.hypot(this.px - this.dynamicEvent.x, this.pz - this.dynamicEvent.z) < 2.8) {
      this.inventory.pistolAmmo += 8;
      this.inventory.shotgunAmmo += 3;
      this.inventory.crossbowBolts += 3;
      this.inventory.sporeBombs += 1;
      this.inventory.bandages += 1;
      this.score += 180;
      if (this.dynamicEventMesh) {
        this.scene.remove(this.dynamicEventMesh);
        this.dynamicEventMesh = null;
      }
      this.dynamicEvent = null;
      gameAudio.pickup();
      this.spawnBurst(this.px, this.py + 0.8, this.pz, 0xff9f38, 16, 4.2);
      this.showBanner('¡Suministro de bengala asegurado! (+Munición, +Esporas, +Venda)');
      this.saveGameState();
      this.emitHud();
      return;
    }
    // Story note / recording tape interaction
    for (const note of STORY_NOTES) {
      if (this.foundNotes.includes(note.id)) continue;
      if (Math.hypot(this.px - note.x, this.pz - note.z) < 2.5 && Math.abs(this.py - (note.y ?? 0)) < 2.0) {
        this.foundNotes.push(note.id);
        const nm = this.noteMeshes.get(note.id);
        if (nm) nm.visible = false;
        this.score += 110;
        this.skillPoints += 1;
        gameAudio.tapePickup();
        this.spawnBurst(note.x, (note.y ?? 0) + 0.5, note.z, 0x7ae3d8, 14, 3.2);
        this.showBanner(`Nota encontrada: «${note.title}» (+1 PH) · Pulsa [J] para leer`);
        this.saveGameState();
        this.emitHud();
        return;
      }
    }
    const nearDoorDef = findNearestDoor(this.px, this.pz, INTERACTIVE_DOORS);
    if (nearDoorDef) {
      const dv = this.world.doorVisuals.find((d) => d.def.id === nearDoorDef.id);
      if (dv) {
        dv.isOpen = !dv.isOpen;
        gameAudio.doorCreak(dv.isOpen);
        this.rebuildActiveObstacles();
        this.showBanner(dv.isOpen ? `${dv.def.label} abierta` : `${dv.def.label} cerrada`);
        this.emitHud();
        return;
      }
    }
    if (Math.hypot(this.px - WORKBENCH_POS.x, this.pz - WORKBENCH_POS.z) < 2.8) {
      this.setScreen('crafting');
      return;
    }
    // Also allow Taller interior workbench!
    if (Math.hypot(this.px - 21.0, this.pz - -3.0) < 2.8) {
      this.setScreen('crafting');
      return;
    }
    for (const l of this.lootNodes) {
      if (l.collected) continue;
      if (Math.hypot(this.px - l.x, this.pz - l.z) < 2.4 && Math.abs(this.py - l.y) < 2.2) {
        l.collected = true;
        l.mesh.visible = false;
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
          this.inventory.pistolAmmo += l.items.pistolAmmo;
          gained.push(`+${l.items.pistolAmmo} 9mm`);
        }
        if (l.items.shotgunAmmo) {
          this.inventory.shotgunAmmo += l.items.shotgunAmmo;
          gained.push(`+${l.items.shotgunAmmo} Cartuchos`);
        }
        if (l.items.arrows) {
          this.inventory.arrows += l.items.arrows;
          gained.push(`+${l.items.arrows} Flechas`);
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
  }

  private disarmRaider(e: EnemyEntity) {
    if (e.disarmed || e.type !== 'saqueador') return;
    e.disarmed = true;
    e.damage = Math.max(8, Math.round(e.damage * 0.55));
    if (e.rig.rifleMesh) e.rig.rifleMesh.visible = false;
    if (e.rig.laserLine) e.rig.laserLine.visible = false;
    this.inventory.pistolAmmo += 3;
    gameAudio.disarm();
    this.addCallout(e.x, e.y + 2.2, e.z, 'DESARMADO', 'disarm');
    this.showBanner('¡Saqueador desarmado! (+3 munición 9mm)');
  }

  private tryPrimaryAttack() {
    if (this.attackCooldown > 0 || this.vaultTimer > 0 || this.dodgeTimer > 0 || this.execTimer > 0) return;
    if (this.isCrouching && this.tryExecutionOrStealth()) return;

    const meta = getEffectiveWeaponStats(this.weapon, this.inventory);
    if (meta.isMelee) {
      if (this.stamina < meta.staminaCost) return;
      this.stamina -= meta.staminaCost;
      this.meleeComboStep = this.meleeComboReset > 0 ? (this.meleeComboStep % 3) + 1 : 1;
      this.meleeComboReset = 0.95;
      this.meleeAnimDur = meta.cooldown;
      this.meleeAnimTimer = this.meleeAnimDur;
      this.attackCooldown = meta.cooldown * 0.9;
      gameAudio.meleeSwing(this.weapon !== 'machete' || this.meleeComboStep === 3);

      // Show dynamic 3D slash trail arc!
      this.slashArcTimer = 0.16;
      this.slashArcMesh.visible = true;
      this.slashArcMesh.position.set(this.px, this.py + 1.15, this.pz);
      this.slashArcMesh.rotation.z = this.pYaw - Math.PI / 2;
      (this.slashArcMesh.material as THREE.MeshBasicMaterial).color.setHex(
        this.meleeComboStep === 3 ? 0xe85a38 : this.weapon === 'varilla' ? 0xd9a84c : 0xf4efe3
      );

      // Forward combat lunge
      const fwdX = Math.sin(this.pYaw);
      const fwdZ = Math.cos(this.pYaw);
      const lunge = resolveCircleAABB(this.px + fwdX * 0.45, this.pz + fwdZ * 0.45, this.py, 0.44, this.activeObstacles);
      this.px = lunge.x;
      this.pz = lunge.z;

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
        e.posture -= calc.postureDamage;
        if (shouldDisarmOnHit(this.weapon, e.type, e.disarmed, false) && Math.random() < 0.65) {
          this.disarmRaider(e);
        }
        this.damageEnemy(e, calc.damage, false, calc.isCrit, `${calc.damage}${calc.isCrit ? '!' : ''}`);

        // Knockback & posture break stagger
        const kb = this.weapon !== 'machete' || this.meleeComboStep === 3 ? 1.55 : 0.72;
        const res = resolveCircleAABB(e.x + (dx / (dist || 1)) * kb, e.z + (dz / (dist || 1)) * kb, e.y, 0.48, this.activeObstacles);
        e.x = res.x;
        e.z = res.z;
        if (e.hp > 0 && e.posture <= 0) {
          e.state = 'stagger';
          e.stateTimer = 1.9;
          e.posture = e.maxPosture;
          this.addCallout(e.x, e.y + 2.35, e.z, 'ATURDIDO [E]', 'parry');
        } else if (e.hp > 0) {
          e.state = 'stagger';
          e.stateTimer = this.weapon === 'machete' ? 0.26 : 0.52;
        }
      }
      if (hitAny) {
        const heavy = this.weapon !== 'machete' || this.meleeComboStep === 3;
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
        if (this.weapon === 'varilla') gameAudio.rebarClang();
        else gameAudio.meleeHit(heavy);
        this.hitstopTimer = heavy ? 0.055 : 0.032;
        this.trauma = Math.min(1, this.trauma + (heavy ? 0.42 : 0.2));
        this.hitMarker = 0.24;
        this.hitMarkerCrit = this.meleeComboStep === 3;
        this.spawnBurst(this.px + fwdX * 1.1, this.py + 1.2, this.pz + fwdZ * 1.1, 0xffd27a, heavy ? 12 : 6, 4.4);
      }
      this.alertByNoise(this.px, this.pz, meta.noiseRadius);
      this.emitHud();
      return;
    }

    // Ranged weapons (includes new tactical ballesta + animated reload!)
    let rangedWeapon: 'pistol' | 'shotgun' | 'bow';
    if (this.weapon === 'pistol') {
      if (this.inventory.pistolAmmo <= 0) {
        this.showBanner('Sin munición 9mm · Fabrica en [Tab]');
        return;
      }
      this.inventory.pistolAmmo -= 1;
      rangedWeapon = 'pistol';
    } else if (this.weapon === 'shotgun') {
      if (this.inventory.shotgunAmmo <= 0) {
        this.showBanner('Sin cartuchos de escopeta hechiza');
        return;
      }
      this.inventory.shotgunAmmo -= 1;
      rangedWeapon = 'shotgun';
    } else if (this.weapon === 'bow') {
      if (this.inventory.arrows <= 0) {
        this.showBanner('Sin flechas · Fabrica en [Tab]');
        return;
      }
      this.inventory.arrows -= 1;
      rangedWeapon = 'bow';
    } else if (this.weapon === 'ballesta') {
      if (this.inventory.crossbowBolts <= 0) {
        this.showBanner('Sin virotes · Fabrica en [Tab]');
        return;
      }
      this.inventory.crossbowBolts -= 1;
      rangedWeapon = 'bow';
    } else {
      return;
    }

    this.attackCooldown = meta.cooldown;
    this.reloadTimer = getWeaponReloadDuration(this.weapon);
    if (this.reloadTimer > 0.35) gameAudio.reloadMechanical();
    if (rangedWeapon === 'pistol' && this.inventory.weaponMods.pistolSilencer) {
      gameAudio.silencedShot();
    } else {
      gameAudio.gunshot(rangedWeapon);
    }
    this.alertByNoise(this.px, this.pz, meta.noiseRadius);
    this.trauma = Math.min(1, this.trauma + (this.weapon === 'shotgun' ? 0.48 : this.weapon === 'ballesta' ? 0.2 : 0.16));

    this.pYaw = this.camYaw + Math.PI;
    const dirX = -Math.sin(this.camYaw);
    const dirZ = -Math.cos(this.camYaw);
    const originX = this.px + dirX * 0.7;
    const originY = this.py + 1.38;
    const originZ = this.pz + dirZ * 0.7;

    if (this.weapon !== 'bow' && this.weapon !== 'ballesta') {
      this.muzzleFlashMesh.position.set(originX, originY, originZ);
      this.muzzleFlashMesh.visible = true;
      this.muzzleFlashTimer = 0.055;
    }

    const pellets = this.weapon === 'shotgun' ? 4 : 1;
    let endX = originX + dirX * meta.range;
    let endZ = originZ + dirZ * meta.range;
    for (let p = 0; p < pellets; p++) {
      const spread = this.weapon === 'shotgun' ? (Math.random() - 0.5) * 0.24 : 0;
      const dx = dirX * Math.cos(spread) - dirZ * Math.sin(spread);
      const dz = dirX * Math.sin(spread) + dirZ * Math.cos(spread);
      let bestE: EnemyEntity | null = null;
      let bestT = meta.range;
      let bestPerp = 99;
      for (const e of this.enemies) {
        if (e.state === 'dead') continue;
        const tx = e.x - originX;
        const tz = e.z - originZ;
        const proj = tx * dx + tz * dz;
        if (proj < 0 || proj > bestT) continue;
        const perp = Math.sqrt(Math.max(0, tx * tx + tz * tz - proj * proj));
        const hitR = e.type === 'jefe' ? 1.45 : e.type === 'bruto' ? 1.1 : 0.85;
        if (perp <= hitR) {
          bestT = proj;
          bestE = e;
          bestPerp = perp;
        }
      }
      if (bestE) {
        const res = computeRangedDamage(this.weapon, bestPerp, this.isAiming, bestE.type, this.inventory, this.unlockedSkills);
        bestE.posture -= res.postureDamage;
        if (res.isHeadshot) {
          gameAudio.headshot();
          this.hitstopTimer = 0.045;
        }
        this.damageEnemy(bestE, res.damage, false, res.isHeadshot, res.isHeadshot ? `CRÍTICO ${res.damage}` : `${res.damage}`);
        if (bestE.posture <= 0 && bestE.state !== 'dead') {
          bestE.state = 'stagger';
          bestE.stateTimer = 1.8;
          bestE.posture = bestE.maxPosture;
        }
        this.hitMarker = 0.24;
        this.hitMarkerCrit = res.isHeadshot;
        endX = originX + dx * bestT;
        endZ = originZ + dz * bestT;
      }
    }

    const pos = this.tracerLine.geometry.attributes.position as THREE.BufferAttribute;
    pos.setXYZ(0, originX, originY, originZ);
    pos.setXYZ(1, endX, originY - 0.12, endZ);
    pos.needsUpdate = true;
    this.tracerLine.visible = true;
    this.tracerTimer = 0.06;
    this.emitHud();
  }

  private throwProjectile(kind: 'molotov' | 'brick' | 'bottle' | 'smoke' | 'spore') {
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
      this.showBanner('Sin granadas de humo · Fabrica en [Tab]');
      return;
    }
    if (kind === 'spore' && this.inventory.sporeBombs <= 0) {
      this.showBanner('Sin bombas de esporas · Fabrica en [Tab]');
      return;
    }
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

    const dirX = -Math.sin(this.camYaw);
    const dirZ = -Math.cos(this.camYaw);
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
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        color,
        emissive: kind === 'molotov' ? 0xff7b1f : kind === 'smoke' ? 0x3a4a54 : kind === 'spore' ? 0x4f7817 : 0x000000,
        emissiveIntensity: kind === 'molotov' ? 0.9 : kind === 'smoke' ? 0.45 : kind === 'spore' ? 0.85 : 0,
      })
    );
    mesh.position.set(this.px, this.py + 1.5, this.pz);
    this.scene.add(mesh);
    this.projectiles.push({
      x: this.px, y: this.py + 1.5, z: this.pz,
      vx: dirX * 14, vy: 5.5, vz: dirZ * 14,
      kind, mesh,
    });
    gameAudio.meleeSwing(false);
    this.emitHud();
  }

  private placeTrap() {
    this.placeTrapAt(this.px, this.py, this.pz);
  }

  private placeTrapAt(x: number, y: number, z: number) {
    if (this.inventory.traps <= 0) {
      this.showBanner('Sin trampas de clavos · Fabrica en [Tab]');
      return;
    }
    this.inventory.traps -= 1;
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
    gameAudio.placeBuild();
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
    const finalDmg = Math.round((isStealth ? amount * 2 : amount) * stealthSkillMult);
    e.hp -= finalDmg;
    e.hitFlash = 0.11;
    e.alert = 1;
    if (e.state === 'patrol' || e.state === 'investigate') e.state = 'chase';
    // Dense blood splatter & spark particles
    this.spawnBurst(
      e.x,
      e.y + 1.25,
      e.z,
      isCrit ? 0xff6e2b : e.type === 'saqueador' ? 0xbd2620 : e.type === 'jefe' ? 0xff8a24 : 0x6f8735,
      isCrit ? 18 : 11,
      4.2
    );
    if (isCrit) {
      this.spawnBurst(e.x, e.y + 1.55, e.z, 0xffe48a, 8, 5.1);
    }
    if (calloutText) {
      this.addCallout(e.x, e.y + 1.9, e.z, calloutText, isCrit ? 'crit' : 'normal');
    }

    if (e.hp <= 0) {
      e.state = 'dead';
      e.hasToken = false;
      e.koTimer = 0.48;
      e.rig.telegraphMesh.visible = false;
      e.rig.listenBeacon.visible = false;
      if (e.rig.laserLine) e.rig.laserLine.visible = false;
      this.kills += 1;
      const pts =
        e.type === 'jefe' ? 850 : e.type === 'bruto' ? 220 : e.type === 'chasqueador' ? 140 : e.type === 'saqueador' ? 130 : 80;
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
      gameAudio.enemyKill();
      if (e.type === 'saqueador') {
        this.inventory.pistolAmmo += 4;
        this.inventory.scrap += 1;
      } else if (Math.random() < 0.42) {
        this.inventory.scrap += 1;
      }
      this.saveBestRecords();
    }
  }

  private alertByNoise(nx: number, nz: number, radius: number) {
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      if (Math.hypot(e.x - nx, e.z - nz) <= radius) {
        e.patrolX = nx;
        e.patrolZ = nz;
        if (e.state === 'patrol') {
          e.state = 'investigate';
          e.alert = Math.max(e.alert, 0.55);
          gameAudio.enemyAlert(e.type);
        }
      }
    }
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count: number, speed: number) {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particleCount;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.7);
      slot.vx = Math.cos(a) * s;
      slot.vy = 1.2 + Math.random() * speed * 0.85;
      slot.vz = Math.sin(a) * s;
      slot.life = 0.25 + Math.random() * 0.35;
      slot.maxLife = slot.life;
      slot.scale = 0.65 + Math.random() * 0.75;
      slot.color.setHex(colorHex);
      this.particleMesh.setColorAt(this.particleCursor, slot.color);
    }
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  private getMoveInputVector() {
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

  private getContextPrompt(): string | null {
    if (this.grabEnemy) {
      return '[Espacio / E] ¡Escapa del agarre!';
    }
    for (const zDef of ZIPLINES) {
      if (Math.hypot(this.px - zDef.startX, this.pz - zDef.startZ) < 2.6 && Math.abs(this.py - zDef.startY) < 1.8) {
        return `[E] Usar ${zDef.label}`;
      }
    }
    if (this.dynamicEvent?.kind === 'flare' && Math.hypot(this.px - this.dynamicEvent.x, this.pz - this.dynamicEvent.z) < 2.8) {
      return '[E] Recoger suministro de bengala';
    }
    for (const note of STORY_NOTES) {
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
    const nearDoorDef = findNearestDoor(this.px, this.pz, INTERACTIVE_DOORS);
    if (nearDoorDef) {
      const dv = this.world.doorVisuals.find((d) => d.def.id === nearDoorDef.id);
      return dv?.isOpen ? `[E] Cerrar ${nearDoorDef.label}` : `[E] Abrir ${nearDoorDef.label}`;
    }
    if (
      Math.hypot(this.px - WORKBENCH_POS.x, this.pz - WORKBENCH_POS.z) < 2.8 ||
      Math.hypot(this.px - 21.0, this.pz - -3.0) < 2.8
    ) {
      return '[E] Banco de armas y defensas';
    }
    for (const l of this.lootNodes) {
      if (!l.collected && Math.hypot(this.px - l.x, this.pz - l.z) < 2.4 && Math.abs(this.py - l.y) < 2.2) {
        return l.rare ? '[E] Abrir alijo raro' : '[E] Saquear suministros';
      }
    }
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
      localStorage.setItem(STORAGE_BEST_KEY, JSON.stringify({ bestScore: this.bestScore, bestWave: this.bestWave }));
    } catch {
      // ignore
    }
  }

  private triggerGameOver(victory: boolean) {
    this.victory = victory;
    this.saveBestRecords();
    this.setScreen('gameover');
  }

  // === Main Simulation Step ===

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.simTime += dt;

    for (let i = 0; i < this.world.foliageSwayers.length; i++) {
      this.world.foliageSwayers[i].rotation.z = Math.sin(this.simTime * 0.9 + i) * 0.035;
    }
    for (const sg of this.world.sporeGroups) {
      sg.rotation.y += dt * 0.14;
    }

    this.updateAtmosphereAndRain(dt);

    if (this.screen === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.stepSimulation(dt);
      }
      this.updateParticles(dt);
      this.updateEffects(dt);
    }

    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.1) {
      this.hudTimer = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = requestAnimationFrame(this.tick);
  };

  private updateAtmosphereAndRain(dt: number) {
    if (this.screen === 'playing') {
      this.dayCycle = (this.dayCycle + dt * 0.0055) % 1;
    }
    const tod = getDayNightState(this.dayCycle);
    this.timeOfDayPhase = tod.phase;
    this.timeOfDayLabel = tod.label;
    this.rainIntensity = THREE.MathUtils.damp(this.rainIntensity, tod.rainTarget, 0.8, dt);

    // Check if player is inside dark underground Estación Subterránea tunnel
    this.inTunnel =
      this.px >= TUNNEL_BOUNDS.minX &&
      this.px <= TUNNEL_BOUNDS.maxX &&
      this.pz >= TUNNEL_BOUNDS.minZ &&
      this.pz <= TUNNEL_BOUNDS.maxZ &&
      this.py < 3.6;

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

    // Flicker tunnel emergency lights
    for (let i = 0; i < this.world.tunnelLights.length; i++) {
      const tl = this.world.tunnelLights[i];
      const pulse = 0.72 + Math.sin(this.simTime * 5.2 + i * 2.1) * 0.28;
      tl.intensity = (Math.sin(this.simTime * 27 + i) > 0.92 ? 1.8 : 8.5) * pulse;
    }

    // Animate downed electrical cable arcs
    for (const ev of this.world.electricVisuals) {
      const sparkOn = Math.sin(this.simTime * 28 + ev.id.length) > -0.25;
      ev.sparkLine.visible = sparkOn;
      ev.glowLight.intensity = sparkOn ? 5.5 + Math.random() * 4 : 1.0;
      if (sparkOn) {
        const attr = ev.sparkLine.geometry.attributes.position as THREE.BufferAttribute;
        const eh = ELECTRIC_HAZARDS.find((h) => h.id === ev.id);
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
    (this.scene.fog as THREE.FogExp2).density = this.inTunnel ? 0.028 : 0.0102 + this.rainIntensity * 0.005;

    const boltBoost = this.lightningFlash * 3.8;
    this.sunLight.intensity = THREE.MathUtils.lerp(1.9, 0.35, effectiveNight) + boltBoost;
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.95, 0.32, effectiveNight) + boltBoost * 0.45;
    this.rimLight.intensity = THREE.MathUtils.lerp(0.55, 0.28, effectiveNight);

    // Wet Bogotá asphalt reflection feel during rain!
    this.world.groundMat.roughness = THREE.MathUtils.lerp(0.92, 0.36, this.rainIntensity);
    this.world.groundMat.metalness = THREE.MathUtils.lerp(0.02, 0.22, this.rainIntensity);

    // Tactical flashlight following player shoulder & camera aim
    const fActive = this.flashlightOn && this.screen === 'playing';
    this.flashlight.visible = fActive;
    this.flashlightCone.visible = fActive && (effectiveNight > 0.22 || this.inTunnel);
    if (fActive) {
      const fx = -Math.sin(this.camYaw);
      const fz = -Math.cos(this.camYaw);
      this.flashlight.position.set(this.px + fx * 0.35, this.py + 1.48, this.pz + fz * 0.35);
      this.flashlightTarget.position.set(this.px + fx * 16, this.py + 0.9 - Math.sin(this.camPitch) * 3.5, this.pz + fz * 16);
      this.flashlight.intensity = 12 + effectiveNight * 40;
      this.flashlightCone.position.set(this.px + fx * 5.2, this.py + 1.25, this.pz + fz * 5.2);
      this.flashlightCone.rotation.y = this.camYaw;
      (this.flashlightCone.material as THREE.MeshBasicMaterial).opacity = 0.025 + effectiveNight * 0.055;
    }

    // Rain falling animation (hidden inside dark tunnel!)
    const rMat = this.rainLines.material as THREE.LineBasicMaterial;
    rMat.opacity = Math.min(0.45, this.rainIntensity * 0.42);
    this.rainLines.visible = this.rainIntensity > 0.08 && !this.inTunnel;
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
      gameAudio.rainTick(this.rainIntensity);
    }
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
    if (this.meleeComboReset > 0) this.meleeComboReset -= dt;
    if (this.parryTimer > 0) this.parryTimer -= dt;
    if (this.parryCooldown > 0) this.parryCooldown -= dt;
    if (this.dodgeCooldown > 0) this.dodgeCooldown -= dt;
    if (this.jumpBuffer > 0) this.jumpBuffer -= dt;
    if (this.slashArcTimer > 0) {
      this.slashArcTimer -= dt;
      if (this.slashArcTimer <= 0) this.slashArcMesh.visible = false;
      else (this.slashArcMesh.material as THREE.MeshBasicMaterial).opacity = (this.slashArcTimer / 0.16) * 0.48;
    }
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
    this.damageFlash = Math.max(0, this.damageFlash - dt * 3.0);
    this.hitMarker = Math.max(0, this.hitMarker - dt * 1.4);
    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 10, dt);

    // Cinematic Execution Finisher Sequence
    if (this.execTimer > 0) {
      this.execTimer -= dt;
      if (this.execTimer <= 0 && this.execTarget && this.execTarget.state !== 'dead') {
        const dmg = this.execTarget.type === 'bruto' ? 160 : 999;
        this.damageEnemy(this.execTarget, dmg, true, true, 'FIN');
        this.execTarget = null;
      }
      this.animatePlayerRig(dt);
      return;
    }

    if (this.rollTimer > 0) {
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
      const res = resolveCircleAABB(this.px + fx * 9.2 * dt, this.pz + fz * 9.2 * dt, this.py, 0.44, this.activeObstacles);
      this.px = res.x;
      this.pz = res.z;
      this.py += 1.65 * dt;
      this.airPeakY = Math.max(this.airPeakY, this.py);
    } else if (this.slideTimer > 0) {
      this.slideTimer -= dt;
      const spd = 9.2 * (this.slideTimer / 0.46 + 0.35);
      const res = resolveCircleAABB(this.px + this.slideDir.x * spd * dt, this.pz + this.slideDir.z * spd * dt, this.py, 0.44, this.activeObstacles);
      this.px = res.x;
      this.pz = res.z;
      this.floorY = res.floorY;
      this.py = Math.max(this.floorY, this.py);
    } else if (this.vaultTimer > 0) {
      this.vaultTimer -= dt;
      const t = 1 - Math.max(0, this.vaultTimer / this.vaultDur);
      this.px = THREE.MathUtils.lerp(this.vaultStart.x, this.vaultEnd.x, t);
      this.pz = THREE.MathUtils.lerp(this.vaultStart.z, this.vaultEnd.z, t);
      const baseH = THREE.MathUtils.lerp(this.vaultStart.y, this.vaultEnd.y, t);
      this.py = baseH + Math.sin(t * Math.PI) * (this.vaultPeakY - Math.max(this.vaultStart.y, this.vaultEnd.y));
      if (this.vaultTimer <= 0) {
        this.py = this.vaultEnd.y;
        this.floorY = this.vaultEnd.y;
        this.airPeakY = this.py;
        this.squashY = 0.8;
        this.spawnBurst(this.px, this.py + 0.08, this.pz, 0x9b927d, 5, 1.8);
      }
    } else if (this.dodgeTimer > 0) {
      this.dodgeTimer -= dt;
      const res = resolveCircleAABB(this.px + this.dodgeDir.x * 11.5 * dt, this.pz + this.dodgeDir.z * 11.5 * dt, this.py, 0.44, this.activeObstacles);
      this.px = res.x;
      this.pz = res.z;
      this.floorY = res.floorY;
    } else {
      const { mx, mz } = this.getMoveInputVector();
      const moving = Math.hypot(mx, mz) > 0.05;
      const wantSprint = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && moving && !this.isCrouching && !this.isAiming && !this.isGuarding && this.stamina > 8;
      this.isSprinting = wantSprint;
      if (wantSprint) this.stamina = Math.max(0, this.stamina - 22 * dt);
      else this.stamina = Math.min(this.maxStamina, this.stamina + 20 * mods.staminaRegenMult * dt);

      const baseSpeed = this.listenMode ? 2.6 : this.isGuarding ? 3.2 : this.isCrouching ? 3.6 : wantSprint ? 8.4 : this.isAiming ? 3.8 : 5.7;
      const speed = baseSpeed * mods.moveSpeedMult;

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
          gameAudio.footstep(this.isCrouching);
          if (wantSprint) this.alertByNoise(this.px, this.pz, 9);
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
        if (vt && this.stamina >= 10) {
          this.jumpBuffer = 0;
          this.stamina -= 10;
          this.vaultDur = (vt.isLedgeClimb ? 0.46 : 0.34) / mods.vaultSpeedMult;
          this.vaultTimer = this.vaultDur;
          this.vaultStart = { x: this.px, y: this.py, z: this.pz };
          this.vaultEnd = { x: vt.targetX, y: vt.landY, z: vt.targetZ };
          this.vaultPeakY = vt.peakY;
          this.squashY = 1.15;
          gameAudio.vault();
        } else if (wr && (wantSprint || !this.grounded) && this.stamina >= 12) {
          this.jumpBuffer = 0;
          this.stamina -= 12;
          this.wallRunTimer = 0.38;
          this.wallRunSide = wr.side;
          this.grounded = false;
          this.vy = 5.4;
          gameAudio.wallRun();
          this.addCallout(this.px, this.py + 2.0, this.pz, 'IMPULSO MURO', 'parry');
        } else if (this.coyoteTimer > 0) {
          this.jumpBuffer = 0;
          this.coyoteTimer = 0;
          this.grounded = false;
          this.vy = 7.6;
          this.squashY = 1.16;
        }
      }

      this.vy -= 21 * dt;
      this.py += this.vy * dt;
      if (this.py <= this.floorY) {
        const dropH = this.airPeakY - this.floorY;
        if (!this.grounded && dropH >= 2.2) {
          // Automatic hero parkour landing roll off Monserrate / tall roofs!
          this.rollTimer = 0.42;
          gameAudio.landingRoll();
          this.spawnBurst(this.px, this.floorY + 0.1, this.pz, 0x9b927d, 10, 2.5);
          this.addCallout(this.px, this.floorY + 1.8, this.pz, 'RODAR DE CAÍDA', 'normal');
        } else if (!this.grounded && this.vy < -5) {
          this.squashY = 0.82;
        }
        this.py = this.floorY;
        this.airPeakY = this.floorY;
        this.vy = 0;
        this.grounded = true;
      } else {
        this.grounded = false;
      }
    }

    // Smooth step-up when walking onto Monserrate stone terraces
    if (this.grounded && this.py < this.floorY) {
      this.py = THREE.MathUtils.damp(this.py, this.floorY, 18, dt);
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
      this.py < 0.75 &&
      ELECTRIC_HAZARDS.some((eh) => Math.hypot(this.px - eh.x, this.pz - eh.z) < eh.radius);
    if (this.inElectricHazard && this.slideTimer <= 0 && this.electricZapCooldown <= 0) {
      this.electricZapCooldown = 0.65;
      this.hp -= 9;
      this.damageFlash = 0.65;
      this.trauma = Math.min(1, this.trauma + 0.35);
      gameAudio.electricZap();
      this.spawnBurst(this.px, this.py + 0.9, this.pz, 0x62d4ff, 12, 4.0);
      this.addCallout(this.px, this.py + 2.0, this.pz, '¡CHOQUE ELÉCTRICO!', 'disarm');
    }

    const inToxic = TOXIC_ZONES.some((tz) => Math.hypot(this.px - tz.x, this.pz - tz.z) < tz.radius);
    if (inToxic) {
      this.hp -= (this.isCrouching ? 2.5 : 5.5) * dt;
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
    }

    // Active zipline ride between North Rooftop and Refugio Plaza
    if (this.activeZipline) {
      this.ziplineT += dt * 0.62;
      const t = Math.min(1, this.ziplineT);
      const z = this.activeZipline;
      this.px = THREE.MathUtils.lerp(z.startX, z.endX, t);
      this.py = THREE.MathUtils.lerp(z.startY, z.endY, t);
      this.pz = THREE.MathUtils.lerp(z.startZ, z.endZ, t);
      this.pYaw = Math.atan2(z.endX - z.startX, z.endZ - z.startZ);
      this.playerRig.root.position.set(this.px, this.py, this.pz);
      this.playerRig.root.rotation.y = this.pYaw;
      if (t >= 1) {
        this.activeZipline = null;
        this.rollTimer = 0.25;
        gameAudio.landingRoll();
      }
    }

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
    } else if (this.phase === 'explore' && this.dynamicEventTimer <= 0) {
      this.dynamicEventTimer = 38 + Math.random() * 14;
      if (Math.random() < 0.65) {
        const fx = Math.random() < 0.5 ? 2.5 : -7.5;
        const fz = -6.5 - Math.random() * 10;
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
        fg.position.set(fx, 0, fz);
        this.scene.add(fg);
        this.dynamicEventMesh = fg;
        this.dynamicEvent = { kind: 'flare', label: 'Bengala de suministro', x: fx, z: fz, timer: 32 };
        gameAudio.flareLaunch();
        this.showBanner('¡Bengala naranja en la Séptima! Recoge el suministro [E]');
      } else {
        this.spawnEnemy('errante', 10, -8, false);
        this.spawnEnemy('chasqueador', -11, -12, false);
        this.dynamicEvent = { kind: 'ambush', label: 'Emboscada en callejón', x: 0, z: -10, timer: 12 };
        gameAudio.enemyAlert('chasqueador');
        this.showBanner('¡Emboscada! Infectados emergen de las calles');
      }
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

    if (this.phase === 'explore') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) this.triggerHordeWave();
    } else if (this.phase === 'horde') {
      const aliveWave = this.enemies.filter((e) => e.state !== 'dead' && e.fromWave).length;
      if (aliveWave === 0) {
        if (this.wave >= this.maxWaves) {
          this.triggerGameOver(true);
          return;
        }
        this.wave += 1;
        this.phase = 'explore';
        this.phaseTimer = 28;
        this.score += Math.round(200 * DIFFICULTY_META[this.difficulty].scoreMult);
        this.saveGameState();
        this.showBanner(`Oleada superada · Partida guardada (Oleada ${this.wave})`);
        this.emitHud();
      }
    }

    if (this.shelter.turretBuilt) {
      this.turretCooldown -= dt;
      let nearest: EnemyEntity | null = null;
      let bestD = 22;
      for (const e of this.enemies) {
        if (e.state === 'dead') continue;
        const d = Math.hypot(e.x - 3.2, e.z - 12.2);
        if (d < bestD) {
          bestD = d;
          nearest = e;
        }
      }
      if (nearest) {
        this.world.turretHead.rotation.y = Math.atan2(3.2 - nearest.x, 12.2 - nearest.z);
        if (this.turretCooldown <= 0) {
          this.turretCooldown = 0.72;
          const engMult = this.unlockedSkills.includes('eng_shelter') ? 1.35 : 1.0;
          this.damageEnemy(nearest, Math.round(28 * engMult), false);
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
        if (d < bestD) {
          bestD = d;
          nearest = e;
        }
      }
      if (nearest) {
        tur.head.rotation.y = Math.atan2(tur.x - nearest.x, tur.z - nearest.z);
        if (tur.cooldown <= 0) {
          tur.cooldown = 0.85;
          const engMult = this.unlockedSkills.includes('eng_shelter') ? 1.35 : 1.0;
          this.damageEnemy(nearest, Math.round(24 * engMult), false);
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
    if (this.pz <= -49.5 && this.py >= 5.2) this.advanceRadioMission('reach_monserrate', 1);

    this.updateSmokeClouds(dt);
    this.updateAlly(dt);
    this.updateProjectiles(dt);
    this.updateFireZones(dt);
    this.updateTraps();
    this.updateEnemies(dt, inToxic);

    // Adaptive tension soundtrack scaled by combat state & boss presence
    const hasBoss = this.enemies.some((e) => e.state !== 'dead' && e.type === 'jefe');
    const maxAlert = this.enemies.reduce((acc, e) => (e.state !== 'dead' ? Math.max(acc, e.alert) : acc), 0);
    const musicTension = hasBoss ? 1.0 : this.phase === 'horde' ? 0.82 : maxAlert >= 0.99 ? 0.78 : maxAlert >= 0.35 ? 0.45 : 0.1;
    gameAudio.updateMusic(dt, musicTension);

    if (this.hp <= 0 || this.shelter.integrity <= 0) {
      this.hp = Math.max(0, this.hp);
      this.shelter.integrity = Math.max(0, this.shelter.integrity);
      this.triggerGameOver(false);
    }
  }

  private updateSmokeClouds(dt: number) {
    this.inSmokeCloud = false;
    for (let i = this.smokeClouds.length - 1; i >= 0; i--) {
      const sc = this.smokeClouds[i];
      sc.life -= dt;
      if (!sc.isSpore && Math.hypot(this.px - sc.x, this.pz - sc.z) < sc.radius) {
        this.inSmokeCloud = true;
      }
      if (sc.isSpore) {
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

    // Gentle HP recovery near shelter
    if (Math.hypot(this.allyX - SHELTER_GATE.x, this.allyZ - SHELTER_GATE.z) < 10) {
      this.allyHp = Math.min(this.allyMaxHp, this.allyHp + dt * 4);
    }

    const goalX = this.allyMode === 'guard' ? SHELTER_GATE.x - 2.6 : this.px - Math.cos(this.pYaw) * 2.2 - Math.sin(this.pYaw) * 1.4;
    const goalZ = this.allyMode === 'guard' ? SHELTER_GATE.z + 2.2 : this.pz + Math.sin(this.pYaw) * 2.2 - Math.cos(this.pYaw) * 1.4;
    const dxG = goalX - this.allyX;
    const dzG = goalZ - this.allyZ;
    const distG = Math.hypot(dxG, dzG);

    if (distG > 1.2) {
      const spd = distG > 10 ? 7.4 : 4.8;
      const res = resolveCircleAABB(
        this.allyX + (dxG / distG) * spd * dt,
        this.allyZ + (dzG / distG) * spd * dt,
        this.allyY,
        0.44,
        this.activeObstacles
      );
      this.allyX = res.x;
      this.allyZ = res.z;
      this.allyY = THREE.MathUtils.damp(this.allyY, res.floorY, 10, dt);
      this.allyYaw = Math.atan2(dxG, dzG);
      this.allyWalkPhase += dt * 9;
    } else {
      this.allyWalkPhase *= 0.9;
    }

    // Combat support: shoot closest enemy within range
    let nearest: EnemyEntity | null = null;
    let bestD = 20;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const d = Math.hypot(e.x - this.allyX, e.z - this.allyZ);
      if (d < bestD && (e.alert >= 0.9 || this.phase === 'horde')) {
        bestD = d;
        nearest = e;
      }
    }
    if (nearest) {
      this.allyYaw = Math.atan2(nearest.x - this.allyX, nearest.z - this.allyZ);
      if (this.allyCooldown <= 0) {
        this.allyCooldown = 1.25;
        const dmg = this.unlockedSkills.includes('eng_shelter') ? 32 : 24;
        this.damageEnemy(nearest, dmg, false, false, `Mateo ${dmg}`);
        this.allyRig.muzzleFlash.visible = true;
        this.allyMuzzleTimer = 0.08;
        gameAudio.gunshot('pistol');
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
    const sw = Math.sin(this.allyWalkPhase) * 0.48;
    this.allyRig.leftLeg.rotation.x = sw;
    this.allyRig.rightLeg.rotation.x = -sw;
    this.allyRig.leftArm.rotation.x = -0.35 - sw * 0.3;
    this.allyRig.rightArm.rotation.x = nearest ? -1.15 : -0.35 + sw * 0.3;
  }

  private animatePlayerRig(dt: number) {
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
      this.playerRig.rightArm.rotation.z = dir * (-0.95 + arc * 1.9);
      this.playerRig.rightForearm.rotation.x = -0.55;
      this.playerRig.torso.rotation.y = dir * (arc * 0.48);
    } else if (this.reloadTimer > 0) {
      const rWave = Math.sin(this.reloadTimer * 12) * 0.25;
      this.playerRig.rightArm.rotation.x = -0.82 + rWave;
      this.playerRig.rightArm.rotation.z = 0.28;
      this.playerRig.rightForearm.rotation.x = -0.95;
      this.playerRig.leftArm.rotation.x = -0.92 - rWave;
      this.playerRig.leftForearm.rotation.x = -0.95;
      this.playerRig.torso.rotation.y = -0.18;
    } else if (this.parryTimer > 0 || this.isGuarding) {
      this.playerRig.rightArm.rotation.x = -1.25;
      this.playerRig.rightArm.rotation.z = 0.6;
      this.playerRig.rightForearm.rotation.x = -0.95;
      this.playerRig.leftArm.rotation.x = -1.05;
      this.playerRig.leftForearm.rotation.x = -0.85;
    } else if (this.isAiming || !WEAPON_META[this.weapon].isMelee) {
      this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.x, -1.42, 14, dt);
      this.playerRig.rightArm.rotation.z = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.z, 0, 14, dt);
      this.playerRig.rightForearm.rotation.x = THREE.MathUtils.damp(this.playerRig.rightForearm.rotation.x, -0.18, 14, dt);
      this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.x, -1.2, 12, dt);
      this.playerRig.leftForearm.rotation.x = THREE.MathUtils.damp(this.playerRig.leftForearm.rotation.x, -0.52, 12, dt);
      this.playerRig.torso.rotation.y = THREE.MathUtils.damp(this.playerRig.torso.rotation.y, 0, 12, dt);
    } else if (this.inCover) {
      this.playerRig.torso.rotation.y = THREE.MathUtils.damp(this.playerRig.torso.rotation.y, -0.35, 10, dt);
      this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.x, -0.55, 10, dt);
      this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.x, -0.68, 10, dt);
    } else {
      this.playerRig.rightArm.rotation.x = -stride * 0.72;
      this.playerRig.rightArm.rotation.z = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.z, 0.08, 10, dt);
      this.playerRig.rightForearm.rotation.x = THREE.MathUtils.damp(this.playerRig.rightForearm.rotation.x, isMoving ? -0.35 : -0.15, 10, dt);
      this.playerRig.leftArm.rotation.x = stride * 0.72;
      this.playerRig.leftForearm.rotation.x = THREE.MathUtils.damp(this.playerRig.leftForearm.rotation.x, isMoving ? -0.35 : -0.15, 10, dt);
      this.playerRig.torso.rotation.y = THREE.MathUtils.damp(this.playerRig.torso.rotation.y, 0, 10, dt);
    }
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

      if (p.y <= 0.15) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        if (p.kind === 'molotov') {
          gameAudio.molotovBreak();
          this.spawnBurst(p.x, 0.4, p.z, 0xff8a2b, 22, 5.2);
          const fMesh = new THREE.Mesh(
            new THREE.CircleGeometry(3.4, 20),
            new THREE.MeshBasicMaterial({ color: 0xff6e1f, transparent: true, opacity: 0.48, depthWrite: false })
          );
          fMesh.rotation.x = -Math.PI / 2;
          fMesh.position.set(p.x, 0.06, p.z);
          this.scene.add(fMesh);
          this.fireZones.push({ x: p.x, z: p.z, radius: 3.4, life: 6.5, mesh: fMesh });
          this.alertByNoise(p.x, p.z, 18);
        } else if (p.kind === 'bottle') {
          gameAudio.bottleBreak();
          this.spawnBurst(p.x, 0.25, p.z, 0xc9f2d8, 16, 4.2);
          this.alertByNoise(p.x, p.z, 30);
          this.showBanner('Botella rota · ¡Chasqueadores distraídos!');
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
          sg.position.set(p.x, 0, p.z);
          this.scene.add(sg);
          this.smokeClouds.push({
            x: p.x,
            y: 0,
            z: p.z,
            radius: isSpore ? 4.8 : 4.5,
            life: isSpore ? 8.0 : 9.5,
            maxLife: isSpore ? 8.0 : 9.5,
            isSpore,
            group: sg,
          });
          this.showBanner(isSpore ? '¡Nube de esporas desplegada! Enemigos debilitados' : 'Nube de humo desplegada · Sigilo reforzado');
        } else {
          gameAudio.meleeHit(false);
          this.spawnBurst(p.x, 0.25, p.z, 0x9c4d3a, 7, 2.8);
          this.alertByNoise(p.x, p.z, 22);
          this.showBanner('Ladrillo lanzado · Enemigos distraídos');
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
          0.25,
          f.z + (Math.random() - 0.5) * f.radius,
          Math.random() < 0.5 ? 0xffa638 : 0xff4b1f,
          1,
          2.0
        );
      }
      for (const e of this.enemies) {
        if (e.state === 'dead') continue;
        if (Math.hypot(e.x - f.x, e.z - f.z) < f.radius) {
          e.burnTimer = 2.0;
          e.hp -= 22 * dt;
          if (e.hp <= 0) this.damageEnemy(e, 1, false);
        }
      }
      if (f.life <= 0) {
        this.scene.remove(f.mesh);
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
          this.damageEnemy(e, 95, false, true, 'TRAMPA');
          e.state = 'stagger';
          e.stateTimer = 1.4;
          this.spawnBurst(t.x, 0.35, t.z, 0xd4a448, 12, 4.2);
          gameAudio.meleeHit(true);
          break;
        }
      }
    }
  }

  private updateEnemies(dt: number, playerInToxic: boolean) {
    let activeTokens = this.enemies.filter((e) => e.hasToken && e.state !== 'dead').length;
    const isNight = this.timeOfDayPhase === 'noche';

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      if (e.state === 'dead') {
        e.koTimer -= dt;
        e.rig.body.rotation.x = THREE.MathUtils.damp(e.rig.body.rotation.x, -Math.PI / 2, 9, dt);
        e.rig.root.position.y = Math.max(-0.2, e.rig.root.position.y - dt * 0.45);
        if (e.koTimer <= 0) {
          this.scene.remove(e.rig.root);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      // Listen mode x-ray beacon visible through walls!
      e.rig.listenBeacon.visible = this.listenMode && Math.hypot(e.x - this.px, e.z - this.pz) < 32;
      if (e.rig.listenBeacon.visible) {
        e.rig.listenBeacon.scale.setScalar(1 + Math.sin(this.simTime * 5 + e.id) * 0.14);
      }

      if (e.attackCooldown > 0) e.attackCooldown -= dt;
      if (e.burnTimer > 0) {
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
          mat.emissive.setHex(0xffffff);
          mat.emissiveIntensity = 0.85;
        }
      } else {
        for (const m of e.rig.hitMeshes) {
          const mat = m.material as THREE.MeshStandardMaterial;
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      }

      const dxP = this.px - e.x;
      const dzP = this.pz - e.z;
      const distP = Math.hypot(dxP, dzP) || 0.01;
      const dotP = (dxP * Math.sin(e.yaw) + dzP * Math.cos(e.yaw)) / distP;

      if (e.state === 'patrol' || e.state === 'investigate') {
        const rate = computeDetectionRate({
          dist: distP,
          isCrouching: this.isCrouching,
          inCover: this.inCover,
          inToxicFog: playerInToxic,
          inSmoke: this.inSmokeCloud,
          hasStealthSteps: this.unlockedSkills.includes('stealth_steps'),
          enemyType: e.type,
          ageGroup: this.profile.ageGroup,
          dotForward: dotP,
          isNight,
        });
        e.alert = THREE.MathUtils.clamp(e.alert + rate * dt, 0, 1);
        if (e.alert >= 1) {
          e.state = 'chase';
          gameAudio.enemyAlert(e.type);
        }
      }

      const distGate = Math.hypot(e.x - SHELTER_GATE.x, e.z - SHELTER_GATE.z);
      const floodSlow = distGate < 9 ? 1 - 0.1 * this.shelter.floodlightLevel : 1.0;

      if (e.state === 'stagger') {
        e.stateTimer -= dt;
        e.rig.telegraphMesh.visible = false;
        if (e.rig.laserLine) e.rig.laserLine.visible = false;
        if (e.stateTimer <= 0) e.state = 'chase';
      } else if (e.state === 'patrol') {
        e.yaw += dt * 0.25;
      } else if (e.state === 'investigate') {
        const tx = e.patrolX - e.x;
        const tz = e.patrolZ - e.z;
        const td = Math.hypot(tx, tz);
        if (td > 1.2) {
          e.yaw = Math.atan2(tx, tz);
          const res = resolveCircleAABB(e.x + (tx / td) * e.speed * 0.55 * dt, e.z + (tz / td) * e.speed * 0.55 * dt, 0, 0.45, this.activeObstacles);
          e.x = res.x;
          e.z = res.z;
          e.walkPhase += dt * 6;
        } else {
          e.state = 'patrol';
        }
      } else if (e.state === 'windup') {
        e.stateTimer -= dt;
        e.rig.telegraphMesh.visible = true;
        e.rig.telegraphMesh.scale.setScalar(1 + (1 - Math.max(0, e.stateTimer / 0.5)) * 0.35);
        if (e.type === 'saqueador' && !e.disarmed && e.rig.laserLine) {
          e.rig.laserLine.visible = true;
          const pos = e.rig.laserLine.geometry.attributes.position as THREE.BufferAttribute;
          pos.setXYZ(0, 0, 1.35, 0);
          pos.setXYZ(1, 0, 1.35, Math.min(20, distP));
          pos.needsUpdate = true;
        }
        if (e.stateTimer <= 0) {
          e.rig.telegraphMesh.visible = false;
          if (e.rig.laserLine) e.rig.laserLine.visible = false;
          e.state = 'attack';
          e.stateTimer = 0.2;

          if (e.type === 'saqueador' && !e.disarmed) {
            gameAudio.gunshot('raider');
            if (distP < 22 && this.dodgeTimer <= 0 && this.slideTimer <= 0) {
              const dmg = this.inCover ? Math.round(e.damage * 0.3) : e.damage;
              this.applyPlayerDamage(dmg);
            }
          } else if (e.type === 'bruto') {
            e.chargeVx = Math.sin(e.yaw) * 11.5;
            e.chargeVz = Math.cos(e.yaw) * 11.5;
            e.stateTimer = 0.48;
          } else {
            if (distP < 2.25) {
              if (this.parryTimer > 0) {
                gameAudio.parry();
                e.state = 'stagger';
                e.stateTimer = 1.9;
                e.posture = e.maxPosture;
                e.hasToken = false;
                this.stamina = Math.min(this.maxStamina, this.stamina + 25);
                this.hitstopTimer = 0.065;
                this.spawnBurst(this.px, this.py + 1.2, this.pz, 0xffd27a, 14, 4.5);
                this.addCallout(e.x, e.y + 2.2, e.z, 'PARADA!', 'parry');
                this.showBanner('¡Parada perfecta! Pulsa [E] para ejecutar');
                if (shouldDisarmOnHit(this.weapon, e.type, e.disarmed, true)) {
                  this.disarmRaider(e);
                }
              } else if (this.isGuarding && this.posture >= 20) {
                this.posture -= 24;
                gameAudio.guardBlock();
                this.applyPlayerDamage(Math.round(e.damage * 0.28));
              } else if (this.dodgeTimer <= 0) {
                // Clicker grab trigger when unguarded and close!
                if (e.type === 'chasqueador' && !this.grabEnemy && Math.random() < (this.difficulty === 'realista' ? 0.55 : 0.36)) {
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
            } else if (distGate < 2.6 && e.fromWave) {
              this.shelter.integrity = Math.max(0, this.shelter.integrity - 8);
              this.spawnBurst(SHELTER_GATE.x, 1.2, SHELTER_GATE.z, 0xb08a52, 7, 2.5);
            }
          }
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.type === 'bruto') {
          const res = resolveCircleAABB(e.x + e.chargeVx * dt, e.z + e.chargeVz * dt, 0, 0.58, this.activeObstacles);
          e.x = res.x;
          e.z = res.z;
          if (Math.hypot(this.px - e.x, this.pz - e.z) < 1.55 && this.dodgeTimer <= 0) {
            this.applyPlayerDamage(e.damage);
            e.stateTimer = 0;
          }
        }
        if (e.stateTimer <= 0) {
          e.state = 'recover';
          e.stateTimer = 0.45;
          e.attackCooldown = e.type === 'saqueador' ? 1.65 : e.type === 'bruto' ? 1.9 : 1.05;
          e.hasToken = false;
        }
      } else if (e.state === 'recover') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) e.state = 'chase';
      } else if (e.state === 'chase') {
        const targetShelter = e.fromWave && distGate < distP - 2.0 && distP > 8;
        let tx = targetShelter ? SHELTER_GATE.x : this.px;
        let tz = targetShelter ? SHELTER_GATE.z : this.pz;
        // Tactical flanking for human raiders when engaging the player
        if (e.type === 'saqueador' && !e.disarmed && !targetShelter && distP < 17 && distP > 6.5) {
          const flank = computeFlankTarget(e.x, e.z, this.px, this.pz, e.id % 2 === 0 ? 1 : -1, 9.2);
          tx = flank.x;
          tz = flank.z;
        }
        const dx = tx - e.x;
        const dz = tz - e.z;
        const d = Math.hypot(dx, dz) || 1;
        e.yaw = Math.atan2(this.px - e.x, this.pz - e.z);

        const attackRange = e.type === 'saqueador' && !e.disarmed ? 13.5 : e.type === 'bruto' || e.type === 'jefe' ? 6.8 : 1.85;
        if ((e.type === 'saqueador' ? distP : d) > attackRange || (e.type === 'saqueador' && !e.disarmed && this.inSmokeCloud)) {
          const spd = e.speed * floodSlow;
          const res = resolveCircleAABB(e.x + (dx / d) * spd * dt, e.z + (dz / d) * spd * dt, 0, e.type === 'jefe' ? 0.68 : 0.45, this.activeObstacles);
          e.x = res.x;
          e.z = res.z;
          e.walkPhase += dt * (e.type === 'chasqueador' ? 11 : 8);
        } else if (e.attackCooldown <= 0 && (e.hasToken || acquireAttackToken(activeTokens, 3))) {
          if (!e.hasToken) {
            e.hasToken = true;
            activeTokens++;
          }
          e.state = 'windup';
          e.stateTimer = e.type === 'jefe' ? 0.72 : e.type === 'bruto' ? 0.65 : e.type === 'saqueador' && !e.disarmed ? 0.78 : 0.44;
        }
      }

      e.rig.root.position.set(e.x, e.y, e.z);
      e.rig.root.rotation.y = e.yaw;
      const swing = Math.sin(e.walkPhase) * 0.52;
      e.rig.leftLeg.rotation.x = swing;
      e.rig.rightLeg.rotation.x = -swing;
      e.rig.leftArm.rotation.x = e.state === 'windup' ? -1.9 : -0.7 + swing * 0.4;
      e.rig.rightArm.rotation.x = e.state === 'windup' ? -1.9 : -0.7 - swing * 0.4;
    }
  }

  private applyPlayerDamage(dmg: number, causeBleed = false) {
    const scaled = Math.max(1, Math.round(dmg * DIFFICULTY_META[this.difficulty].damageTakenMult));
    this.hp = Math.max(0, this.hp - scaled);
    if (causeBleed && this.bleeding <= 0) {
      this.bleeding = 7.5;
      this.showBanner('¡Herida abierta! Usa Vendaje [H] para detener el sangrado');
    }
    this.damageFlash = 0.75;
    this.trauma = Math.min(1, this.trauma + 0.55);
    this.hitstopTimer = 0.04;
    gameAudio.playerHurt();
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
      _scale.setScalar(s);
      _mat4.compose(_v3, _quat, _scale);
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
    } else if (this.screen === 'creator') {
      this.pYaw = Math.sin(this.simTime * 0.55) * 0.48 + 0.18;
      this.playerRig.root.rotation.y = this.pYaw;
      this.playerRig.root.position.set(this.px, this.py, this.pz);
      _camGoal.set(this.px + 0.78, this.py + 1.24, this.pz + 2.95);
      _lookGoal.set(this.px + 0.58, this.py + 0.98, this.pz);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 43, 6, dt);
    } else {
      // Dynamic cinematic camera zoom for Grab / Execution / Zipline / Listen Mode / Aiming / Sprint!
      const isGrab = Boolean(this.grabEnemy);
      const isZip = Boolean(this.activeZipline);
      const dist = isGrab ? 2.15 : this.execTimer > 0 ? 2.6 : isZip ? 6.2 : this.isAiming ? 3.1 : this.listenMode ? 4.3 : 5.4;
      const shoulder = isGrab ? 0.35 : this.execTimer > 0 ? 0.55 : this.isAiming ? 0.72 : 0.42;
      const camH = isGrab ? 1.65 : this.slideTimer > 0 ? 1.2 : this.isCrouching ? 1.55 : 2.15;

      const sinY = Math.sin(this.camYaw);
      const cosY = Math.cos(this.camYaw);
      _v3.set(this.px + cosY * shoulder, this.py + camH, this.pz - sinY * shoulder);
      _camGoal.set(
        _v3.x + sinY * Math.cos(this.camPitch) * dist,
        _v3.y + Math.sin(this.camPitch) * dist + (this.execTimer > 0 || isGrab ? 0.1 : 0.55),
        _v3.z + cosY * Math.cos(this.camPitch) * dist
      );

      _v3b.subVectors(_camGoal, _v3).normalize();
      _raycaster.set(_v3, _v3b);
      _raycaster.far = dist;
      const hits = _raycaster.intersectObjects(this.world.wallColliders, false);
      if (hits.length > 0 && hits[0].distance < dist) {
        _camGoal.copy(_v3).addScaledVector(_v3b, Math.max(1.1, hits[0].distance - 0.35));
      }

      _lookGoal.set(
        this.px + cosY * (this.isAiming ? 0.65 : 0.2) - sinY * 6,
        this.py + 1.45 - Math.sin(this.camPitch) * 2.2,
        this.pz - sinY * (this.isAiming ? 0.65 : 0.2) - cosY * 6
      );
      this.camera.fov = THREE.MathUtils.damp(
        this.camera.fov,
        isGrab ? 36 : this.execTimer > 0 ? 38 : isZip ? 68 : this.isAiming ? 42 : this.listenMode ? 48 : this.isSprinting ? 63 : 56,
        8,
        dt
      );
    }

    this.camera.updateProjectionMatrix();
    const alpha = 1 - Math.exp(-9.5 * dt);
    this.camPosCur.lerp(_camGoal, alpha);
    this.camLookCur.lerp(_lookGoal, alpha);

    const shake = this.trauma * this.trauma * 0.28;
    const sx = shake > 0.001 ? (Math.random() - 0.5) * shake : 0;
    const sy = shake > 0.001 ? (Math.random() - 0.5) * shake : 0;

    this.camera.position.set(this.camPosCur.x + sx, this.camPosCur.y + sy, this.camPosCur.z);
    this.camera.lookAt(this.camLookCur);
  }

  private emitHud() {
    let maxAlert = 0;
    const enemyBars: EnemyBarIndicator[] = [];

    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      if (e.alert > maxAlert) maxAlert = e.alert;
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
    const inToxicZone = TOXIC_ZONES.some((tz) => Math.hypot(this.px - tz.x, this.pz - tz.z) < tz.radius);

    const parkourAction: ParkourAction =
      this.rollTimer > 0
        ? 'roll'
        : this.wallRunTimer > 0
          ? 'wallrun'
          : this.slideTimer > 0
            ? 'slide'
            : this.vaultTimer > 0
              ? this.vaultEnd.y > this.vaultStart.y + 1.0
                ? 'climb'
                : 'vault'
              : 'none';
    const onMonserrate = this.pz <= -49.5 && this.py >= 5.2;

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
      maxStamina: this.maxStamina,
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
      onZipline: Boolean(this.activeZipline),
      inFloodedPark:
        this.px >= FLOODED_PARK_BOUNDS.minX &&
        this.px <= FLOODED_PARK_BOUNDS.maxX &&
        this.pz >= FLOODED_PARK_BOUNDS.minZ &&
        this.pz <= FLOODED_PARK_BOUNDS.maxZ,
      foundNotes: [...this.foundNotes],
      dynamicEvent: this.dynamicEvent ? { ...this.dynamicEvent } : null,
      inventory: {
        ...this.inventory,
        weaponDurability: { ...this.inventory.weaponDurability },
        weaponMods: { ...this.inventory.weaponMods },
      },
      shelter: { ...this.shelter },
      wave: this.wave,
      maxWaves: this.maxWaves,
      phase: this.phase,
      phaseTimer: Math.max(0, Math.ceil(this.phaseTimer)),
      enemiesRemaining: this.enemies.filter((e) => e.state !== 'dead').length,
      kills: this.kills,
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      bestWave: this.bestWave,
      victory: this.victory,
      zoneName: getZoneName(this.px, this.pz, this.py),
      contextPrompt: this.screen === 'playing' ? this.getContextPrompt() : null,
      statusBanner: this.statusBanner,
      damageFlash: this.damageFlash,
      hitMarker: this.hitMarker,
      hitMarkerCrit: this.hitMarkerCrit,
      playerX: this.px,
      playerZ: this.pz,
      playerYaw: this.pYaw,
      enemiesMinimap: this.enemies.filter((e) => e.state !== 'dead').map((e) => ({ x: e.x, z: e.z, type: e.type, alert: e.alert })),
      lootMinimap: this.lootNodes.filter((l) => !l.collected).map((l) => ({ x: l.x, z: l.z })),
      floatingCallouts,
      enemyBars,
      muted: gameAudio.isMuted(),
      cameraHint: this.inCover ? 'Cobertura' : this.listenMode ? 'Escucha' : this.isAiming ? 'Apuntando' : this.isCrouching ? 'Sigilo' : 'Exploración',
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    const dom = this.renderer.domElement;
    dom.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);

    this.playerRig.dispose();
    this.world.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) this.container.removeChild(dom);
  }
}
