import type { WeatherMode } from '@ulf/rpg/gameLoop';
import type { OstrzeEngineState } from '../../engine-bridge/OstrzeEngineState';
import type { OriginGameData, OstrzeGameState, TimeOfDayId } from '../data/originTypes';
import type { SeededRng } from './dice';
import { decaySearch } from './searchLevel';
import { clockOf, timeOfDay } from './time';

export interface WorldAtmosphereSnapshot {
  timeOfDay: TimeOfDayId;
  timeLabel: string;
  clockText: string;
  ambientIntensity: number;
  phenomenonId: string | null;
  phenomenonName: string | null;
  phenomenonSummary: string | null;
}

const TOD_LABELS: Record<TimeOfDayId, string> = {
  swit: 'Świt',
  dzien: 'Dzień',
  zmierzch: 'Zmierzch',
  noc: 'Noc'
};

const TOD_AMBIENT: Record<TimeOfDayId, number> = {
  swit: 0.56,
  dzien: 0.78,
  zmierzch: 0.44,
  noc: 0.26
};

export function summarizePhenomenon(
  phenomenonId: string | null,
  data: OriginGameData
): string | null {
  if (!phenomenonId) return null;
  const ph = data.phenomena.find((p) => p.id === phenomenonId);
  if (!ph) return null;
  const parts: string[] = [];
  if (ph.modifiers?.skradanie) parts.push(`+${ph.modifiers.skradanie}% Skradanie`);
  if (ph.modifiers?.rangedHitChance) parts.push(`${ph.modifiers.rangedHitChance}% Strzelecka`);
  if (ph.bystroscSkillPenalty) parts.push(`${ph.bystroscSkillPenalty}% Bystrość`);
  if (ph.id === 'mgla_ciszy') parts.push('Blokuje proch');
  if (ph.world?.travel === 'slow') parts.push('Wolniejsza podróż');
  else if (ph.world?.travel === 'dangerous') parts.push('Groźny trakt');
  return parts.length > 0 ? parts.join(' · ') : ph.kind === 'magiczne' ? 'Zjawisko magiczne' : 'Pogoda';
}

export function getWorldAtmosphere(
  state: OstrzeGameState,
  data: OriginGameData
): WorldAtmosphereSnapshot {
  const tod = timeOfDay(state.time.minutes, data.rules);
  let ambient = TOD_AMBIENT[tod];
  const phId = state.world.activePhenomenon;
  const ph = phId ? data.phenomena.find((p) => p.id === phId) : undefined;

  if (phId === 'noc_bez_gwiazd') ambient -= 0.1;
  else if (phId === 'mgla_ciszy' || phId === 'ulewa' || phId === 'mgla_poranna') ambient -= 0.08;
  else if (phId === 'burza_iskier') ambient += 0.04;

  const { hour, minute } = clockOf(state.time.minutes);
  const clockText = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

  return {
    timeOfDay: tod,
    timeLabel: TOD_LABELS[tod],
    clockText,
    ambientIntensity: Math.max(0.16, Math.min(0.92, Number(ambient.toFixed(2)))),
    phenomenonId: ph?.id ?? null,
    phenomenonName: ph?.name ?? null,
    phenomenonSummary: summarizePhenomenon(ph?.id ?? null, data)
  };
}

const UNDERGROUND_MAP_HINTS = [
  'stara_kopalnia',
  'krypta_astrolabium',
  'stare_wodociagi',
  'piwnice_szklarzy',
  'komora_sluz',
  'loch_pod_palacem',
  'jaskinia_szypra',
  'wilcza_nora',
  'karczma_wnetrze',
  'podziemi',
  'krypta',
  'piwnic',
  'loch_'
];

export function isUndergroundMapId(mapId: string | null | undefined): boolean {
  if (!mapId) return false;
  const lower = mapId.toLowerCase();
  return UNDERGROUND_MAP_HINTS.some((hint) => lower.includes(hint));
}

