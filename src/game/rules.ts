import type {
  AgeGroup,
  AgeModifiers,
  BoxObstacle,
  CharacterEthnicity,
  CharacterProfile,
  CraftingRecipe,
  DifficultyId,
  EnemyType,
  InteractiveDoorDef,
  Inventory,
  MeleeWeaponId,
  RadioMissionState,
  RecipeId,
  ResourceId,
  ShelterState,
  SkillDef,
  SkillId,
  StoryNoteDef,
  TimeOfDayPhase,
  WeaponId,
  ZiplineDef,
} from './types';

export const DIFFICULTY_META: Record<
  DifficultyId,
  {
    label: string;
    description: string;
    damageTakenMult: number;
    detectionMult: number;
    enemyHpMult: number;
    scoreMult: number;
  }
> = {
  explorador: {
    label: 'Explorador',
    description: 'Combate más indulgente y mayor margen de sigilo.',
    damageTakenMult: 0.72,
    detectionMult: 0.82,
    enemyHpMult: 0.85,
    scoreMult: 0.85,
  },
  superviviente: {
    label: 'Superviviente',
    description: 'Equilibrio clásico de tensión y recursos.',
    damageTakenMult: 1.0,
    detectionMult: 1.0,
    enemyHpMult: 1.0,
    scoreMult: 1.0,
  },
  realista: {
    label: 'Realista',
    description: 'Enemigos implacables, sangrado frecuente y máxima puntuación.',
    damageTakenMult: 1.38,
    detectionMult: 1.25,
    enemyHpMult: 1.22,
    scoreMult: 1.4,
  },
};

export const STORY_NOTES: StoryNoteDef[] = [
  {
    id: 'note_refugio',
    title: 'Diario del portón #1',
    author: 'Elena Vargas',
    zone: 'El Refugio · La Loma',
    date: '14 Oct · Año 2',
    text: 'Reforzamos el portón con sacos de arena de la carrera Séptima. Mientras siga encendida la lámpara del banco y Mateo cubra la entrada, Bogotá no nos ha vencido.',
    x: 4.8,
    z: 18.2,
  },
  {
    id: 'note_farmacia',
    title: 'Cinta: Último turno',
    author: 'Dr. Nicolás Pardo',
    zone: 'Farmacia La Candelaria',
    date: '03 Nov · Año 2',
    text: '«...dejamos antibióticos y vendas detrás del mostrador. Si escuchas chasquidos secos en la calle, apaga la linterna y agáchate. El humo denso ciega incluso a los saqueadores.»',
    x: -18.2,
    z: 1.8,
  },
  {
    id: 'note_parque',
    title: 'Informe del Parque Santander',
    author: 'Patrulla Cero',
    zone: 'Parque Santander Inundado',
    date: '19 Nov · Año 2',
    text: 'Las lluvias andinas inundaron el parque. Entre la neblina hay una caja militar con virotes de ballesta y bombas de esporas. No te quedes quieto en el agua.',
    x: 31.2,
    z: -1.8,
  },
  {
    id: 'note_azoteas',
    title: 'Nota en la azotea',
    author: 'Santi «El Rápido»',
    zone: 'Azoteas de la Séptima',
    date: '28 Nov · Año 2',
    text: 'Tendí un puente de madera y una tirolesa hasta el frente del Refugio. Si se complica la cosa abajo, sube por los escalones del este y salta al cable.',
    x: 10.6,
    z: -18.8,
    y: 2.8,
  },
  {
    id: 'note_tunel',
    title: 'Grabación del túnel',
    author: 'Desconocido',
    zone: 'Estación Subterránea',
    date: '06 Dic · Año 2',
    text: '«El Coloso baja de Monserrate cuando la tormenta arrecia. Los chasqueadores primero te agarran, luego muerden... lleva siempre vendajes para frenar el sangrado.»',
    x: -16.8,
    z: -24.2,
  },
];

export const ZIPLINES: ZiplineDef[] = [
  {
    id: 'zip_rooftop_shelter',
    label: 'Tirolesa al Refugio',
    startX: 10.6,
    startY: 2.8,
    startZ: -17.0,
    endX: 4.4,
    endY: 0.2,
    endZ: 9.8,
  },
];

export function getBossMetaForWave(wave: number): { name: string; hpBase: number; scale: number; tint: 'alpha' | 'verdugo' | 'coloso' } {
  if (wave === 2) return { name: 'Acechador Alfa', hpBase: 260, scale: 1.42, tint: 'alpha' };
  if (wave === 4) return { name: 'Verdugo de la Séptima', hpBase: 410, scale: 1.62, tint: 'verdugo' };
  return { name: 'Coloso de Monserrate', hpBase: 620, scale: 1.85, tint: 'coloso' };
}

export function computeBleedingTick(bleedingSec: number, dt: number): { nextBleeding: number; hpLoss: number } {
  if (bleedingSec <= 0) return { nextBleeding: 0, hpLoss: 0 };
  const activeDt = Math.min(bleedingSec, dt);
  return { nextBleeding: Math.max(0, bleedingSec - dt), hpLoss: activeDt * 3.8 };
}

export function getWeaponReloadDuration(weapon: WeaponId): number {
  if (weapon === 'shotgun') return 0.72;
  if (weapon === 'ballesta') return 0.85;
  if (weapon === 'bow') return 0.55;
  if (weapon === 'pistol') return 0.42;
  return 0;
}

export const SKILL_TREE: SkillDef[] = [
  {
    id: 'stealth_steps',
    branch: 'sigilo',
    name: 'Pasos fantasma',
    description: '-28% velocidad de detección enemiga y menor ruido al caminar.',
    cost: 1,
  },
  {
    id: 'stealth_blade',
    branch: 'sigilo',
    name: 'Hoja silenciosa',
    description: '+40% daño en golpes sigilosos, ejecuciones y críticos.',
    cost: 2,
  },
  {
    id: 'combat_posture',
    branch: 'combate',
    name: 'Temple de acero',
    description: '+30% postura y resistencia máxima para bloquear y esquivar.',
    cost: 1,
  },
  {
    id: 'combat_steady',
    branch: 'combate',
    name: 'Mano firme',
    description: '+22% daño con armas de fuego y -25% desgaste cuerpo a cuerpo.',
    cost: 2,
  },
  {
    id: 'eng_repair',
    branch: 'ingenieria',
    name: 'Manos hábiles',
    description: 'Reparaciones tácticas [U] restauran +90% de durabilidad.',
    cost: 1,
  },
  {
    id: 'eng_shelter',
    branch: 'ingenieria',
    name: 'Red del refugio',
    description: '+35% daño en torretas y +30% potencia de fuego de Mateo.',
    cost: 2,
  },
];

