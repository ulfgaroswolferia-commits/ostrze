import { generateRandomCharacterRecipe } from '@ulf/assets/characterBakery';
import { createDefaultProficiencies } from '@ulf/rpg/combatSystem';
import type { ActorEntity } from '@ulf/rpg/gameLoop';
import type { OstrzeEngineState } from '../../engine-bridge/OstrzeEngineState';
import { findOriginEnemy } from '../data/originData';
import type {
  OriginGameData,
  OriginTravelEventDef,
  OriginTravelSceneDef,
  OstrzeGameState
} from '../data/originTypes';
import { createRoadEncounterArenaScene } from '../maps/randomEncounterMaps';
import { evaluateCondition } from '../rules/conditions';
import { executeDialogueActions, startOstrzeDialogue } from '../rules/dialogueEngine';
import { clockOf } from '../rules/time';
import type { OstrzeModalUi } from '../ui/OstrzeModalUi';

export interface RoadEncounterCombatLaunch {
  encounterId: string;
  scene: OriginTravelSceneDef;
  destId: string;
  afterVictoryText?: string;
  afterFleeText?: string;
  onContinueSteps?: () => void;
}

export interface RoadEncounterRunnerDeps {
  engine: OstrzeEngineState;
  state: OstrzeGameState;
  data: OriginGameData;
  ui?: OstrzeModalUi;
  onSyncHero: () => void;
  onArrive: (destId: string) => void;
  onStartCombat: (launch: RoadEncounterCombatLaunch) => void;
}

const NON_HUMAN_ROAD_ENEMIES = new Set([
  'wilk',
  'dzik',
  'zmija_lesna',
  'blednik',
  'skrzat_zlosnik',
  'utopiec',
  'upior_zwiadowca',
  'upior_nocy',
  'pies',
  'straz_szklanna',
  'straznik_progu',
  'szeptacz',
  'kustosz_kabli',
  'upior_schodow',
  'sluga_wiru'
]);

/**
 * Spawns a spacious 30×26 – 32×26 2.5D road encounter arena (wolf pack clearing,
 * rocky viper nest, or merchant caravan ambush highway) with well-spaced 3D AA enemies.
 */
export function launchRoadEncounterCombatArena(
  engine: OstrzeEngineState,
  data: OriginGameData,
  encounterId: string,
  sc: OriginTravelSceneDef
): ActorEntity[] {
  const specs = sc.enemies ?? [{ id: 'wilk', count: 2 }];
  const enemyIds = specs.map((s) => s.id);
  const roadScene = createRoadEncounterArenaScene(encounterId, enemyIds);
  engine.registerCustomScene(roadScene);
  engine.loadCustomScene(roadScene.id);
  engine.npcs.length = 0;

  const spawned: ActorEntity[] = [];
  let idx = 0;
  for (const spec of specs) {
    const enemyDef = findOriginEnemy(spec.id, data);
    const count = Math.max(1, spec.count ?? 1);
    for (let c = 0; c < count; c++) {
      const x = 16 + (idx % 3) * 3;
      const y = 9 + Math.floor(idx / 3) * 4 + (idx % 2);
      const z = engine.map.tiles[y]?.[x]?.z ?? 0;
      const actorId = `travel_enemy_${spec.id}_${idx}`;
      const recipe = generateRandomCharacterRecipe(900 + idx * 17, actorId);
      recipe.name = enemyDef?.name ?? spec.id;
      recipe.title = 'Zasadzka na trakcie';
      const isNonHuman = NON_HUMAN_ROAD_ENEMIES.has(spec.id);
      recipe.id = actorId;
      recipe.equipment = {
        head: isNonHuman ? null : 'helm_shadow_hood',
        torso: 'torso_przeszywanica',
        cloak: null,
        legs: 'legs_leather_boots',
        mainHand: isNonHuman ? null : 'weapon_iron_longsword',
        offHand: null
      };
      const hp = enemyDef?.hp ?? 18;
      spawned.push({
        id: actorId,
        recipe,
        tileX: x,
        tileY: y,
        x: x + 0.5,
        y: y + 0.5,
        z,
        direction: 4,
        path: [],
        isMoving: false,
        animFrame: 0,
        animTimer: 0,
        dialogueId: undefined,
        combat: {
          hp,
          maxHp: hp,
          ap: 7,
          maxAp: 7,
          proficiencies: createDefaultProficiencies(),
          isHostile: true,
          isAlive: true,
          xpReward: enemyDef?.xp ?? 20,
          lootTable: [],
          difficulty: 'normal',
          aggroRadius: 18,
          dazedHeadTurns: 0,
          crippledLegsTurns: 0,
          defending: false
        }
      });
      idx += 1;
    }
  }

  for (const enemy of spawned) {
    engine.npcs.push(enemy);
  }
  return spawned;
}

