import { describe, expect, it } from 'vitest';
import { OstrzeEngineState, type CustomSceneConfig } from '../src/engine-bridge/OstrzeEngineState';
import { ostrzeAudio } from '../src/game/audio/ostrzeAudio';
import { ORIGIN_DATA } from '../src/game/data/originData';
import * as ch1Maps from '../src/game/maps/chapter1Maps';
import * as ch2Maps from '../src/game/maps/chapter2Maps';
import * as proMaps from '../src/game/maps/prologueMaps';
import {
  BESTIARY_META,
  evaluateBestiaryEntries,
  getHunterLoreBonusDamage,
  getHunterLoreCritBonusPct,
  recordBestiaryKill
} from '../src/game/rules/bestiary';
import {
  formatEnemyResistances,
  getEnemyDamageMultiplier,
  resolveEnemyPixArtId
} from '../src/game/rules/combatEnemyMeta';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { tryTriggerAmbientBark } from '../src/game/rules/ambientBarks';
import { canUpgradeGear, isSmithShop, upgradeGearItem } from '../src/game/rules/blacksmithing';
import {
  isMoraleImmuneEnemy,
  resolveEnemyArchetype,
  resolveEnemyTacticalTier
} from '../src/game/rules/combatAi';
import { createRng } from '../src/game/rules/dice';
import { getStats } from '../src/game/rules/stats';
import { executeDialogueActions } from '../src/game/rules/dialogueEngine';
import { describeItemStatsAndComparison } from '../src/game/rules/itemComparison';
import { CAMP_RECIPES, canPerformCampRecipe, performCampRecipe } from '../src/game/rules/campCrafting';
import { resolveQuickBeltSlots, useCombatBeltItem } from '../src/game/rules/combatConsumables';
import {
  createCombatStatusSessionState,
  getPlayerStatusHitPenaltyPct,
  markPlayerStatusCured,
  tickPlayerCombatStatuses,
  tryApplyPlayerCombatStatus
} from '../src/game/rules/combatStatuses';
import { getEffectiveTravelMinutes, isUlfgrodLocation } from '../src/game/rules/travel';
import { advanceWorldTimeAndPhenomena, summarizePhenomenon } from '../src/game/rules/worldCycle';
import { applyShrineBlessing } from '../src/game/rules/slavicShrines';
import { resolveActiveWeaponManeuver } from '../src/game/rules/weaponManeuvers';
import { RELIKTY_ITEMS } from '../src/game/data/secretCachesAndRelics';
import { Chapter4bDirector } from '../src/game/scenes/Chapter4bDirector';

function collectClassicScenes(): Array<{ act: string; scene: CustomSceneConfig }> {
  const entries: Array<{ act: string; scene: CustomSceneConfig }> = [];
  const pushAll = (act: string, mod: Record<string, unknown>) => {
    for (const [name, fn] of Object.entries(mod)) {
      if (name.startsWith('create') && name.endsWith('Scene') && typeof fn === 'function') {
        entries.push({ act, scene: (fn as () => CustomSceneConfig)() });
      }
    }
  };
  pushAll('Prolog', proMaps);
  pushAll('Akt I', ch1Maps);
  pushAll('Akt II', ch2Maps);
  return entries;
}

function buildReachableSet(scene: CustomSceneConfig): Set<string> {
  const { width, height, tiles, props } = scene.map;
  const blocked = new Set<string>();
  for (const p of props) {
    if (!p.blocksMovement) continue;
    for (let dx = 0; dx < (p.sizeX || 1); dx++) {
      for (let dy = 0; dy < (p.sizeY || 1); dy++) {
        blocked.add(`${p.x + dx},${p.y + dy}`);
      }
    }
  }
  const visited = new Set<string>();
  const queue: Array<[number, number]> = [[scene.spawnX, scene.spawnY]];
  visited.add(`${scene.spawnX},${scene.spawnY}`);
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1]
  ];
  while (queue.length > 0) {
    const [cx, cy] = queue.shift()!;
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const key = `${nx},${ny}`;
      if (visited.has(key)) continue;
      const tile = tiles[ny]?.[nx];
      if (!tile || !tile.walkable) continue;
      if (blocked.has(key)) continue;
      visited.add(key);
      queue.push([nx, ny]);
    }
  }
  return visited;
}

function isNearReachable(
  reachable: Set<string>,
  x: number,
  y: number,
  sizeX = 1,
  sizeY = 1
): boolean {
  for (let px = x - 1; px <= x + sizeX; px++) {
    for (let py = y - 1; py <= y + sizeY; py++) {
      if (reachable.has(`${px},${py}`)) return true;
    }
  }
  return false;
}