export const RADIO_MISSION_TEMPLATES: Array<Omit<RadioMissionState, 'progress' | 'completed'>> = [
  {
    id: 'loot_farmacia',
    title: 'Botiquín en La Candelaria',
    description: 'Abre la Farmacia La Candelaria y recoge su caja médica oculta.',
    radioQuote: '«Base a sobreviviente: en la Farmacia quedaron antibióticos tras el mostrador.»',
    goal: 1,
    rewardText: '+1 PH · +2 Vendajes · +220 pts',
  },
  {
    id: 'tactical_kills',
    title: 'Silencio en la Séptima',
    description: 'Consigue 3 bajas tácticas (cabeza, sigilo o ejecución).',
    radioQuote: '«Mantén el ruido bajo en la Avenida Séptima; no atraigas otra manada.»',
    goal: 3,
    rewardText: '+1 PH · +6 Balas 9mm · +260 pts',
  },
  {
    id: 'use_distraction',
    title: 'Señal de humo',
    description: 'Lanza 2 señuelos [Y] o granadas de humo [X] en combate o sigilo.',
    radioQuote: '«Un golpe de vidrio o humo denso te da segundos de oro contra los chasqueadores.»',
    goal: 2,
    rewardText: '+1 PH · +2 Botellas · +1 Humo',
  },
  {
    id: 'visit_tunnel',
    title: 'Eco bajo tierra',
    description: 'Explora la Estación Subterránea con linterna [Z].',
    radioQuote: '«Alguien dejó suministros en el túnel oscuro. Cuidado con las esporas.»',
    goal: 1,
    rewardText: '+1 PH · +3 Chatarra · +250 pts',
  },
  {
    id: 'reach_monserrate',
    title: 'Vigía de Monserrate',
    description: 'Asciende el sendero hasta el Santuario de Monserrate.',
    radioQuote: '«Desde la cumbre se ve todo el cerro. Revisa el santuario por si hay munición.»',
    goal: 1,
    rewardText: '+2 PH · +4 Cartuchos escopeta · +400 pts',
  },
];

export function createRadioMission(index: number): RadioMissionState {
  const tpl = RADIO_MISSION_TEMPLATES[index % RADIO_MISSION_TEMPLATES.length];
  return { ...tpl, progress: 0, completed: false };
}

export function isMeleeWeapon(w: WeaponId): w is MeleeWeaponId {
  return w === 'machete' || w === 'varilla' || w === 'bat' || w === 'hacha';
}

export function getDurabilityDamageMult(durability: number): number {
  if (durability <= 0) return 0.55;
  if (durability < 25) return 0.78;
  return 1.0;
}

export function drainMeleeDurability(
  current: number,
  isHeavyOrParry: boolean,
  hasSteadySkill: boolean
): number {
  const raw = isHeavyOrParry ? 9 : 5;
  const delta = hasSteadySkill ? Math.max(2, Math.round(raw * 0.75)) : raw;
  return Math.max(0, current - delta);
}

export function repairMeleeDurability(
  inv: Inventory,
  weapon: MeleeWeaponId,
  hasEngSkill: boolean
): { ok: boolean; inventory: Inventory; message: string } {
  if (inv.weaponDurability[weapon] >= 99) {
    return { ok: false, inventory: inv, message: 'El arma ya está en perfecto estado.' };
  }
  if (inv.scrap < 1) {
    return { ok: false, inventory: inv, message: 'Necesitas 1 de Chatarra para reparar.' };
  }
  const boost = hasEngSkill ? 90 : 60;
  const nextInv: Inventory = {
    ...inv,
    scrap: inv.scrap - 1,
    weaponDurability: {
      ...inv.weaponDurability,
      [weapon]: Math.min(100, inv.weaponDurability[weapon] + boost),
    },
    weaponMods: { ...inv.weaponMods },
  };
  return {
    ok: true,
    inventory: nextInv,
    message: `${WEAPON_META[weapon].name} reparada (${nextInv.weaponDurability[weapon]}%).`,
  };
}

export function computeFlankTarget(
  ex: number,
  ez: number,
  px: number,
  pz: number,
  sideSign: 1 | -1,
  desiredDist = 8.5
): { x: number; z: number } {
  const dx = ex - px;
  const dz = ez - pz;
  const len = Math.hypot(dx, dz) || 1;
  const nx = dx / len;
  const nz = dz / len;
  // Rotate vector laterally to flank around the player
  const perpX = -nz * sideSign;
  const perpZ = nx * sideSign;
  return {
    x: px + (nx * 0.68 + perpX * 0.73) * desiredDist,
    z: pz + (nz * 0.68 + perpZ * 0.73) * desiredDist,
  };
}

export const DEFAULT_CHARACTER: CharacterProfile = {
  name: 'Camila',
  sex: 'female',
  ageGroup: 'adult',
  ethnicity: 'mestizo',
  skinTone: '#c58f65',
  eyeColor: '#4e331f',
  hairStyle: 'recogido_alto',
  hairColor: '#1f1814',
};

export const SKIN_TONES: Array<{ id: string; label: string; hex: string }> = [
  { id: 'porcelana', label: 'Claro cálido', hex: '#e8c4a6' },
  { id: 'trigueno', label: 'Trigueño claro', hex: '#d9ad87' },
  { id: 'mestizo', label: 'Mestizo medio', hex: '#c58f65' },
  { id: 'canela', label: 'Canela', hex: '#ad744d' },
  { id: 'moreno', label: 'Moreno', hex: '#8f5a38' },
  { id: 'ebano_claro', label: 'Afro cálido', hex: '#6f4228' },
  { id: 'ebano', label: 'Afro profundo', hex: '#4f2d1b' },
  { id: 'palenque', label: 'Oscuro', hex: '#3a2013' },
];