/**
 * Executes a multi-step travel encounter (`dialogue`, `combat`, `shop`, `narration`)
 * and continues seamlessly to the destination once all steps resolve.
 */
export function runRoadTravelEncounter(
  ev: OriginTravelEventDef,
  destId: string,
  deps: RoadEncounterRunnerDeps
): void {
  const { engine, state, data, ui, onSyncHero, onArrive, onStartCombat } = deps;
  if (ev.kind === 'weather' && typeof ev.phenomenon === 'string' && ev.phenomenon.length > 0) {
    state.world.activePhenomenon = ev.phenomenon;
    const phDef = data.phenomena.find((p) => p.id === ev.phenomenon);
    const phLabel = phDef?.name ?? ev.phenomenon;
    engine.addLog(`🌦️ Zmiana pogody w trakcie marszu: ${phLabel}.`, 'important');
    ui?.showToast(`🌦️ Nadciąga zjawisko: ${phLabel}`, 'info');
    onSyncHero();
    onArrive(destId);
    return;
  }
  const scenes = ev.scenes ?? [];
  if (scenes.length === 0) {
    onArrive(destId);
    return;
  }

  const skippedSceneIds = new Set<string>();

  const runStep = (idx: number): void => {
    if (idx >= scenes.length) {
      onArrive(destId);
      return;
    }
    const sc = scenes[idx];
    if (sc.id && skippedSceneIds.has(sc.id)) {
      runStep(idx + 1);
      return;
    }
    if (sc.if && !evaluateCondition(sc.if, state, data)) {
      runStep(idx + 1);
      return;
    }
    if (sc.type === 'flag') {
      const rawSet = (sc as { set?: string | Record<string, boolean>; flag?: string }).set;
      if (typeof rawSet === 'string' && rawSet) {
        state.flags[rawSet] = true;
      } else if (rawSet && typeof rawSet === 'object') {
        for (const [flagKey, flagVal] of Object.entries(rawSet)) {
          if (flagVal) state.flags[flagKey] = true;
          else delete state.flags[flagKey];
        }
      } else {
        const fallbackFlag = (sc as { flag?: string }).flag;
        if (typeof fallbackFlag === 'string' && fallbackFlag) {
          state.flags[fallbackFlag] = true;
        }
      }
      runStep(idx + 1);
      return;
    }

    if (sc.type === 'narration') {
      if (!ui || !sc.text) {
        runStep(idx + 1);
        return;
      }
      const c = clockOf(state.time.minutes);
      const clockText = `Dzień ${c.day}, ${String(c.hour).padStart(2, '0')}:${String(c.minute).padStart(2, '0')}`;
      ui.showNarrative({
        title: sc.title ?? 'Zdarzenie na Trakcie',
        subtitle: clockText,
        artId: (sc as { art?: string }).art,
        text: sc.text,
        buttonLabel: 'Dalej',
        onContinue: () => runStep(idx + 1)
      });
      return;
    }

    if (sc.type === 'item' || sc.type === 'reward') {
      const rewardItems = sc.items ?? [];
      for (const itemId of rewardItems) {
        const existing = state.inventory.items.find((i) => i.id === itemId);
        if (existing) existing.qty += 1;
        else state.inventory.items.push({ id: itemId, qty: 1 });
      }
      const rewardMoney = (sc as { money?: number }).money ?? 0;
      if (rewardMoney > 0 && state.character) {
        state.character.money += rewardMoney;
      }
      if (rewardItems.length > 0 || rewardMoney > 0) {
        const parts = [
          ...rewardItems,
          ...(rewardMoney > 0 ? [`+${rewardMoney} gr`] : [])
        ];
        ui?.showToast(`Otrzymano: ${parts.join(', ')}`, 'success');
      }
      onSyncHero();
      runStep(idx + 1);
      return;
    }

    if (sc.type === 'quest') {
      const startId = (sc as { start?: string }).start;
      if (startId && state.quests[startId] !== 'completed' && state.quests[startId] !== 'active') {
        state.quests[startId] = 'active';
        const qDef = data.quests.find((q) => q.id === startId);
        if (qDef?.onStart && qDef.onStart.length > 0) {
          const safeStartActions = qDef.onStart.filter((a) => !a.startQuest);
          if (safeStartActions.length > 0) {
            executeDialogueActions(safeStartActions, state, data);
          }
        }
        ui?.showToast(`Nowe zadanie: ${qDef?.name ?? startId}`, 'info');
      }
      runStep(idx + 1);
      return;
    }

    if (sc.type === 'shop' && sc.shop) {
      if (state.flags.road_shop_declined) {
        state.flags.road_shop_declined = false;
        runStep(idx + 1);
        return;
      }
      if (!ui) {
        runStep(idx + 1);
        return;
      }
      ui.showShop(sc.shop, () => {
        onSyncHero();
        runStep(idx + 1);
      });
      return;
    }

    if (sc.type === 'dialogue' && sc.dialogue) {
      const dlgFile = data.prologueDialogues[sc.dialogue];
      if (!dlgFile || !ui) {
        runStep(idx + 1);
        return;
      }
      state.flags.road_shop_declined = false;
      const session = startOstrzeDialogue(sc.dialogue, state, data);
      let pendingShopFromDialogue: string | null = null;
      ui.showDialogue(session, {
        onOpenShop: (shopId) => {
          pendingShopFromDialogue = shopId;
        },
        onClosed: () => {
          onSyncHero();
          const finishStep = (): void => {
            const gotoTarget = (sc as { goto?: string }).goto;
            if (gotoTarget === 'koniec') {
              onArrive(destId);
              return;
            }
            runStep(idx + 1);
          };
          if (pendingShopFromDialogue) {
            const shopToOpen = pendingShopFromDialogue;
            pendingShopFromDialogue = null;
            ui.showShop(shopToOpen, () => {
              onSyncHero();
              finishStep();
            });
            return;
          }
          finishStep();
        }
      });
      return;
    }

    if (sc.type === 'combat') {
      if (sc.onFlee) {
        skippedSceneIds.add(sc.onFlee);
      }
      const remainingSteps = scenes.slice(idx + 1).filter((s) => !s.id || s.id !== sc.onFlee);
      const hasRichFollowUp = remainingSteps.some(
        (s) =>
          s.type === 'dialogue' ||
          s.type === 'shop' ||
          s.type === 'reward' ||
          s.type === 'item' ||
          s.type === 'quest' ||
          s.type === 'flag' ||
          Boolean(s.if)
      );
      const afterVictory = scenes.find(
        (s, i) => i > idx && s.type === 'narration' && s.id !== sc.onFlee
      );
      const afterFlee = sc.onFlee ? scenes.find((s) => s.id === sc.onFlee) : undefined;
      onStartCombat({
        encounterId: ev.id,
        scene: sc,
        destId,
        afterVictoryText: hasRichFollowUp ? undefined : afterVictory?.text,
        afterFleeText: afterFlee?.text,
        onContinueSteps: hasRichFollowUp ? () => runStep(idx + 1) : undefined
      });
      return;
    }

    runStep(idx + 1);
  };

  runStep(0);
}