export function mapPhenomenonToWeather(phenomenonId: string | null): WeatherMode {
  if (phenomenonId === 'ulewa' || phenomenonId === 'grad' || phenomenonId === 'wichura') return 'rain';
  if (phenomenonId === 'mgla_poranna' || phenomenonId === 'mgla_ciszy' || phenomenonId === 'przymrozek') {
    return 'fog';
  }
  if (phenomenonId === 'burza_iskier') return 'spark_storm';
  return 'clear';
}

export function syncWorldLighting(
  state: OstrzeGameState,
  data: OriginGameData,
  engine: OstrzeEngineState
): WorldAtmosphereSnapshot {
  const snap = getWorldAtmosphere(state, data);
  const sceneKey = engine.activeCustomSceneId ?? engine.map?.id;
  const underground = isUndergroundMapId(sceneKey);
  if (underground) {
    engine.ambientLightIntensity = Math.min(
      typeof engine.ambientLightIntensity === 'number' && engine.ambientLightIntensity > 0
        ? engine.ambientLightIntensity
        : 0.32,
      0.36
    );
    engine.activeWeather = 'clear';
  } else {
    engine.ambientLightIntensity = snap.ambientIntensity;
    engine.activeWeather = mapPhenomenonToWeather(snap.phenomenonId);
  }
  return snap;
}

export interface AdvanceTimeResult {
  hoursElapsed: number;
  expiredEffects: string[];
  newPhenomenonName: string | null;
  fatigueApplied: boolean;
  hungerApplied: boolean;
}

/**
 * Advances Ostrze world time, expires timed effects, updates gentle survival counters
 * (fatigue/hunger only trigger after >16h without sleep/food), rolls atmospheric
 * phenomena from `origin/data/phenomena.json`, and syncs 2.5D ambient lighting.
 */