export const EYE_COLORS: Array<{ id: string; label: string; hex: string }> = [
  { id: 'castano', label: 'Castaño', hex: '#4e331f' },
  { id: 'negro', label: 'Negro', hex: '#1c1714' },
  { id: 'ambar', label: 'Ámbar', hex: '#9c6828' },
  { id: 'avellana', label: 'Avellana', hex: '#766138' },
  { id: 'verde', label: 'Verde oliva', hex: '#4d6647' },
  { id: 'gris', label: 'Gris humo', hex: '#5f6b70' },
];

export const HAIR_COLORS: Array<{ id: string; label: string; hex: string }> = [
  { id: 'azabache', label: 'Negro', hex: '#181412' },
  { id: 'castano_osc', label: 'Castaño osc.', hex: '#352418' },
  { id: 'castano', label: 'Castaño', hex: '#5a3b25' },
  { id: 'cobrizo', label: 'Cobrizo', hex: '#7d3a20' },
  { id: 'rubio_ceniza', label: 'Rubio ceniza', hex: '#a88f64' },
  { id: 'canoso', label: 'Canoso', hex: '#9b9a94' },
];

export const ETHNICITY_DEFAULT_SKIN: Record<CharacterEthnicity, string> = {
  mestizo: '#c58f65',
  afro: '#6f4228',
  indigena: '#ad744d',
  blanco: '#e8c4a6',
  palenquero: '#4f2d1b',
};

export const AGE_MODIFIERS: Record<AgeGroup, AgeModifiers> = {
  young: {
    label: 'Joven',
    perkText: '+12% velocidad y parkour ágil',
    moveSpeedMult: 1.12,
    vaultSpeedMult: 1.22,
    maxHpBonus: -8,
    stealthFactor: 1.0,
    staminaRegenMult: 1.15,
  },
  adult: {
    label: 'Adulto',
    perkText: 'Equilibrado en combate y sigilo',
    moveSpeedMult: 1.0,
    vaultSpeedMult: 1.0,
    maxHpBonus: 0,
    stealthFactor: 0.92,
    staminaRegenMult: 1.0,
  },
  elder: {
    label: 'Viejo',
    perkText: '+20% sigilo y +20 salud máxima',
    moveSpeedMult: 0.91,
    vaultSpeedMult: 0.88,
    maxHpBonus: 20,
    stealthFactor: 0.78,
    staminaRegenMult: 0.94,
  },
};

export function createInitialInventory(): Inventory {
  return {
    scrap: 6,
    wood: 6,
    cloth: 3,
    alcohol: 2,
    gunpowder: 3,
    herbs: 2,
    bandages: 2,
    molotovs: 1,
    bricks: 3,
    bottles: 2,
    smokeGrenades: 2,
    sporeBombs: 1,
    traps: 2,
    barricadeKits: 2,
    turretKits: 1,
    pistolAmmo: 14,
    shotgunAmmo: 5,
    arrows: 6,
    crossbowBolts: 5,
    meleeLevel: 1,
    weaponDurability: {
      machete: 100,
      varilla: 100,
      bat: 100,
      hacha: 100,
    },
    weaponMods: {
      pistolSilencer: false,
      pistolLaser: false,
      shotgunChoke: false,
      bowStabilizer: false,
    },
  };
}

