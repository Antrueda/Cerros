import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AGE_MODIFIERS,
  DIFFICULTY_META,
  STORY_NOTES,
  ZIPLINES,
  acquireAttackToken,
  applyCraftRecipe,
  canAffordRecipe,
  canExecuteEnemy,
  canStealthTakedown,
  computeBleedingTick,
  computeDetectionRate,
  computeFlankTarget,
  computeRangedDamage,
  createInitialInventory,
  createInitialShelter,
  createRadioMission,
  drainMeleeDurability,
  findAutoCover,
  findNearestDoor,
  findVaultTarget,
  findWallRunTarget,
  getBossMetaForWave,
  getDayNightState,
  getDurabilityDamageMult,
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
  swingContact,
  swingPose,
} from './rules';
import type { BoxObstacle, InteractiveDoorDef } from './types';

test('age group modifiers reflect distinct playstyles', () => {
  assert.ok(AGE_MODIFIERS.young.moveSpeedMult > AGE_MODIFIERS.adult.moveSpeedMult);
  assert.ok(AGE_MODIFIERS.elder.maxHpBonus > AGE_MODIFIERS.adult.maxHpBonus);
  assert.ok(AGE_MODIFIERS.elder.stealthFactor < AGE_MODIFIERS.young.stealthFactor);
});

test('crafting validates costs, weapon mods, and build kits', () => {
  const inv = createInitialInventory();
  const shelter = createInitialShelter();
  const res = applyCraftRecipe(inv, shelter, 'barricade_repair');
  assert.equal(res.ok, true);
  assert.equal(res.shelter.barricadeLevel, 2);

  const sil = applyCraftRecipe(inv, shelter, 'mod_pistol_silencer');
  assert.equal(sil.ok, true);
  assert.equal(sil.inventory.weaponMods.pistolSilencer, true);
  assert.ok(
    getEffectiveWeaponStats('pistol', sil.inventory).noiseRadius <
      getEffectiveWeaponStats('pistol', inv).noiseRadius
  );

  const kit = applyCraftRecipe(sil.inventory, shelter, 'barricade_kit');
  assert.equal(kit.ok, true);
  assert.equal(kit.inventory.barricadeKits, inv.barricadeKits + 1);

  const emptyInv = { ...inv, wood: 0, scrap: 0, cloth: 0, alcohol: 0, gunpowder: 0, herbs: 0 };
  assert.equal(canAffordRecipe(emptyInv, {
    id: 'bandage', name: 'x', description: 'y', category: 'supervivencia', cost: { cloth: 1, alcohol: 1 },
  }), false);
});

test('melee posture and crit scale with varilla and staggered targets', () => {
  const machete = getMeleeDamage('machete', 1, 1, false);
  const varilla = getMeleeDamage('varilla', 1, 1, false);
  const finisher = getMeleeDamage('machete', 3, 1, false);
  const staggered = getMeleeDamage('machete', 1, 1, true);
  assert.ok(varilla.postureDamage > machete.postureDamage);
  assert.ok(finisher.damage > machete.damage && finisher.isCrit);
  assert.ok(staggered.damage > machete.damage && staggered.isCrit);
});

test('headshot crit, disarm, laser mod, and execution eligibility work', () => {
  const inv = createInitialInventory();
  const laserInv = { ...inv, weaponMods: { ...inv.weaponMods, pistolLaser: true } };
  const head = computeRangedDamage('pistol', 'head', inv);
  const body = computeRangedDamage('pistol', 'torso', inv);
  const headLaser = computeRangedDamage('pistol', 'head', laserInv);
  assert.equal(head.isHeadshot, true);
  assert.equal(body.isHeadshot, false);
  assert.equal(headLaser.isHeadshot, true);
  assert.ok(headLaser.damage > head.damage);

  assert.equal(shouldDisarmOnHit('varilla', 'saqueador', false, false), true);
  assert.equal(shouldDisarmOnHit('machete', 'saqueador', false, true), true);
  assert.equal(shouldDisarmOnHit('machete', 'saqueador', false, false), false);
  assert.equal(canExecuteEnemy({ playerX: 0, playerZ: 0, enemyX: 0, enemyZ: 2, enemyState: 'stagger' }), true);
  assert.equal(canExecuteEnemy({ playerX: 0, playerZ: 0, enemyX: 0, enemyZ: 5, enemyState: 'stagger' }), false);
});