export function advanceWorldTimeAndPhenomena(params: {
  state: OstrzeGameState;
  data: OriginGameData;
  rng: SeededRng;
  deltaMinutes: number;
  engine?: OstrzeEngineState;
  isSleeping?: boolean;
}): AdvanceTimeResult {
  const { state, data, rng, deltaMinutes, engine, isSleeping } = params;
  const beforeDay = clockOf(state.time.minutes).day;
  const hoursElapsed = Math.max(0, deltaMinutes / 60);
  state.time.minutes += Math.max(0, Math.round(deltaMinutes));
  const afterDay = clockOf(state.time.minutes).day;
  if (afterDay > beforeDay) {
    decaySearch(state, data, afterDay - beforeDay);
  }

  const expiredEffects: string[] = [];
  let fatigueApplied = false;
  let hungerApplied = false;

  const ch = state.character;
  if (ch && hoursElapsed > 0) {
    // 1. Tick timed effects
    const kept: typeof ch.effects = [];
    for (const eff of ch.effects) {
      if (typeof eff.remainingHours === 'number') {
        const nextRem = eff.remainingHours - hoursElapsed;
        if (nextRem <= 0) {
          expiredEffects.push(eff.id);
          continue;
        }
        kept.push({ ...eff, remainingHours: Number(nextRem.toFixed(2)) });
      } else {
        kept.push(eff);
      }
    }
    ch.effects = kept;

    // 2. Gentle survival counters (>16h threshold so exploration stays fun, not tedious)
    if (isSleeping) {
      state.vars.hours_without_sleep = 0;
      ch.effects = ch.effects.filter((e) => {
        if (e.id === 'zmeczenie') return false;
        const def = data.effects.find((d) => d.id === e.id) as
          | { sleepClears?: boolean | number }
          | undefined;
        if (def?.sleepClears) {
          return typeof def.sleepClears === 'number' ? hoursElapsed < def.sleepClears : false;
        }
        return true;
      });
    } else {
      state.vars.hours_without_sleep = (state.vars.hours_without_sleep ?? 0) + hoursElapsed;
      if (
        state.vars.hours_without_sleep > 16 &&
        !ch.effects.some((e) => e.id === 'zmeczenie')
      ) {
        ch.effects.push({ id: 'zmeczenie', stacks: 1, remainingHours: 12 });
        fatigueApplied = true;
        engine?.addLog('Zmęczenie daje o sobie znać (-1 AP, -1 Bystrość). Odpocznij przy ognisku.', 'info');
      }
    }

    const isWellFed = ch.effects.some((e) => e.id === 'najedzony');
    if (isWellFed) {
      state.vars.hours_without_food = 0;
    } else {
      state.vars.hours_without_food = (state.vars.hours_without_food ?? 0) + hoursElapsed;
      if (state.vars.hours_without_food > 16) {
        // Auto-eat travel rations from backpack if available (origin/src/systems/food.js).
        // Prefer safe rations without risk and higher `food.order` (e.g. stew/prowiant before raw food).
        const foodCandidates = state.inventory.items
          .filter((entry) => {
            if (entry.qty <= 0) return false;
            const def = data.items.find((i) => i.id === entry.id) as
              | { type?: string; tags?: string[]; food?: { order?: number; risk?: number } }
              | undefined;
            return Boolean(def?.food) || def?.type === 'food' || Boolean(def?.tags?.includes('jedzenie'));
          })
          .sort((a, b) => {
            const defA = data.items.find((i) => i.id === a.id) as
              | { food?: { order?: number; risk?: number } }
              | undefined;
            const defB = data.items.find((i) => i.id === b.id) as
              | { food?: { order?: number; risk?: number } }
              | undefined;
            const riskA = defA?.food?.risk ? 1 : 0;
            const riskB = defB?.food?.risk ? 1 : 0;
            if (riskA !== riskB) return riskA - riskB;
            return (defB?.food?.order ?? 0) - (defA?.food?.order ?? 0);
          });
        const foodEntry = foodCandidates[0];
        if (foodEntry) {
          foodEntry.qty -= 1;
          if (foodEntry.qty <= 0) {
            state.inventory.items = state.inventory.items.filter((e) => e.qty > 0);
          }
          state.vars.hours_without_food = 0;
          ch.effects = ch.effects.filter(
            (e) => e.id !== 'glod_lekki' && e.id !== 'glod' && e.id !== 'glod_konanie'
          );
          const foodDef = data.items.find((i) => i.id === foodEntry.id);
          engine?.addLog(`🍞 W drodze zjadłeś prowiant z plecaka: ${foodDef?.name ?? foodEntry.id}.`, 'info');
        } else if (
          state.vars.hours_without_food > 48 &&
          !ch.effects.some((e) => e.id === 'glod_konanie')
        ) {
          ch.effects = ch.effects.filter((e) => e.id !== 'glod_lekki' && e.id !== 'glod');
          ch.effects.push({ id: 'glod_konanie', stacks: 1 });
          hungerApplied = true;
          engine?.addLog('Skrajne wygłodzenie osłabia całe ciało! Natychmiast zjedz posiłek.', 'important');
        } else if (
          state.vars.hours_without_food > 32 &&
          !ch.effects.some((e) => e.id === 'glod' || e.id === 'glod_konanie')
        ) {
          ch.effects = ch.effects.filter((e) => e.id !== 'glod_lekki');
          ch.effects.push({ id: 'glod', stacks: 1 });
          hungerApplied = true;
          engine?.addLog('Doskwiera ci silny głód! Zjedz posiłek lub ugotuj coś przy ognisku.', 'important');
        } else if (
          !ch.effects.some((e) => e.id === 'glod_lekki' || e.id === 'glod' || e.id === 'glod_konanie')
        ) {
          ch.effects.push({ id: 'glod_lekki', stacks: 1 });
          hungerApplied = true;
          engine?.addLog('Burczy w brzuchu (-1 Siła). Zjedz posiłek lub ugotuj coś przy ognisku.', 'info');
        }
      }
    }

    // 2b. Recharge owned chargeable artifacts (e.g. kamien_zmierzchu) over elapsed hours
    const ownedIds = new Set<string>();
    for (const it of state.inventory.items) {
      if (it.qty > 0) ownedIds.add(it.id);
    }
    for (const eqId of Object.values(state.inventory.equipped)) {
      if (eqId) ownedIds.add(eqId);
    }
    for (const itemId of ownedIds) {
      const def = data.items.find((d) => d.id === itemId);
      const perHour = def?.regen?.perHour ?? def?.charge?.regen?.perHour;
      if (!def?.charge || typeof perHour !== 'number' || perHour <= 0) continue;
      if (!state.artifactCharges) state.artifactCharges = {};
      const cur = state.artifactCharges[itemId] ?? def.charge.start;
      state.artifactCharges[itemId] = Math.min(
        def.charge.max,
        Math.round((cur + perHour * hoursElapsed) * 100) / 100
      );
    }
  }

  // 3. Phenomenon duration, omen foreshadowing & roll
  let newPhenomenonName: string | null = null;
  if (hoursElapsed > 0) {
    if (state.world.pendingPhenomenon && !state.world.activePhenomenon) {
      const nextWait = state.world.pendingPhenomenon.hoursLeft - hoursElapsed;
      if (nextWait <= 0) {
        const chosen = data.phenomena.find((p) => p.id === state.world.pendingPhenomenon?.id);
        state.world.pendingPhenomenon = null;
        if (chosen) {
          state.world.activePhenomenon = chosen.id;
          state.vars.phenomenon_hours_left = rng.int(2, 5);
          newPhenomenonName = chosen.name;
          engine?.addLog(`🌩️ Zjawisko nadeszło: ${chosen.name}.`, 'important');
        }
      } else {
        state.world.pendingPhenomenon = {
          id: state.world.pendingPhenomenon.id,
          hoursLeft: Number(nextWait.toFixed(2))
        };
      }
    }

    if (state.world.activePhenomenon) {
      const rem = (state.vars.phenomenon_hours_left ?? 3) - hoursElapsed;
      if (rem <= 0) {
        const oldPh = data.phenomena.find((p) => p.id === state.world.activePhenomenon);
        state.world.activePhenomenon = null;
        state.vars.phenomenon_hours_left = 0;
        if (oldPh) {
          engine?.addLog(`Zjawisko ustępuje: ${oldPh.name}.`, 'info');
        }
      } else {
        state.vars.phenomenon_hours_left = rem;
      }
    } else if (!state.world.pendingPhenomenon && hoursElapsed >= 1 && data.phenomena.length > 0) {
      const tod = timeOfDay(state.time.minutes, data.rules);
      const roll = rng.int(1, 100);
      // Scaled probability per elapsed hours (~12% per 6h rest/travel)
      const triggerThreshold = Math.min(30, Math.round(hoursElapsed * 3));
      if (roll <= triggerThreshold) {
        const eligible = data.phenomena.filter((ph) => {
          const allowed = (ph as unknown as { timeOfDay?: TimeOfDayId[] | null }).timeOfDay;
          return !allowed || allowed.includes(tod);
        });
        if (eligible.length > 0) {
          const chosen = eligible[rng.int(0, eligible.length - 1)];
          const omen = (chosen as unknown as { omen?: { text?: string; hoursBefore?: number } }).omen;
          const omenLeadHours = typeof omen?.hoursBefore === 'number' ? omen.hoursBefore : 0;
          if (omenLeadHours > 0 && hoursElapsed < omenLeadHours) {
            state.world.pendingPhenomenon = { id: chosen.id, hoursLeft: omenLeadHours };
            engine?.addLog(
              omen?.text
                ? `🔮 Znak na niebie: ${omen.text} (za ~${omenLeadHours}h)`
                : `🔮 Zbliża się zjawisko: ${chosen.name} (za ~${omenLeadHours}h).`,
              'important'
            );
          } else {
            state.world.activePhenomenon = chosen.id;
            state.vars.phenomenon_hours_left = rng.int(2, 5);
            newPhenomenonName = chosen.name;
            engine?.addLog(
              omen?.text
                ? `Znak na niebie: ${omen.text} (${chosen.name})`
                : `Nadchodzi zjawisko: ${chosen.name}.`,
              'important'
            );
          }
        }
      }
    }
  }

  if (engine) {
    syncWorldLighting(state, data, engine);
  }

  return {
    hoursElapsed,
    expiredEffects,
    newPhenomenonName,
    fatigueApplied,
    hungerApplied
  };
}