export function createInitialShelter(): ShelterState {
  return {
    integrity: 100,
    maxIntegrity: 100,
    barricadeLevel: 1,
    turretBuilt: false,
    floodlightLevel: 1,
  };
}

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  {
    id: 'bandage',
    name: 'Vendaje de campaña',
    description: 'Recupera 55 de salud rápidamente.',
    category: 'supervivencia',
    cost: { cloth: 1, alcohol: 1 },
  },
  {
    id: 'molotov',
    name: 'Cóctel Molotov',
    description: 'Bomba incendiaria de área contra hordas.',
    category: 'armas',
    cost: { alcohol: 1, cloth: 1 },
  },
  {
    id: 'bottle_decoy',
    name: 'Botellas señuelo (x2)',
    description: 'Atraen chasqueadores y saqueadores con [Y].',
    category: 'supervivencia',
    cost: { scrap: 1 },
  },
  {
    id: 'smoke_grenade',
    name: 'Granada de humo (x2)',
    description: 'Nube densa que oculta tu sigilo con [X].',
    category: 'supervivencia',
    cost: { gunpowder: 1, cloth: 1 },
  },
  {
    id: 'spore_bomb',
    name: 'Bomba de esporas (x2)',
    description: 'Libera una nube tóxica [M] que daña y frena enemigos.',
    category: 'armas',
    cost: { herbs: 2, alcohol: 1 },
  },
  {
    id: 'repair_melee',
    name: 'Reparar arsenal cuerpo a cuerpo',
    description: 'Restaura 100% de durabilidad en machete, varilla, bate y hacha.',
    category: 'supervivencia',
    cost: { scrap: 1, wood: 1 },
  },
  {
    id: 'arrows',
    name: 'Flechas artesanales (x4)',
    description: 'Munición silenciosa para el arco.',
    category: 'armas',
    cost: { wood: 1, scrap: 1 },
  },
  {
    id: 'crossbow_bolts',
    name: 'Virotes de ballesta (x4)',
    description: 'Proyectiles perforantes silenciosos de alto crítico.',
    category: 'armas',
    cost: { scrap: 2, wood: 1 },
  },
  {
    id: 'ammo_pistol',
    name: 'Munición 9mm (x8)',
    description: 'Cartuchos recargados para pistola.',
    category: 'armas',
    cost: { scrap: 1, gunpowder: 1 },
  },
  {
    id: 'melee_upgrade',
    name: 'Reforzar cuerpo a cuerpo',
    description: '+35% daño y refuerzos visibles en machete, varilla y bate.',
    category: 'accesorios',
    cost: { scrap: 2, wood: 2 },
  },
  {
    id: 'mod_pistol_silencer',
    name: 'Silenciador 9mm',
    description: 'Accesorio visible: reduce 60% el ruido de la pistola.',
    category: 'accesorios',
    cost: { scrap: 2, cloth: 1 },
  },
  {
    id: 'mod_pistol_laser',
    name: 'Mira láser 9mm',
    description: 'Accesorio visible: +18% daño y mayor margen crítico.',
    category: 'accesorios',
    cost: { scrap: 3, alcohol: 1 },
  },
  {
    id: 'mod_shotgun_choke',
    name: 'Cañón reforzado escopeta',
    description: 'Accesorio visible: +28% daño y mejor postura.',
    category: 'accesorios',
    cost: { scrap: 3, gunpowder: 2 },
  },
  {
    id: 'mod_bow_stabilizer',
    name: 'Estabilizador de arco',
    description: 'Accesorio visible: +25% daño letal en cabeza.',
    category: 'accesorios',
    cost: { wood: 2, scrap: 2 },
  },
  {
    id: 'spike_trap',
    name: 'Trampa de clavos',
    description: 'Colocable en modo construcción [B] o rápida [V].',
    category: 'refugio',
    cost: { scrap: 2, gunpowder: 1 },
  },
  {
    id: 'barricade_kit',
    name: 'Barricada móvil [B]',
    description: 'Muro de sacos colocable donde elijas para cobertura.',
    category: 'refugio',
    cost: { wood: 2, scrap: 1 },
  },
  {
    id: 'turret_kit',
    name: 'Torreta portátil [B]',
    description: 'Centinela automática desplegable en cualquier zona.',
    category: 'refugio',
    cost: { scrap: 3, gunpowder: 2, wood: 1 },
  },
  {
    id: 'barricade_repair',
    name: 'Fortalecer portón',
    description: 'Repara +55 integridad y sube nivel del portón.',
    category: 'refugio',
    cost: { wood: 2, scrap: 2 },
  },
  {
    id: 'turret_build',
    name: 'Torreta del portón',
    description: 'Instala torreta fija en la entrada del refugio.',
    category: 'refugio',
    cost: { scrap: 4, gunpowder: 2, wood: 2 },
  },
  {
    id: 'floodlight_upgrade',
    name: 'Reflector solar',
    description: 'Mejora la visibilidad nocturna y frena infectados.',
    category: 'refugio',
    cost: { scrap: 2, cloth: 1, alcohol: 1 },
  },
];

export const WEAPON_META: Record<
  WeaponId,
  {
    key: string;
    name: string;
    role: string;
    damage: number;
    postureDamage: number;
    range: number;
    cooldown: number;
    noiseRadius: number;
    staminaCost: number;
    headshotMult: number;
    isMelee: boolean;
  }
> = {
  machete: {
    key: '1',
    name: 'Machete',
    role: 'Corte rápido y combo',
    damage: 34,
    postureDamage: 24,
    range: 2.6,
    cooldown: 0.32,
    noiseRadius: 4,
    staminaCost: 11,
    headshotMult: 1.4,
    isMelee: true,
  },
  varilla: {
    key: '2',
    name: 'Varilla de obra',
    role: 'Rompe postura y desarma',
    damage: 44,
    postureDamage: 54,
    range: 2.9,
    cooldown: 0.48,
    noiseRadius: 7,
    staminaCost: 16,
    headshotMult: 1.5,
    isMelee: true,
  },
  bat: {
    key: '3',
    name: 'Bate con clavos',
    role: 'Golpe pesado y aturde',
    damage: 56,
    postureDamage: 46,
    range: 2.75,
    cooldown: 0.56,
    noiseRadius: 6,
    staminaCost: 19,
    headshotMult: 1.45,
    isMelee: true,
  },
  hacha: {
    key: '7',
    name: 'Hacha de bombero',
    role: 'Tajo brutal con sangrado',
    damage: 68,
    postureDamage: 50,
    range: 2.85,
    cooldown: 0.62,
    noiseRadius: 7,
    staminaCost: 22,
    headshotMult: 1.6,
    isMelee: true,
  },
  pistol: {
    key: '4',
    name: 'Pistola 9mm',
    role: 'Críticos precisos en cabeza',
    damage: 42,
    postureDamage: 22,
    range: 34,
    cooldown: 0.32,
    noiseRadius: 24,
    staminaCost: 0,
    headshotMult: 2.5,
    isMelee: false,
  },
  shotgun: {
    key: '5',
    name: 'Escopeta hechiza',
    role: 'Tubo doble de impacto cercano',
    damage: 98,
    postureDamage: 62,
    range: 13.5,
    cooldown: 0.82,
    noiseRadius: 36,
    staminaCost: 0,
    headshotMult: 1.85,
    isMelee: false,
  },
  bow: {
    key: '6',
    name: 'Arco artesanal',
    role: 'Sigilo letal a la cabeza',
    damage: 66,
    postureDamage: 30,
    range: 30,
    cooldown: 0.65,
    noiseRadius: 3,
    staminaCost: 6,
    headshotMult: 2.6,
    isMelee: false,
  },
  ballesta: {
    key: '8',
    name: 'Ballesta táctica',
    role: 'Silencio perforante de élite',
    damage: 92,
    postureDamage: 48,
    range: 36,
    cooldown: 0.85,
    noiseRadius: 3,
    staminaCost: 4,
    headshotMult: 2.8,
    isMelee: false,
  },
};

export function getEffectiveWeaponStats(weapon: WeaponId, inv: Inventory) {
  const base = WEAPON_META[weapon];
  let damage = base.damage;
  let postureDamage = base.postureDamage;
  let noiseRadius = base.noiseRadius;
  let headshotMult = base.headshotMult;
  let headshotBonus = 0;

  if (weapon === 'pistol') {
    if (inv.weaponMods.pistolSilencer) noiseRadius = Math.round(noiseRadius * 0.4);
    if (inv.weaponMods.pistolLaser) {
      damage = Math.round(damage * 1.18);
      headshotBonus = 0.14;
    }
  } else if (weapon === 'shotgun' && inv.weaponMods.shotgunChoke) {
    damage = Math.round(damage * 1.28);
    postureDamage = Math.round(postureDamage * 1.25);
  } else if (weapon === 'bow' && inv.weaponMods.bowStabilizer) {
    damage = Math.round(damage * 1.25);
    headshotMult *= 1.15;
  }

  return { ...base, damage, postureDamage, noiseRadius, headshotMult, headshotBonus };
}