test('stealth takedown, auto-cover, and night detection modifiers work', () => {
  const base = {
    playerX: 0, playerZ: -1.8, enemyX: 0, enemyZ: 0, enemyYaw: 0, enemyState: 'patrol', isCrouching: true,
  };
  assert.equal(canStealthTakedown(base), true);
  assert.equal(canStealthTakedown({ ...base, isCrouching: false }), false);

  const wall: BoxObstacle = { id: 'b', x: 0, z: -1, w: 3, d: 0.9, h: 1.05, kind: 'barrier', vaultable: true };
  assert.equal(findAutoCover(0, -0.1, true, [wall]), true);

  const dayRate = computeDetectionRate({
    dist: 10, isCrouching: true, inCover: false, inToxicFog: false, enemyType: 'errante', ageGroup: 'adult', dotForward: 0.9, isNight: false,
  });
  const coverNightRate = computeDetectionRate({
    dist: 10, isCrouching: true, inCover: true, inToxicFog: false, enemyType: 'errante', ageGroup: 'adult', dotForward: 0.9, isNight: true,
  });
  assert.ok(coverNightRate < dayRate);
});

test('parkour vaults barrier, climbs ledge, and detects wall-run surface', () => {
  const barrier: BoxObstacle = { id: 'b', x: 0, z: -2, w: 3, d: 0.9, h: 1.05, kind: 'barrier', vaultable: true };
  const target = findVaultTarget(0, -0.8, 0, 0, -1, [barrier]);
  assert.ok(target && !target.isLedgeClimb);

  const ledge: BoxObstacle = { id: 'w', x: 0, z: -2.2, w: 3, d: 1.4, h: 2.3, kind: 'wall' };
  const climb = findVaultTarget(0, -0.8, 0, 0, -1, [ledge]);
  assert.ok(climb && climb.isLedgeClimb && climb.landY === 2.3);

  const sideWall: BoxObstacle = { id: 'sw', x: 1.2, z: 0, w: 0.8, d: 6, h: 4, kind: 'wall' };
  const wr = findWallRunTarget(0.1, 0, 0.5, 1, 0, [sideWall]);
  assert.ok(wr && wr.side === 1);
});

test('doors, build placement validation, Monserrate step-up, and storms behave properly', () => {
  const door: InteractiveDoorDef = {
    id: 'd1', hingeX: 0, hingeZ: 0, w: 0.2, d: 2, h: 2.4, orientation: 'ns', openDir: 1, label: 'Puerta',
  };
  assert.ok(findNearestDoor(1.5, 1.0, [door]));
  assert.equal(findNearestDoor(6, 6, [door]), null);

  const wall: BoxObstacle = { id: 'w', x: 0, z: 0, w: 2, d: 2, h: 3, kind: 'wall' };
  assert.equal(isValidBuildPlacement(0.5, 0.5, 0, [wall]), false);
  assert.equal(isValidBuildPlacement(6, 6, 0, [wall]), true);

  const step: BoxObstacle = { id: 's', x: 0, z: -32, w: 7, d: 2.4, h: 0.65, kind: 'terrace', climbable: true };
  const stepped = resolveCircleAABB(0, -32, 0, 0.45, [step]);
  assert.equal(stepped.floorY, 0.65);

  const night = getDayNightState(0.62);
  assert.ok(getLightningChancePerSec(night.rainTarget, true) > 0);
  assert.equal(getLightningChancePerSec(0.1, false), 0);
});

test('wave escalation and new Bogotá landmark zones match', () => {
  const w4 = getWaveComposition(4);
  assert.equal(w4.some((e) => e.type === 'bruto'), true);
  assert.equal(acquireAttackToken(2, 3), true);
  assert.equal(acquireAttackToken(3, 3), false);
  assert.equal(getZoneName(0, 20), 'El Refugio · La Loma');
  assert.equal(getZoneName(-20, 4), 'Farmacia La Candelaria');
  assert.equal(getZoneName(19, -3), 'Taller El Dorado');
  assert.equal(getZoneName(-19, -20), 'Estación Subterránea');
  assert.equal(getZoneName(0, -35, 1.3), 'Sendero a Monserrate');
  assert.equal(getZoneName(0, -55, 6.4), 'Ermita del cerro');
  const w5 = getWaveComposition(5);
  assert.equal(w5.some((e) => e.type === 'jefe'), true);
});