describe('Act III–VI Boss Phase 2 Mechanics, Full Bestiary Coverage & Classic Maps BFS Audit', () => {
  it('executes concrete Phase 2 mechanics for Act III–VI bosses (reinforcements, Guard, AP surge, Vortex heal)', () => {
    const engine = new OstrzeEngineState();
    engine.registerCustomScene(ch1Maps.createWilczyBrodScene());
    engine.loadCustomScene('wilczy_brod');
    engine.combatState.active = true;
    engine.combatState.round = 2;

    const makeBoss = (id: string, name: string, hp: number, maxHp: number) => ({
      id,
      recipe: {
        id,
        name,
        title: 'Boss',
        equipment: { head: null, torso: 'torso_warden_brigandine', cloak: null, legs: 'legs_leather_boots', mainHand: null, offHand: null }
      } as never,
      x: 15.5,
      y: 15.5,
      z: 0,
      tileX: 15,
      tileY: 15,
      direction: 4 as const,
      isMoving: false,
      animFrame: 0,
      animTimer: 0,
      path: [],
      combat: {
        hp,
        maxHp,
        ap: 8,
        maxAp: 8,
        proficiencies: { blades: 80, axes_blunt: 75, runic_staffs: 75, unarmed_shield: 70 },
        isHostile: true,
        isAlive: true,
        xpReward: 250,
        lootTable: [],
        difficulty: 'very_hard' as const,
        aggroRadius: 6,
        dazedHeadTurns: 0,
        crippledLegsTurns: 0,
        defending: false
      }
    });

    // 1. Setnik Hauk: enters Guard + spawns reinforcements
    const hauk = makeBoss('boss_setnik_hauk', 'Setnik Hauk', 40, 100);
    engine.npcs.splice(0, engine.npcs.length, hauk);
    expect(engine.checkAndTriggerBossPhase2(hauk)).toBe(true);
    expect(hauk.combat.defending).toBe(true);
    expect(engine.npcs.length).toBeGreaterThan(1);

    // 2. Istota zza Gwiazd: heals via Vortex + gains +2 AP next turn
    const istota = makeBoss('boss_istota_wir', 'Istota zza Gwiazd', 60, 150);
    engine.npcs.splice(0, engine.npcs.length, istota);
    expect(engine.checkAndTriggerBossPhase2(istota)).toBe(true);
    expect(istota.combat.hp).toBeGreaterThan(60);

    // 3. Nieśpiący: enters Guard
    const niespiacy = makeBoss('boss_niespiacy_straznik', 'Nieśpiący — Strażnik Lochu', 50, 120);
    engine.npcs.splice(0, engine.npcs.length, niespiacy);
    expect(engine.checkAndTriggerBossPhase2(niespiacy)).toBe(true);
    expect(niespiacy.combat.defending).toBe(true);
  });

  it('tracks Act III–VI enemies and bosses in Bestiary with Hunter Lore & Master Tier progression', () => {
    expect(BESTIARY_META.length).toBeGreaterThanOrEqual(30);
    const state = createEmptyOstrzeState(ORIGIN_DATA, 4040);

    const act3To6Ids = [
      'straz_szklanna',
      'pelnomocnik_rdzenia',
      'jarnowski_strzelec',
      'setnik_hauk',
      'cesarski_weszyciel',
      'niespiacy_straznik',
      'sluga_wiru',
      'straznik_czarnego_szkla',
      'istota_wir'
    ];

    for (const id of act3To6Ids) {
      for (let i = 0; i < 6; i++) {
        recordBestiaryKill(state, id);
      }
      expect(getHunterLoreBonusDamage(state, id)).toBe(2);
      expect(getHunterLoreCritBonusPct(state, id)).toBe(5);
    }

    const entries = evaluateBestiaryEntries(state, ORIGIN_DATA);
    for (const id of act3To6Ids) {
      const entry = entries.find((e) => e.id === id);
      expect(entry, `Expected bestiary entry for ${id}`).toBeDefined();
      expect(entry?.unlocked).toBe(true);
      expect(entry?.masteryTier).toBe(2);
      expect(entry?.name).not.toBe(id);
    }
  });

  it('resolves canonical Act III–VI boss and rifleman attack voices in ostrzeAudio', () => {
    const ids = [
      'pelnomocnik_rdzenia',
      'niespiacy_straznik',
      'straznik_czarnego_szkla',
      'istota_wir',
      'jarnowski_strzelec',
      'setnik_hauk'
    ];
    for (const id of ids) {
      expect(ostrzeAudio.playEnemyAttackVoice(id), `Expected attack voice for ${id}`).toBe(true);
    }
  });

  it('applies elemental/star-metal resistances and .pix portraits to Act III–VI astral and Vortex enemies', () => {
    expect(getEnemyDamageMultiplier('istota_szklanna', 'gwiezdne', ORIGIN_DATA)).toBeGreaterThanOrEqual(1.25);
    expect(getEnemyDamageMultiplier('istota_szklanna', 'sieczne', ORIGIN_DATA)).toBeLessThan(1.0);
    expect(getEnemyDamageMultiplier('upior_schodow', 'ogien', ORIGIN_DATA)).toBeGreaterThan(1.4);
    expect(formatEnemyResistances('pelnomocnik', ORIGIN_DATA).length).toBeGreaterThanOrEqual(2);
    expect(formatEnemyResistances('sluga_wiru', ORIGIN_DATA).length).toBeGreaterThanOrEqual(2);

    expect(resolveEnemyPixArtId('boss_istota_wir', 'Istota zza Gwiazd')).toBeTruthy();
    expect(resolveEnemyPixArtId('boss_setnik_hauk', 'Setnik Hauk')).toBeTruthy();
    expect(resolveEnemyPixArtId('enemy_straz_szklanna_1', 'Strażnik Szklany')).toBeTruthy();
  });

  it('verifies walkable spawns and BFS-reachable NPCs & interactive props on all Prologue and Act I–II classic maps', () => {
    const scenes = collectClassicScenes();
    expect(scenes.length).toBeGreaterThanOrEqual(20);
    const issues: string[] = [];

    for (const { act, scene } of scenes) {
      const { width, height, tiles, props } = scene.map;
      const spawnTile = tiles[scene.spawnY]?.[scene.spawnX];
      if (!spawnTile || !spawnTile.walkable) {
        issues.push(`[${act}/${scene.id}] spawn (${scene.spawnX},${scene.spawnY}) not walkable`);
        continue;
      }
      const reachable = buildReachableSet(scene);

      for (const npc of scene.actors ?? []) {
        const tx = Math.floor(npc.tileX ?? npc.x);
        const ty = Math.floor(npc.tileY ?? npc.y);
        if (tx < 0 || ty < 0 || tx >= width || ty >= height) {
          issues.push(`[${act}/${scene.id}] NPC ${npc.id} out of bounds (${tx},${ty})`);
        } else if (!isNearReachable(reachable, tx, ty, 1, 1)) {
          issues.push(`[${act}/${scene.id}] NPC ${npc.id} at (${tx},${ty}) NOT reachable from spawn`);
        }
      }

      for (const prop of props) {
        if (!prop.interactive) continue;
        if (!isNearReachable(reachable, prop.x, prop.y, prop.sizeX || 1, prop.sizeY || 1)) {
          issues.push(
            `[${act}/${scene.id}] interactive prop ${prop.id} (${prop.name}) at (${prop.x},${prop.y}) NOT reachable from spawn`
          );
        }
      }
    }

    expect(issues, `Classic maps reachability issues:\n${issues.join('\n')}`).toEqual([]);
  });

  it('merges ORIGIN_DATA.enemies without duplicate IDs while preserving AI, loot, and balanced resistances', () => {
    const ids = ORIGIN_DATA.enemies.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);

    const sluga = ORIGIN_DATA.enemies.find((e) => e.id === 'sluga_wiru');
    expect(sluga?.ai).toBe('ranged');
    expect(sluga?.damageTaken?.gwiezdne).toBeGreaterThanOrEqual(1.25);

    const strzelec = ORIGIN_DATA.enemies.find((e) => e.id === 'jarnowski_strzelec');
    expect(strzelec?.ai).toBe('ranged');
    expect(strzelec?.hp).toBe(42);
  });

  it('gives Act III–VI bosses boss AI/tier on normal difficulty and marks constructs morale-immune', () => {
    for (const bossId of [
      'pelnomocnik_rdzenia',
      'setnik_hauk',
      'niespiacy_straznik',
      'straznik_czarnego_szkla',
      'istota_wir'
    ]) {
      const def = ORIGIN_DATA.enemies.find((e) => e.id === bossId);
      expect(resolveEnemyArchetype(bossId, def, 'normal')).toBe('boss');
      expect(resolveEnemyTacticalTier('wir_lysa_skala', bossId, 'normal')).toBe('boss');
    }

    for (const rangedId of ['jarnowski_strzelec', 'cesarski_kusznik', 'sluga_wiru']) {
      const def = ORIGIN_DATA.enemies.find((e) => e.id === rangedId);
      expect(resolveEnemyArchetype(rangedId, def, 'normal')).toBe('ranged_kiter');
    }

    for (const constructId of ['straz_szklanna', 'szeptacz', 'kustosz_kabli', 'sluga_wiru', 'straznik_progu']) {
      expect(isMoraleImmuneEnemy(constructId, constructId, false)).toBe(true);
    }
  });

  it('allows upgrading newly acquired Act III–V gear from +0 to +3 using late-game forge materials and recognizes traveling smith', () => {
    expect(isSmithShop('wedrowny_pogorze')).toBe(true);

    const state = createEmptyOstrzeState(ORIGIN_DATA, 5050);
    createCharacter(
      state,
      {
        name: 'Kowal',
        classId: 'miecz',
        attributes: { sila: 7, zrecznosc: 6, krzepa: 7, bystrosc: 6, rozum: 5, oglada: 5, fart: 5 },
        tagged: ['sieczna', 'medycyna', 'handel']
      },
      ORIGIN_DATA
    );
    state.character!.money = 2000;
    state.inventory.items.push(
      { id: 'miecz_mistrza', qty: 1 },
      { id: 'zlom_stalowy', qty: 10 },
      { id: 'stal_cesarska', qty: 3 }
    );

    expect(canUpgradeGear('miecz_mistrza', state, ORIGIN_DATA, 'smith').ok).toBe(true);
    expect(upgradeGearItem('miecz_mistrza', state, ORIGIN_DATA, 'smith').newTier).toBe(1);
    expect(upgradeGearItem('miecz_mistrza', state, ORIGIN_DATA, 'smith').newTier).toBe(2);
    expect(upgradeGearItem('miecz_mistrza', state, ORIGIN_DATA, 'smith').newTier).toBe(3);
  });

  it('triggers Act IVa hub barks for npc_wartownik_butow and npc_furman_front and preserves Ulfgrod patrol alert on save-load', () => {
    for (const npcId of ['npc_wartownik_butow', 'npc_furman_front']) {
      const npc = {
        id: npcId,
        tileX: 5,
        tileY: 5,
        x: 5,
        y: 5,
        speechBubbleText: undefined as string | undefined,
        speechBubbleTimer: 0
      } as unknown as Parameters<typeof tryTriggerAmbientBark>[0]['npcs'][number];
      const bark = tryTriggerAmbientBark({
        sceneId: 'oboz_wronia',
        playerX: 5,
        playerY: 5,
        npcs: [npc],
        combatActive: false,
        modalOpen: false,
        randomFn: () => 0
      });
      expect(bark?.npcId).toBe(npcId);
      expect(bark?.text.length).toBeGreaterThan(5);
    }

    const engine = new OstrzeEngineState();
    const state = createEmptyOstrzeState(ORIGIN_DATA, 6060);
    createCharacter(
      state,
      {
        name: 'Cień',
        classId: 'wlocznia',
        attributes: { sila: 7, zrecznosc: 6, krzepa: 7, bystrosc: 6, rozum: 5, oglada: 5, fart: 5 },
        tagged: ['drzewcowa', 'skradanie', 'medycyna']
      },
      ORIGIN_DATA
    );
    state.vars.ulfgrod_patrol_alert = 2;

    const dir = new Chapter4bDirector({
      engine,
      state,
      data: ORIGIN_DATA,
      rng: createRng(6060)
    });
    dir.resetRuntimeState();
    expect(state.vars.ulfgrod_patrol_alert).toBe(2);
    dir.restoreFromSave('ulfgrod');
    expect(dir.patrolAlertLevel).toBe(2);
    expect(state.vars.ulfgrod_patrol_alert).toBe(2);
  });

  it('uses only valid stats.ts modifier keys on all secret-cache relics and applies hitChance & ostrze_ognia effects', () => {
    const validKeys = new Set<string>([
      ...ORIGIN_DATA.attributes.map((a) => a.id),
      ...ORIGIN_DATA.skills.map((s) => s.id),
      'hpMax',
      'ap',
      'carry',
      'defense',
      'rangedHitChance',
      'meleeHitChance',
      'critChance',
      'fleeChance',
      'initiative',
      'armor',
      'damage',
      'resist_strach',
      'resist_ogluszenie',
      'resist_rozkojarzenie'
    ]);

    for (const relic of RELIKTY_ITEMS) {
      for (const key of Object.keys(relic.modifiers ?? {})) {
        expect(validKeys.has(key), `Relic ${relic.id} has unknown modifier "${key}"`).toBe(true);
      }
    }

    const state = createEmptyOstrzeState(ORIGIN_DATA, 7070);
    createCharacter(
      state,
      {
        name: 'Relikwiarz',
        classId: 'miecz',
        attributes: { sila: 7, zrecznosc: 6, krzepa: 7, bystrosc: 6, rozum: 5, oglada: 5, fart: 5 },
        tagged: ['sieczna', 'medycyna', 'handel']
      },
      ORIGIN_DATA
    );
    const base = getStats(state, ORIGIN_DATA);

    state.inventory.equipped.talizman = 'relikt_sygnatura_chorazego';
    state.inventory.equipped.pas = 'relikt_pas_przemytnika_stolica';
    state.inventory.equipped.rece = 'relikt_karwasze_saperow';
    const withRelics = getStats(state, ORIGIN_DATA);
    expect(withRelics.skills.wymowa).toBe(base.skills.wymowa + 10);
    expect(withRelics.skills.drzewcowa).toBe(base.skills.drzewcowa + 8);
    expect(withRelics.derived.defense).toBe(base.derived.defense + 10);

    state.character!.effects.push(
      { id: 'strach', remainingHours: 2, stacks: 1 },
      { id: 'ostrze_ognia', remainingHours: 3, stacks: 1 }
    );
    const withEffects = getStats(state, ORIGIN_DATA);
    expect(withEffects.derived.meleeHitChance).toBe(withRelics.derived.meleeHitChance - 15);
    expect(withEffects.derived.rangedHitChance).toBe(withRelics.derived.rangedHitChance - 15);
    expect(withEffects.derived.bonusDamage).toBe(withRelics.derived.bonusDamage + 3);
  });

  it('executes meal, unequipItem, hint, and search dialogue actions, provides objectives for every quest, and formats Polish item labels', () => {
    const state = createEmptyOstrzeState(ORIGIN_DATA, 8080);
    createCharacter(
      state,
      {
        name: 'Wędrowiec',
        classId: 'miecz',
        attributes: { sila: 7, zrecznosc: 6, krzepa: 7, bystrosc: 6, rozum: 5, oglada: 5, fart: 5 },
        tagged: ['sieczna', 'medycyna', 'handel']
      },
      ORIGIN_DATA
    );
    state.character!.hp = 10;
    state.character!.effects.push({ id: 'glod', stacks: 1 });
    state.inventory.equipped.bron = 'miecz_krotki';

    executeDialogueActions(
      [
        { unequipItem: 'miecz_krotki' },
        { meal: 15 },
        { hint: 'ostatnia_strazica' },
        { search: 25 }
      ],
      state,
      ORIGIN_DATA
    );

    expect(state.inventory.equipped.bron).toBeUndefined();
    expect(state.character!.hp).toBe(25);
    expect(state.character!.effects.some((e) => e.id === 'glod')).toBe(false);
    expect(state.character!.effects.some((e) => e.id === 'najedzony')).toBe(true);
    expect(state.world.knownPlaces).toContain('ostatnia_strazica');
    expect(state.vars.search).toBe(25);

    for (const q of ORIGIN_DATA.quests) {
      expect(q.objectives?.length ?? 0, `Quest ${q.id} missing objectives`).toBeGreaterThan(0);
    }

    const oberog = ORIGIN_DATA.items.find((i) => i.id === 'oberog_krwawienia');
    const summary = describeItemStatsAndComparison(oberog, state, ORIGIN_DATA);
    expect(summary.statBadges.some((b) => b.includes('Odp. Krwawienie'))).toBe(true);
  });

  it('grants full quest onComplete rewards, lets odtrutka cure zatrucie, tempers bron at campfire, and avoids infinite oil stacking', () => {
    const state = createEmptyOstrzeState(ORIGIN_DATA, 9090);
    createCharacter(
      state,
      {
        name: 'Alchemik',
        classId: 'miecz',
        attributes: { sila: 7, zrecznosc: 6, krzepa: 7, bystrosc: 6, rozum: 5, oglada: 5, fart: 5 },
        tagged: ['sieczna', 'medycyna', 'handel']
      },
      ORIGIN_DATA
    );

    // 1. Quest onComplete executes giveItem, setFlag, reveal, hint (not only money/xp)
    executeDialogueActions(
      [
        { completeQuest: 'szara_trzcina' },
        { completeQuest: 'amulet_z_ruin' },
        { completeQuest: 'list_do_lesniczego' },
        { completeQuest: 'zboze_dla_mlyna' }
      ],
      state,
      ORIGIN_DATA
    );
    expect(state.inventory.items.find((i) => i.id === 'napar_ziol')?.qty).toBeGreaterThanOrEqual(2);
    expect(state.flags.technologia_wiedza).toBe(true);
    expect(state.world.knownPlaces).toContain('ruiny_straznicy');
    expect(state.world.knownPlaces).toContain('trakt_kupiecki');

    // 2. Campfire field tempering targets canonical 'bron' slot
    state.inventory.equipped = { bron: 'miecz_krotki' };
    state.inventory.items.push(
      { id: 'zlom_stalowy', qty: 3 },
      { id: 'kly_wilcze', qty: 1 }
    );
    const temperRecipe = CAMP_RECIPES.find((r) => r.id === 'camp_field_temper')!;
    expect(canPerformCampRecipe(state, ORIGIN_DATA, temperRecipe).ok).toBe(true);
    const temperRes = performCampRecipe({
      state,
      data: ORIGIN_DATA,
      rng: createRng(9090),
      recipeId: 'camp_field_temper'
    });
    expect(temperRes.ok).toBe(true);
    expect(state.inventory.gearUpgrades?.miecz_krotki).toBe(1);

    // 3. Odtrutka (removes: ['trucizna']) recognizes & cures combat status 'zatrucie'
    const statusSession = createCombatStatusSessionState();
    const applied = tryApplyPlayerCombatStatus({
      state,
      session: statusSession,
      statusId: 'zatrucie',
      chancePct: 100,
      currentRound: 1,
      allowStatusEffects: true,
      sourceName: 'Żmija',
      rng: () => 0
    });
    expect(applied.applied).toBe(true);
    state.inventory.items.push({ id: 'odtrutka', qty: 1 });
    const slots = resolveQuickBeltSlots(state, ORIGIN_DATA, 6, {
      playerHp: state.character!.hp,
      playerMaxHp: getStats(state, ORIGIN_DATA).derived.hpMax,
      hasLivingEnemy: true
    });
    const remedySlot = slots.find((s) => s?.itemId === 'odtrutka');
    expect(remedySlot).toBeTruthy();
    expect(remedySlot?.canUse).toBe(true);

    markPlayerStatusCured(statusSession, 'trucizna', 1);
    expect(statusSession.activeTurns.zatrucie).toBeUndefined();
    expect(statusSession.immuneUntilRound.zatrucie).toBeGreaterThan(1);

    // 4. Using loj_do_ostrza twice in combat does not infinitely stack customDamageBonus
    const engine = new OstrzeEngineState();
    engine.syncFromOstrzeState(state, ORIGIN_DATA);
    engine.combatState.active = true;
    engine.player.combat!.ap = 10;
    const baseBonus = engine.player.combat!.customDamageBonus ?? 0;

    state.inventory.items.push({ id: 'loj_do_ostrza', qty: 2 });
    const beltWithOil = resolveQuickBeltSlots(state, ORIGIN_DATA, 10, {
      playerHp: engine.player.combat!.hp,
      playerMaxHp: engine.player.combat!.maxHp,
      hasLivingEnemy: true
    });
    const oilSlotIdx = beltWithOil.findIndex((s) => s?.itemId === 'loj_do_ostrza');
    expect(oilSlotIdx).toBeGreaterThanOrEqual(0);

    const firstUse = useCombatBeltItem({
      state,
      data: ORIGIN_DATA,
      rng: createRng(9090),
      engine,
      slotIndex: oilSlotIdx
    });
    expect(firstUse.used).toBe(true);
    const afterFirst = engine.player.combat!.customDamageBonus ?? 0;
    expect(afterFirst).toBe(baseBonus + 2);

    const secondUse = useCombatBeltItem({
      state,
      data: ORIGIN_DATA,
      rng: createRng(9090),
      engine,
      slotIndex: oilSlotIdx
    });
    expect(secondUse.used).toBe(true);
    const afterSecond = engine.player.combat!.customDamageBonus ?? 0;
    expect(afterSecond).toBe(afterFirst);
  });

  it('scales combat proficiency accurately for spear (runic_staffs), bow/crossbow (strzelecka), firearms (proch), and unarmed (wrecz)', () => {
    const engine = new OstrzeEngineState();
    const state = createEmptyOstrzeState(ORIGIN_DATA, 9191);
    createCharacter(
      state,
      {
        name: 'Strzelec',
        classId: 'wlocznia',
        attributes: { sila: 6, zrecznosc: 7, krzepa: 6, bystrosc: 7, rozum: 5, oglada: 5, fart: 5 },
        tagged: ['drzewcowa', 'strzelecka', 'proch']
      },
      ORIGIN_DATA
    );

    // 1. Spear (drzewcowa) maps to runic_staffs and grows when drzewcowa increases
    state.inventory.equipped.bron = 'para_wloczni';
    engine.syncFromOstrzeState(state, ORIGIN_DATA);
    const spearProfLow = engine.player.combat!.proficiencies.runic_staffs;
    state.character!.skillPoints.drzewcowa = (state.character!.skillPoints.drzewcowa ?? 0) + 40;
    engine.syncFromOstrzeState(state, ORIGIN_DATA);
    expect(engine.player.combat!.proficiencies.runic_staffs).toBeGreaterThan(spearProfLow);
    expect(engine.player.recipe.equipment.mainHand).toBe('weapon_astral_staff');

    // 2. Firearm (proch) equips ranged visual and scales blades proficiency with proch (not sieczna)
    state.inventory.equipped.bron = 'rusznica';
    engine.syncFromOstrzeState(state, ORIGIN_DATA);
    expect(engine.player.recipe.equipment.mainHand).toBe('weapon_hunting_bow');
    const prochProfLow = engine.player.combat!.proficiencies.blades;
    state.character!.skillPoints.proch = (state.character!.skillPoints.proch ?? 0) + 45;
    engine.syncFromOstrzeState(state, ORIGIN_DATA);
    expect(engine.player.combat!.proficiencies.blades).toBeGreaterThan(prochProfLow);

    // 3. Unarmed / brass knuckles (wrecz) uses unarmed_shield proficiency
    state.inventory.equipped.bron = 'kastet';
    engine.syncFromOstrzeState(state, ORIGIN_DATA);
    expect(engine.player.recipe.equipment.mainHand).toBeNull();
    const unarmedLow = engine.player.combat!.proficiencies.unarmed_shield;
    state.character!.skillPoints.wrecz = (state.character!.skillPoints.wrecz ?? 0) + 45;
    engine.syncFromOstrzeState(state, ORIGIN_DATA);
    expect(engine.player.combat!.proficiencies.unarmed_shield).toBeGreaterThan(unarmedLow);

    // 4. mgla_ciszy dampens firearms (proch) and noc_bez_gwiazd empowers wraiths
    engine.activeCustomSceneId = 'wilczy_brod';
    state.inventory.equipped.bron = 'rusznica';
    state.world.activePhenomenon = null;
    engine.syncFromOstrzeState(state, ORIGIN_DATA);
    const clearShot = engine.getActorCombatant(engine.player);
    state.world.activePhenomenon = 'mgla_ciszy';
    const fogShot = engine.getActorCombatant(engine.player);
    expect(fogShot.derived.activeProficiency).toBeLessThan(clearShot.derived.activeProficiency);
    expect(fogShot.derived.maxDamage).toBeLessThan(clearShot.derived.maxDamage);

    const wraithActor = {
      ...engine.player,
      id: 'enemy_upior_1',
      recipe: { ...engine.player.recipe, name: 'Upiór' }
    };
    state.world.activePhenomenon = null;
    const clearWraith = engine.getActorCombatant(wraithActor);
    state.world.activePhenomenon = 'noc_bez_gwiazd';
    const starlessWraith = engine.getActorCombatant(wraithActor);
    expect(starlessWraith.derived.maxDamage).toBe(clearWraith.derived.maxDamage + 2);
    expect(starlessWraith.derived.activeProficiency).toBeGreaterThan(clearWraith.derived.activeProficiency);
  });

  it('supports zamroczenie/ogluszenie combat status, travel phenomenon modifiers, and Ulfgrod-scoped alert', () => {
    const state = createEmptyOstrzeState(ORIGIN_DATA, 404);
    createCharacter(
      state,
      {
        name: 'Adept',
        classId: 'miecz',
        attributes: { sila: 6, zrecznosc: 7, krzepa: 6, bystrosc: 6, rozum: 6, oglada: 5, fart: 5 },
        tagged: ['sieczna', 'skradanie', 'medycyna']
      },
      ORIGIN_DATA
    );

    // 1. zamroczenie/ogluszenie status works end-to-end with -1 AP, -10% hit, and anti-stunlock immunity
    const session = createCombatStatusSessionState();
    const dazed = tryApplyPlayerCombatStatus({
      state,
      session,
      statusId: 'ogluszenie',
      chancePct: 100,
      currentRound: 1,
      allowStatusEffects: true,
      sourceName: 'Bandyta',
      rng: () => 0.1
    });
    expect(dazed.applied).toBe(true);
    expect(dazed.statusId).toBe('zamroczenie');
    expect(getPlayerStatusHitPenaltyPct(state, session)).toBe(10);

    const tick = tickPlayerCombatStatuses({ state, session, currentRound: 2, rng: () => 0.5 });
    expect(tick.apPenalty).toBe(1);
    expect(tick.expiredStatuses).toContain('zamroczenie');
    expect(getPlayerStatusHitPenaltyPct(state, session)).toBe(0);

    // Anti-stunlock blocks immediate reapplication on round 3
    const blocked = tryApplyPlayerCombatStatus({
      state,
      session,
      statusId: 'zamroczenie',
      chancePct: 100,
      currentRound: 3,
      allowStatusEffects: true,
      sourceName: 'Bandyta',
      rng: () => 0.01
    });
    expect(blocked.applied).toBe(false);
    expect(blocked.reason).toBe('immune');

    // 2. Active phenomena world.travel ('slow' / 'dangerous') scale travel duration and summary
    state.world.activePhenomenon = null;
    expect(getEffectiveTravelMinutes(80, state, ORIGIN_DATA)).toBe(80);
    state.world.activePhenomenon = 'ulewa';
    expect(getEffectiveTravelMinutes(80, state, ORIGIN_DATA)).toBe(100);
    expect(summarizePhenomenon('ulewa', ORIGIN_DATA)).toContain('Wolniejsza podróż');
    state.world.activePhenomenon = 'burza_iskier';
    expect(getEffectiveTravelMinutes(80, state, ORIGIN_DATA)).toBe(90);
    expect(summarizePhenomenon('burza_iskier', ORIGIN_DATA)).toContain('Groźny trakt');

    // 3. Ulfgrod alert scope helper matches Act IVb only
    expect(isUlfgrodLocation('ulfgrod')).toBe(true);
    expect(isUlfgrodLocation('zaulek_szklarzy')).toBe(true);
    expect(isUlfgrodLocation('loch_pod_palacem')).toBe(false);
    expect(isUlfgrodLocation('przystan_jarnowo')).toBe(false);
  });

  it('activates wrecz maneuver, resets Mokosz sleep debt, scales throwables with miotanie, and records throwable kills', () => {
    const state = createEmptyOstrzeState(ORIGIN_DATA, 808);
    createCharacter(
      state,
      {
        name: 'Brawler',
        classId: 'miecz',
        attributes: { sila: 6, zrecznosc: 7, krzepa: 6, bystrosc: 6, rozum: 6, oglada: 5, fart: 5 },
        tagged: ['sieczna', 'wrecz', 'miotanie']
      },
      ORIGIN_DATA
    );

    // 1. Unarmed/knuckles (wrecz) resolves Cios w Splot instead of class sword fallback
    state.inventory.equipped.bron = 'kastet';
    expect(resolveActiveWeaponManeuver(state, ORIGIN_DATA).id).toBe('cios_w_splot');

    // 2. Mokosz shrine clears fatigue AND resets hours_without_sleep so fatigue does not return after 2h
    state.vars.hours_without_sleep = 20;
    state.character!.effects.push({ id: 'zmeczenie', stacks: 1, remainingHours: 12 });
    const blessed = applyShrineBlessing(state, 'mokosz', 35);
    expect(blessed.applied).toBe(true);
    expect(state.vars.hours_without_sleep).toBe(0);
    const tick = advanceWorldTimeAndPhenomena({
      state,
      data: ORIGIN_DATA,
      rng: createRng(12),
      deltaMinutes: 120
    });
    expect(tick.fatigueApplied).toBe(false);
    expect(state.character!.effects.some((e) => e.id === 'zmeczenie')).toBe(false);

    // 3. Throwable scales with miotanie and records Bestiary kill + triggers onCombatEnded('victory')
    const engine = new OstrzeEngineState();
    engine.syncFromOstrzeState(state, ORIGIN_DATA);
    state.character!.skillPoints.miotanie = 40;
    state.inventory.items.push({ id: 'flasza_oleju', qty: 1 });
    state.inventory.quickBelt = [null, null, null, 'flasza_oleju'];

    let endedOutcome: string | null = null;
    engine.onCombatEnded = (outcome) => {
      endedOutcome = outcome;
    };
    const enemy = {
      ...engine.player,
      id: 'enemy_wilk_throw',
      tileX: engine.player.tileX + 2,
      tileY: engine.player.tileY,
      x: engine.player.x + 2,
      y: engine.player.y,
      recipe: { ...engine.player.recipe, name: 'Wilk' },
      combat: {
        ...engine.player.combat!,
        hp: 4,
        maxHp: 14,
        isHostile: true,
        isAlive: true
      }
    };
    engine.npcs.splice(0, engine.npcs.length, enemy);
    engine.combatState.active = true;
    engine.combatState.selectedTargetId = enemy.id;
    engine.player.combat!.ap = 6;

    const throwRes = useCombatBeltItem({
      state,
      data: ORIGIN_DATA,
      rng: createRng(77),
      engine,
      slotIndex: 3
    });
    expect(throwRes.used).toBe(true);
    expect(throwRes.message).toContain('Miotanie');
    expect(enemy.combat.isAlive).toBe(false);
    expect(endedOutcome).toBe('victory');
    expect(state.vars['bestiary_kills_wilk'] ?? 0).toBeGreaterThanOrEqual(1);
  });
});