export function isRecipeOwnedOrMaxed(
  recipeId: RecipeId,
  inv: Inventory,
  shelter?: ShelterState
): boolean {
  if (recipeId === 'turret_build' && shelter?.turretBuilt) return true;
  if (recipeId === 'melee_upgrade' && inv.meleeLevel >= 4) return true;
  if (recipeId === 'floodlight_upgrade' && shelter && shelter.floodlightLevel >= 3) return true;
  if (recipeId === 'mod_pistol_silencer' && inv.weaponMods.pistolSilencer) return true;
  if (recipeId === 'mod_pistol_laser' && inv.weaponMods.pistolLaser) return true;
  if (recipeId === 'mod_shotgun_choke' && inv.weaponMods.shotgunChoke) return true;
  if (recipeId === 'mod_bow_stabilizer' && inv.weaponMods.bowStabilizer) return true;
  return false;
}

export function canAffordRecipe(
  inv: Inventory,
  recipe: CraftingRecipe,
  shelter?: ShelterState
): boolean {
  if (isRecipeOwnedOrMaxed(recipe.id, inv, shelter)) return false;
  const entries = Object.entries(recipe.cost) as Array<[ResourceId, number]>;
  return entries.every(([res, amt]) => inv[res] >= amt);
}

export function applyCraftRecipe(
  inv: Inventory,
  shelter: ShelterState,
  recipeId: RecipeId
): { ok: boolean; inventory: Inventory; shelter: ShelterState; message: string } {
  const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return { ok: false, inventory: inv, shelter, message: 'Receta inválida' };
  if (!canAffordRecipe(inv, recipe, shelter)) {
    if (isRecipeOwnedOrMaxed(recipe.id, inv, shelter)) {
      return { ok: false, inventory: inv, shelter, message: 'Mejora ya instalada o al máximo.' };
    }
    return { ok: false, inventory: inv, shelter, message: 'Faltan materiales para fabricar.' };
  }

  const nextInv: Inventory = {
    ...inv,
    weaponDurability: { ...inv.weaponDurability },
    weaponMods: { ...inv.weaponMods },
  };
  const nextShelter: ShelterState = { ...shelter };
  for (const [res, amt] of Object.entries(recipe.cost) as Array<[ResourceId, number]>) {
    nextInv[res] -= amt;
  }

  switch (recipeId) {
    case 'bandage':
      nextInv.bandages += 1;
      return { ok: true, inventory: nextInv, shelter: nextShelter, message: 'Vendaje fabricado (+1).' };
    case 'molotov':
      nextInv.molotovs += 1;
      return { ok: true, inventory: nextInv, shelter: nextShelter, message: 'Cóctel Molotov listo (+1).' };
    case 'bottle_decoy':
      nextInv.bottles += 2;
      return { ok: true, inventory: nextInv, shelter: nextShelter, message: '2 botellas señuelo listas [Y].' };
    case 'smoke_grenade':
      nextInv.smokeGrenades += 2;
      return { ok: true, inventory: nextInv, shelter: nextShelter, message: '2 granadas de humo listas [X].' };
    case 'spore_bomb':
      nextInv.sporeBombs += 2;
      return { ok: true, inventory: nextInv, shelter: nextShelter, message: '2 bombas de esporas listas [M].' };
    case 'repair_melee':
      nextInv.weaponDurability = { machete: 100, varilla: 100, bat: 100, hacha: 100 };
      return { ok: true, inventory: nextInv, shelter: nextShelter, message: 'Arsenal cuerpo a cuerpo restaurado al 100%.' };
    case 'arrows':
      nextInv.arrows += 4;
      return { ok: true, inventory: nextInv, shelter: nextShelter, message: '4 flechas artesanales fabricadas.' };
    case 'crossbow_bolts':
      nextInv.crossbowBolts += 4;
      return { ok: true, inventory: nextInv, shelter: nextShelter, message: '4 virotes de ballesta listos.' };
    case 'ammo_pistol':
      nextInv.pistolAmmo += 8;
      return { ok: true, inventory: nextInv, shelter: nextShelter, message: '8 cartuchos 9mm listos.' };
    case 'melee_upgrade':
      nextInv.meleeLevel = Math.min(4, nextInv.meleeLevel + 1);
      return { ok: true, inventory: nextInv, shelter: nextShelter, message: `Armas cuerpo a cuerpo nivel ${nextInv.meleeLevel} (refuerzos visibles).` };
    case 'mod_pistol_silencer':
      nextInv.weaponMods.pistolSilencer = true;
      return { ok: true, inventory: nextInv, shelter: nextShelter, message: 'Silenciador instalado en la Pistola 9mm.' };
    case 'mod_pistol_laser':
      nextInv.weaponMods.pistolLaser = true;
      return { ok: true, inventory: nextInv, shelter: nextShelter, message: 'Mira láser instalada en la Pistola 9mm.' };
    case 'mod_shotgun_choke':
      nextInv.weaponMods.shotgunChoke = true;
      return { ok: true, inventory: nextInv, shelter: nextShelter, message: 'Cañón reforzado instalado en la Escopeta.' };
    case 'mod_bow_stabilizer':
      nextInv.weaponMods.bowStabilizer = true;
      return { ok: true, inventory: nextInv, shelter: nextShelter, message: 'Estabilizador instalado en el Arco.' };
    case 'spike_trap':
      nextInv.traps += 1;
      return { ok: true, inventory: nextInv, shelter: nextShelter, message: 'Trampa de clavos lista (+1).' };
    case 'barricade_kit':
      nextInv.barricadeKits += 1;
      return { ok: true, inventory: nextInv, shelter: nextShelter, message: 'Kit de barricada listo (+1). Pulsa [B] para colocar.' };
    case 'turret_kit':
      nextInv.turretKits += 1;
      return { ok: true, inventory: nextInv, shelter: nextShelter, message: 'Torreta portátil lista (+1). Pulsa [B] para desplegar.' };
    case 'barricade_repair':
      nextShelter.barricadeLevel = Math.min(5, nextShelter.barricadeLevel + 1);
      nextShelter.maxIntegrity = 100 + (nextShelter.barricadeLevel - 1) * 30;
      nextShelter.integrity = Math.min(nextShelter.maxIntegrity, nextShelter.integrity + 55);
      return { ok: true, inventory: nextInv, shelter: nextShelter, message: `Portón reforzado (Nv. ${nextShelter.barricadeLevel}).` };
    case 'turret_build':
      nextShelter.turretBuilt = true;
      return { ok: true, inventory: nextInv, shelter: nextShelter, message: 'Torreta automática instalada en el portón.' };
    case 'floodlight_upgrade':
      nextShelter.floodlightLevel = Math.min(3, nextShelter.floodlightLevel + 1);
      return { ok: true, inventory: nextInv, shelter: nextShelter, message: `Reflector solar mejorado (Nv. ${nextShelter.floodlightLevel}).` };
  }
}