test('melee durability drain, broken penalty, tactical repair, and smoke/skill modifiers work', () => {
  const inv = createInitialInventory();
  const drained = drainMeleeDurability(100, true, false);
  const drainedSkill = drainMeleeDurability(100, true, true);
  assert.ok(drained < 100 && drainedSkill > drained);
  assert.ok(getDurabilityDamageMult(0) < getDurabilityDamageMult(100));

  const damagedInv = { ...inv, weaponDurability: { ...inv.weaponDurability, machete: 20 } };
  const repNormal = repairMeleeDurability(damagedInv, 'machete', false);
  const repEng = repairMeleeDurability(damagedInv, 'machete', true);
  assert.equal(repNormal.ok, true);
  assert.equal(repNormal.inventory.weaponDurability.machete, 80);
  assert.equal(repEng.inventory.weaponDurability.machete, 100);

  const bottleCraft = applyCraftRecipe(inv, createInitialShelter(), 'bottle_decoy');
  assert.equal(bottleCraft.ok, true);
  assert.equal(bottleCraft.inventory.bottles, inv.bottles + 2);

  const smokeCraft = applyCraftRecipe(inv, createInitialShelter(), 'smoke_grenade');
  assert.equal(smokeCraft.ok, true);
  assert.equal(smokeCraft.inventory.smokeGrenades, inv.smokeGrenades + 2);

  const smokeRate = computeDetectionRate({
    dist: 8, isCrouching: false, inCover: false, inToxicFog: false, inSmoke: true, enemyType: 'saqueador', ageGroup: 'adult', dotForward: 1,
  });
  assert.ok(smokeRate < 0);

  const flank = computeFlankTarget(10, 0, 0, 0, 1, 8);
  assert.ok(Math.abs(flank.z) > 3);

  const m = createRadioMission(0);
  assert.equal(m.progress, 0);
  assert.equal(m.completed, false);
});

test('difficulty presets, bleeding tick, reload durations, and mini-boss progression work', () => {
  assert.ok(DIFFICULTY_META.explorador.damageTakenMult < DIFFICULTY_META.superviviente.damageTakenMult);
  assert.ok(DIFFICULTY_META.realista.damageTakenMult > DIFFICULTY_META.superviviente.damageTakenMult);
  assert.ok(DIFFICULTY_META.realista.scoreMult > DIFFICULTY_META.explorador.scoreMult);

  const bleed = computeBleedingTick(2, 0.5);
  assert.equal(bleed.nextBleeding, 1.5);
  assert.ok(bleed.hpLoss > 0);
  assert.deepEqual(computeBleedingTick(0, 0.5), { nextBleeding: 0, hpLoss: 0 });

  assert.ok(getWeaponReloadDuration('ballesta') > getWeaponReloadDuration('pistol'));
  assert.equal(getWeaponReloadDuration('hacha'), 0);

  const w2 = getWaveComposition(2);
  const w4 = getWaveComposition(4);
  assert.equal(w2.some((e) => e.type === 'jefe'), true);
  assert.equal(w4.some((e) => e.type === 'jefe'), true);
  assert.equal(getBossMetaForWave(2).name, 'Acechador Alfa');
  assert.equal(getBossMetaForWave(4).name, 'Verdugo de la Séptima');
  assert.equal(getBossMetaForWave(5).name, 'Coloso de Monserrate');
});

test('hacha, ballesta, spore bomb crafting, Bogotá notes, ziplines, and new zones match', () => {
  assert.equal(isMeleeWeapon('hacha'), true);
  assert.equal(isMeleeWeapon('ballesta'), false);

  const inv = createInitialInventory();
  const shelter = createInitialShelter();
  assert.ok(inv.weaponDurability.hacha > 0);

  const sporeCraft = applyCraftRecipe(inv, shelter, 'spore_bomb');
  assert.equal(sporeCraft.ok, true);
  assert.ok(sporeCraft.inventory.sporeBombs > inv.sporeBombs);

  const boltCraft = applyCraftRecipe(sporeCraft.inventory, shelter, 'crossbow_bolts');
  assert.equal(boltCraft.ok, true);
  assert.ok(boltCraft.inventory.crossbowBolts > inv.crossbowBolts);

  assert.equal(STORY_NOTES.length, 21);
  assert.ok(ZIPLINES.length >= 1 && ZIPLINES[0].startY > ZIPLINES[0].endY);
  assert.equal(getZoneName(31, -1, 0), 'Parque Santander Inundado');
  assert.equal(getZoneName(10.6, -15, 2.8), 'Azoteas de la Séptima');
});


test('el arma pega en el punto de contacto de cada golpe', () => {
  for (const cooldown of [0.32, 0.56, 0.62]) {
    const at = swingContact(cooldown);
    assert.ok(at >= 0.11 && at < cooldown * 0.5);
    [0.55, 0.45, 0.28].forEach((c, i) => assert.ok(Math.abs(swingPose(at, cooldown, i + 1) - c) < 1e-9));
    assert.equal(swingPose(cooldown, cooldown, 1), 1);
  }
});
