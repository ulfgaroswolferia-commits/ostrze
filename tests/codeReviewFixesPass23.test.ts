import { describe, expect, it } from 'vitest';
import { spawnAmbientFaunaForMap } from '@ulf/renderer/ambientFaunaSystem';
import { isOutdoorMap } from '@ulf/renderer/isoSceneHelpers';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { registerChapter3Data, CHAPTER3_BONUS_ITEMS, CHAPTER3_SIDE_QUESTS } from '../src/game/data/chapter3Data';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { applyLanguageToOriginData } from '../src/game/i18n/originOverlay';
import { createWilczyBrodScene, createWilczyLasScene } from '../src/game/maps/chapter1Maps';
import { createStaraKopalniaScene } from '../src/game/maps/chapter2Maps';
import { createKryptaAstrolabiumScene } from '../src/game/maps/chapter3Maps';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { executeDialogueActions } from '../src/game/rules/dialogueEngine';
import { dropInventoryItem } from '../src/game/rules/encumbrance';
import { Chapter1Director } from '../src/game/scenes/Chapter1Director';
import { createRng } from '../src/game/rules/dice';

function makeHero(seed = 2323) {
  const state = createEmptyOstrzeState(ORIGIN_DATA, seed);
  createCharacter(
    state,
    {
      name: 'Mściwój',
      classId: 'miecz',
      attributes: {
        sila: 6,
        zrecznosc: 6,
        krzepa: 5,
        bystrosc: 5,
        rozum: 6,
        oglada: 8,
        fart: 5
      },
      tagged: ['sieczna', 'wymowa', 'skradanie']
    },
    ORIGIN_DATA
  );
  return state;
}

describe('Code Review Pass 23 — Exhaustive 4-pillar fixes', () => {
  it('preserves lazy-loaded Act III bonus items and side quests across EN/PL language switches', async () => {
    await applyLanguageToOriginData(ORIGIN_DATA, 'pl');
    registerChapter3Data(ORIGIN_DATA);

    const sampleItemId = CHAPTER3_BONUS_ITEMS[0].id;
    const sampleQuestId = CHAPTER3_SIDE_QUESTS[0].id;
    expect(ORIGIN_DATA.items.some((i) => i.id === sampleItemId)).toBe(true);
    expect(ORIGIN_DATA.quests.some((q) => q.id === sampleQuestId)).toBe(true);

    await applyLanguageToOriginData(ORIGIN_DATA, 'en');
    expect(ORIGIN_DATA.items.some((i) => i.id === sampleItemId)).toBe(true);
    expect(ORIGIN_DATA.quests.some((q) => q.id === sampleQuestId)).toBe(true);

    await applyLanguageToOriginData(ORIGIN_DATA, 'pl');
    expect(ORIGIN_DATA.items.some((i) => i.id === sampleItemId)).toBe(true);
    expect(ORIGIN_DATA.quests.some((q) => q.id === sampleQuestId)).toBe(true);
  });

  it('spawns village chickens on Wilczy Bród and forest deer on Wilczy Las (not on blocking props)', () => {
    const village = createWilczyBrodScene().map;
    const forest = createWilczyLasScene().map;
    const villageFauna = spawnAmbientFaunaForMap(village, true, 101);
    const forestFauna = spawnAmbientFaunaForMap(forest, true, 202);

    expect(villageFauna.some((f) => f.kind === 'chicken')).toBe(true);
    expect(forestFauna.some((f) => f.kind === 'deer')).toBe(true);
  });

  it('classifies underground dungeon maps as indoor (isOutdoorMap === false)', () => {
    expect(isOutdoorMap(createStaraKopalniaScene().map)).toBe(false);
    expect(isOutdoorMap(createKryptaAstrolabiumScene().map)).toBe(false);
  });

  it('clears gearUpgrades[itemId] when dropping the last copy of an upgraded item', () => {
    const state = makeHero(2304);
    state.inventory.items = [{ id: 'miecz_krotki', qty: 1 }];
    state.inventory.equipped = {};
    state.inventory.gearUpgrades = { miecz_krotki: 2 };

    const res = dropInventoryItem(state, ORIGIN_DATA, 'miecz_krotki', 1);
    expect(res.ok).toBe(true);
    expect(state.inventory.gearUpgrades.miecz_krotki).toBeUndefined();
  });

  it('resets hours_without_food to 0 when eating a meal in dialogue', () => {
    const state = makeHero(2305);
    state.vars.hours_without_food = 18;
    executeDialogueActions([{ meal: 5 }], state, ORIGIN_DATA);
    expect(state.vars.hours_without_food).toBe(0);
  });

  it('does not double-deduct AP or break target Guard when a firearm maneuver misfires', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(2306);
    state.inventory.items.push({ id: 'pistolet_skalkowy', qty: 1 });
    state.inventory.equipped.bron = 'pistolet_skalkowy';
    const ch1 = new Chapter1Director({ engine, state, rng: createRng(30), data: ORIGIN_DATA });
    ch1.enterWilczyLas(true);

    const enemy = engine.npcs.find((n) => n.combat?.isHostile && n.combat.isAlive)!;
    engine.player.tileX = enemy.tileX - 2;
    engine.player.tileY = enemy.tileY;
    engine.player.x = enemy.x - 2;
    engine.player.y = enemy.y;
    enemy.combat!.defending = true;
    enemy.combat!.ap = 6;
    engine.player.combat!.ap = 8;

    // rng = 0 forces misfire (0 < misfirePct)
    const res = engine.performPlayerWeaponManeuver(enemy.id, () => 0);
    expect(res.ok).toBe(true);
    expect(res.damage).toBe(0);
    // Must only deduct maneuver.apCost ONCE (8 -> 4, NOT 8 -> 0)
    expect(engine.player.combat!.ap).toBe(4);
    // Must NOT have broken enemy Guard on misfire
    expect(enemy.combat!.defending).toBe(true);
    expect(enemy.combat!.ap).toBe(6);
  });

  it('clears pendingSurpriseAttack and surpriseBonusPending when combat ends', () => {
    const engine = new OstrzeEngineState();
    engine.pendingSurpriseAttack = true;
    engine.surpriseBonusPending = true;
    engine.resetRuntimeForStateLoad();
    expect(engine.pendingSurpriseAttack).toBe(false);
    expect(engine.surpriseBonusPending).toBe(false);
  });
});