export function getMeleeDamage(
  weapon: WeaponId,
  comboStep: number,
  meleeLevel: number,
  enemyStaggered = false,
  durability = 100,
  hasStealthBlade = false
): { damage: number; postureDamage: number; isCrit: boolean } {
  const meta = WEAPON_META[weapon];
  const comboMult = comboStep === 3 ? 1.55 : comboStep === 2 ? 1.2 : 1.0;
  const levelMult = 1 + (meleeLevel - 1) * 0.35;
  const critMult = enemyStaggered ? (hasStealthBlade ? 1.85 : 1.45) : comboStep === 3 ? 1.25 : 1.0;
  const durMult = getDurabilityDamageMult(durability);
  return {
    damage: Math.round(meta.damage * comboMult * levelMult * critMult * durMult),
    postureDamage: Math.round(meta.postureDamage * comboMult * (durability <= 0 ? 0.7 : 1)),
    isCrit: enemyStaggered || comboStep === 3,
  };
}

export function computeRangedDamage(
  weapon: WeaponId,
  perpDistToRay: number,
  isAiming: boolean,
  enemyType: EnemyType,
  inv?: Inventory,
  skills?: SkillId[]
): { damage: number; postureDamage: number; isHeadshot: boolean } {
  const meta = inv ? getEffectiveWeaponStats(weapon, inv) : { ...WEAPON_META[weapon], headshotBonus: 0 };
  const headThreshold = (enemyType === 'bruto' || enemyType === 'jefe' ? 0.44 : isAiming ? 0.34 : 0.22) + meta.headshotBonus;
  const isHeadshot = perpDistToRay <= headThreshold;
  const skillMult = skills?.includes('combat_steady') ? 1.22 : 1.0;
  const baseDmg = (weapon === 'shotgun' ? Math.round(meta.damage * 0.5) : meta.damage) * skillMult;
  return {
    damage: Math.round(isHeadshot ? baseDmg * meta.headshotMult : baseDmg),
    postureDamage: Math.round(isHeadshot ? meta.postureDamage * 1.6 : meta.postureDamage),
    isHeadshot,
  };
}

export function isParrySuccess(parryTimer: number): boolean {
  return parryTimer > 0;
}

export function shouldDisarmOnHit(weapon: WeaponId, enemyType: EnemyType, enemyDisarmed: boolean, isParry: boolean): boolean {
  if (enemyType !== 'saqueador' || enemyDisarmed) return false;
  return isParry || weapon === 'varilla';
}

export function canExecuteEnemy(params: {
  playerX: number;
  playerZ: number;
  enemyX: number;
  enemyZ: number;
  enemyState: string;
}): boolean {
  if (params.enemyState !== 'stagger') return false;
  return Math.hypot(params.playerX - params.enemyX, params.playerZ - params.enemyZ) <= 2.65;
}

export function canStealthTakedown(params: {
  playerX: number;
  playerZ: number;
  enemyX: number;
  enemyZ: number;
  enemyYaw: number;
  enemyState: string;
  isCrouching: boolean;
}): boolean {
  if (!params.isCrouching) return false;
  if (params.enemyState === 'chase' || params.enemyState === 'windup' || params.enemyState === 'attack' || params.enemyState === 'dead') {
    return false;
  }
  const dx = params.playerX - params.enemyX;
  const dz = params.playerZ - params.enemyZ;
  const distSq = dx * dx + dz * dz;
  if (distSq > 2.55 * 2.55) return false;
  const dist = Math.sqrt(distSq) || 1;
  const toPlayerX = dx / dist;
  const toPlayerZ = dz / dist;
  const enemyFwdX = Math.sin(params.enemyYaw);
  const enemyFwdZ = Math.cos(params.enemyYaw);
  const dot = toPlayerX * enemyFwdX + toPlayerZ * enemyFwdZ;
  return dot <= 0.35;
}

export function findAutoCover(
  px: number,
  pz: number,
  isCrouching: boolean,
  obstacles: BoxObstacle[]
): boolean {
  if (!isCrouching) return false;
  for (const ob of obstacles) {
    if (ob.kind === 'building' || ob.kind === 'workbench' || ob.kind === 'terrace') continue;
    const halfW = ob.w / 2;
    const halfD = ob.d / 2;
    const closestX = Math.max(ob.x - halfW, Math.min(px, ob.x + halfW));
    const closestZ = Math.max(ob.z - halfD, Math.min(pz, ob.z + halfD));
    const dist = Math.hypot(closestX - px, closestZ - pz);
    if (dist <= 0.95) return true;
  }
  return false;
}

export function computeDetectionRate(params: {
  dist: number;
  isCrouching: boolean;
  inCover?: boolean;
  inToxicFog: boolean;
  inSmoke?: boolean;
  hasStealthSteps?: boolean;
  enemyType: EnemyType;
  ageGroup: AgeGroup;
  dotForward: number;
  isNight?: boolean;
}): number {
  const nightMult = params.isNight ? 0.72 : 1.0;
  const sightRange = (params.enemyType === 'chasqueador' ? 6.5 : params.enemyType === 'saqueador' ? 22 : params.enemyType === 'jefe' ? 19 : 15) * nightMult;
  if (params.dist > sightRange) return -0.8;
  if (params.inSmoke && params.dist > 2.6) return -1.1;
  if (params.enemyType === 'chasqueador' && params.isCrouching && params.dist > 3.2) {
    return -0.6;
  }
  const inCone = params.dotForward > 0.25 || params.dist < 3.6;
  if (!inCone) return -0.4;
  const crouchMult = params.isCrouching ? 0.45 : 1.0;
  const coverMult = params.inCover ? 0.35 : 1.0;
  const fogMult = params.inToxicFog ? 0.65 : 1.0;
  const skillMult = params.hasStealthSteps ? 0.72 : 1.0;
  const ageMult = AGE_MODIFIERS[params.ageGroup].stealthFactor;
  const distFactor = Math.max(0.25, 1 - params.dist / sightRange);
  return 1.35 * distFactor * crouchMult * coverMult * fogMult * skillMult * ageMult;
}

export function findVaultTarget(
  px: number,
  pz: number,
  py: number,
  fwdX: number,
  fwdZ: number,
  obstacles: BoxObstacle[]
): { obstacle: BoxObstacle; targetX: number; targetZ: number; peakY: number; landY: number; isLedgeClimb: boolean } | null {
  let best: { obstacle: BoxObstacle; targetX: number; targetZ: number; peakY: number; landY: number; isLedgeClimb: boolean; d: number } | null = null;
  for (const ob of obstacles) {
    if (!ob.vaultable && !ob.climbable && ob.kind !== 'wall') continue;
    const baseY = ob.y ?? 0;
    const topY = baseY + ob.h;
    const maxClimb = ob.kind === 'wall' ? 2.65 : 2.35;
    if (topY - py > maxClimb || topY - py < 0.35) continue;

    const halfW = ob.w / 2;
    const halfD = ob.d / 2;
    const closestX = Math.max(ob.x - halfW, Math.min(px, ob.x + halfW));
    const closestZ = Math.max(ob.z - halfD, Math.min(pz, ob.z + halfD));
    const dx = closestX - px;
    const dz = closestZ - pz;
    const dist = Math.hypot(dx, dz);
    if (dist > 1.85) continue;
    if (dist > 0.05) {
      const dot = (dx * fwdX + dz * fwdZ) / dist;
      if (dot < 0.42) continue;
    }

    const thinEnough = Math.min(ob.w, ob.d) <= 1.8 && !ob.climbable && ob.kind !== 'wall';
    if (thinEnough) {
      const targetX = px + fwdX * (Math.min(ob.w, ob.d) + 1.55);
      const targetZ = pz + fwdZ * (Math.min(ob.w, ob.d) + 1.55);
      const peakY = topY + 0.58;
      if (!best || dist < best.d) {
        best = { obstacle: ob, targetX, targetZ, peakY, landY: baseY, isLedgeClimb: false, d: dist };
      }
    } else {
      const targetX = closestX + fwdX * 0.9;
      const targetZ = closestZ + fwdZ * 0.9;
      const peakY = topY + 0.42;
      const isLedgeClimb = topY - py >= 1.35;
      if (!best || dist < best.d) {
        best = { obstacle: ob, targetX, targetZ, peakY, landY: topY, isLedgeClimb, d: dist };
      }
    }
  }
  if (!best) return null;
  const { d: _d, ...rest } = best;
  return rest;
}

export function findWallRunTarget(
  px: number,
  pz: number,
  py: number,
  rightX: number,
  rightZ: number,
  obstacles: BoxObstacle[]
): { side: -1 | 1; wallX: number; wallZ: number } | null {
  for (const ob of obstacles) {
    if (ob.kind !== 'wall' && ob.kind !== 'building' && ob.kind !== 'pillar') continue;
    const baseY = ob.y ?? 0;
    const topY = baseY + ob.h;
    if (topY < py + 2.2 || baseY > py + 1.2) continue;

    const halfW = ob.w / 2;
    const halfD = ob.d / 2;
    const closestX = Math.max(ob.x - halfW, Math.min(px, ob.x + halfW));
    const closestZ = Math.max(ob.z - halfD, Math.min(pz, ob.z + halfD));
    const dx = closestX - px;
    const dz = closestZ - pz;
    const dist = Math.hypot(dx, dz);
    if (dist > 1.35 || dist < 0.1) continue;

    const sideDot = (dx / dist) * rightX + (dz / dist) * rightZ;
    if (Math.abs(sideDot) >= 0.52) {
      return { side: sideDot > 0 ? 1 : -1, wallX: closestX, wallZ: closestZ };
    }
  }
  return null;
}

export function findNearestDoor(
  px: number,
  pz: number,
  doors: InteractiveDoorDef[]
): InteractiveDoorDef | null {
  let best: { door: InteractiveDoorDef; d: number } | null = null;
  for (const door of doors) {
    const cx = door.orientation === 'ns' ? door.hingeX : door.hingeX + door.w * 0.5;
    const cz = door.orientation === 'ns' ? door.hingeZ + door.d * 0.5 : door.hingeZ;
    const d = Math.hypot(px - cx, pz - cz);
    if (d <= 2.8 && (!best || d < best.d)) {
      best = { door, d };
    }
  }
  return best?.door ?? null;
}

export function isValidBuildPlacement(
  x: number,
  z: number,
  y: number,
  obstacles: BoxObstacle[]
): boolean {
  if (Math.hypot(x, z) > 65) return false;
  for (const ob of obstacles) {
    const baseY = ob.y ?? 0;
    const topY = baseY + ob.h;
    if (y >= topY - 0.1 || y + 1.2 <= baseY) continue;
    if (ob.kind === 'terrace') continue;
    const halfW = ob.w / 2 + 0.7;
    const halfD = ob.d / 2 + 0.7;
    if (Math.abs(x - ob.x) < halfW && Math.abs(z - ob.z) < halfD) {
      return false;
    }
  }
  return true;
}

export function resolveCircleAABB(
  px: number,
  pz: number,
  py: number,
  radius: number,
  obstacles: BoxObstacle[]
): { x: number; z: number; floorY: number } {
  let x = px;
  let z = pz;
  let floorY = 0;

  for (const ob of obstacles) {
    const baseY = ob.y ?? 0;
    const topY = baseY + ob.h;
    const halfW = ob.w / 2;
    const halfD = ob.d / 2;

    const withinXZ = x > ob.x - halfW - radius * 0.5 && x < ob.x + halfW + radius * 0.5 &&
      z > ob.z - halfD - radius * 0.5 && z < ob.z + halfD + radius * 0.5;

    // Allow smooth step-up onto stone terraces up to 0.72m high!
    const stepMargin = ob.kind === 'terrace' ? 0.72 : 0.38;
    if (withinXZ && py >= topY - stepMargin) {
      if (topY > floorY) floorY = topY;
      continue;
    }
    if (py >= topY - 0.1 || py + 1.75 <= baseY) continue;

    const closestX = Math.max(ob.x - halfW, Math.min(x, ob.x + halfW));
    const closestZ = Math.max(ob.z - halfD, Math.min(z, ob.z + halfD));
    const dx = x - closestX;
    const dz = z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = radius - dist;
        x += (dx / dist) * push;
        z += (dz / dist) * push;
      } else {
        const overlapX = halfW + radius - Math.abs(x - ob.x);
        const overlapZ = halfD + radius - Math.abs(z - ob.z);
        if (overlapX < overlapZ) {
          x += x < ob.x ? -overlapX : overlapX;
        } else {
          z += z < ob.z ? -overlapZ : overlapZ;
        }
      }
    }
  }

  const maxR = 66;
  const r = Math.hypot(x, z);
  if (r > maxR) {
    x = (x / r) * maxR;
    z = (z / r) * maxR;
  }

  return { x, z, floorY };
}

export function getDayNightState(cycleProgress: number): {
  phase: TimeOfDayPhase;
  label: string;
  nightFactor: number;
  rainTarget: number;
} {
  const t = ((cycleProgress % 1) + 1) % 1;
  if (t < 0.25) {
    return { phase: 'atardecer', label: 'Atardecer ceniza', nightFactor: t * 0.8, rainTarget: 0.18 };
  }
  if (t < 0.5) {
    const k = (t - 0.25) / 0.25;
    return { phase: 'anochecer', label: 'Anochecer', nightFactor: 0.2 + k * 0.68, rainTarget: 0.35 + k * 0.55 };
  }
  if (t < 0.78) {
    return { phase: 'noche', label: 'Noche andina', nightFactor: 0.92, rainTarget: 0.92 };
  }
  const k = (t - 0.78) / 0.22;
  return { phase: 'amanecer', label: 'Amanecer niebla', nightFactor: 0.92 - k * 0.82, rainTarget: 0.75 - k * 0.6 };
}

export function getLightningChancePerSec(rainIntensity: number, isNight: boolean): number {
  if (rainIntensity < 0.45) return 0;
  return (rainIntensity - 0.35) * (isNight ? 0.18 : 0.08);
}

export function getWaveComposition(wave: number): Array<{ type: EnemyType; count: number }> {
  if (wave === 1) {
    return [{ type: 'errante', count: 5 }];
  }
  if (wave === 2) {
    return [
      { type: 'errante', count: 5 },
      { type: 'chasqueador', count: 2 },
      { type: 'jefe', count: 1 },
    ];
  }
  if (wave === 3) {
    return [
      { type: 'errante', count: 6 },
      { type: 'chasqueador', count: 2 },
      { type: 'saqueador', count: 2 },
    ];
  }
  if (wave === 4) {
    return [
      { type: 'errante', count: 7 },
      { type: 'chasqueador', count: 3 },
      { type: 'bruto', count: 1 },
      { type: 'saqueador', count: 2 },
      { type: 'jefe', count: 1 },
    ];
  }
  return [
    { type: 'errante', count: 6 + (wave - 5) * 2 },
    { type: 'chasqueador', count: 3 + (wave - 5) },
    { type: 'bruto', count: 1 + Math.floor((wave - 5) / 2) },
    { type: 'saqueador', count: 3 + Math.floor((wave - 5) / 2) },
    { type: 'jefe', count: 1 },
  ];
}

export function getZoneName(x: number, z: number, y = 0): string {
  if (z <= -49.5 && y >= 5.2) return 'Santuario de Monserrate';
  if (z <= -30.5 && Math.abs(x) <= 9.5) return 'Sendero a Monserrate';
  if (x >= 25.0 && x <= 39.5 && z >= -12.0 && z <= 6.5) return 'Parque Santander Inundado';
  if (x >= 8.4 && x <= 13.0 && z >= -22.5 && z <= -7.2 && y >= 2.2) return 'Azoteas de la Séptima';
  if (x >= -23.8 && x <= -14.2 && z >= -29.8 && z <= -11.2) return 'Estación Subterránea';
  if (x >= -24.2 && x <= -15.6 && z >= -0.3 && z <= 7.3) return 'Farmacia La Candelaria';
  if (x >= 14.9 && x <= 23.2 && z >= -6.9 && z <= 0.9) return 'Taller El Dorado';
  if (Math.hypot(x - 0, z - 20) < 12) return 'El Refugio · La Loma';
  if (z > 6 && x < -10) return 'Callejón de La Candelaria';
  if (z < 6 && z > -20 && Math.abs(x) < 15) return 'Avenida Séptima';
  if (z <= -16) return 'Plaza del Mercado';
  if (x > 12) return 'Escombros Orientales';
  return 'Sabana de Ceniza';
}

export function acquireAttackToken(activeTokens: number, maxTokens = 3): boolean {
  return activeTokens < maxTokens;
}
