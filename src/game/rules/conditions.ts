import type {
  AttributeId,
  ConditionSpec,
  OriginGameData,
  OstrzeGameState,
  SkillId,
  TimeOfDayId
} from '../data/originTypes';
import { getStats } from './stats';
import { timeOfDay } from './time';

function countItem(state: OstrzeGameState, itemId: string): number {
  let total = 0;
  for (const entry of state.inventory.items) {
    if (entry.id === itemId) total += entry.qty;
  }
  if (total === 0) {
    for (const equippedId of Object.values(state.inventory.equipped)) {
      if (equippedId === itemId) total += 1;
    }
  }
  return total;
}

function evaluateVar(cond: ConditionSpec, state: OstrzeGameState): boolean {
  const varName = cond.var as string;
  const val = state.vars[varName] ?? 0;
  if (typeof cond.gte === 'number') return val >= cond.gte;
  if (typeof cond.lte === 'number') return val <= cond.lte;
  if (typeof cond.eq === 'number') return val === cond.eq;
  return false;
}

const GLUSZ_LOCATIONS = new Set([
  'gluszec',
  'bor_klusownikow',
  'stary_trakt',
  'kapliczka_rozstaje',
  'kamieniolom',
  'bagna_szarej_wody',
  'wzgorze_wartownicze',
  'spalona_osada',
  'stara_kopalnia'
]);

const GWIAZDY_LOCATIONS = new Set([
  'obserwatorium',
  'pole_szkla',
  'krater_gwiazdy',
  'menhiry',
  'wrak_maszyny',
  'zapadlisko_ciszy',
  'ostatnia_strazica',
  'rozbita_lodz',
  'ruiny_stacji',
  'szczelina_odlamkow',
  'krypta_astrolabium'
]);

const FRONT_LOCATIONS = new Set([
  'oboz_wronia',
  'przeprawa_szarej',
  'pole_bitwy',
  'spalona_wies',
  'ruiny_fortu',
  'oboz_cesarski_przedni',
  'oboz_jarnowian_przedni',
  'wzgorze_wisielcow',
  'jar_dezerterow',
  'okopy_saperow',
  'kurhan_chorazego'
]);

const STOLICA_LOCATIONS = new Set([
  'ulfgrod',
  'targ_pod_murem',
  'zaulek_szklarzy',
  'dom_ciszy',
  'port_rzeczny',
  'koszary',
  'cmentarz_zbiorowy',
  'palac',
  'stare_wodociagi',
  'opuszczony_klasztor',
  'piwnice_szklarzy',
  'komora_sluz',
  'loch_pod_palacem'
]);

const JARNOWO_LOCATIONS = new Set([
  'przystan_jarnowo',
  'stocznia',
  'kuznie',
  'cmentarz_lodzi',
  'oboz_hetmana',
  'dom_czarnego_szkla',
  'wraki_floty',
  'lysa_skala',
  'jaskinia_szypra',
  'rafy_wrakow',
  'wir_lysa_skala'
]);

const MORZE_LOCATIONS = new Set([
  'przystan_jarnowo',
  'stocznia',
  'cmentarz_lodzi',
  'wraki_floty',
  'rafy_wrakow',
  'jaskinia_szypra'
]);

export function resolveWorldRegion(state: OstrzeGameState): string {
  const loc = state.world.location ?? '';
  if (GLUSZ_LOCATIONS.has(loc)) return 'glusz';
  if (GWIAZDY_LOCATIONS.has(loc)) return 'gwiazdy';
  if (FRONT_LOCATIONS.has(loc)) return 'front';
  if (STOLICA_LOCATIONS.has(loc)) return 'stolica';
  if (JARNOWO_LOCATIONS.has(loc)) return 'jarnowo';
  return 'pogorze';
}

export function matchesWorldRegion(state: OstrzeGameState, expectedRegion: string): boolean {
  const current = resolveWorldRegion(state);
  if (expectedRegion === current) return true;
  if (expectedRegion === 'morze' && MORZE_LOCATIONS.has(state.world.location ?? '')) return true;
  return false;
}

/**
 * Evaluates origin-style declarative conditions against OstrzeGameState.
 */
export function evaluateCondition(
  cond: ConditionSpec | undefined,
  state: OstrzeGameState,
  data: OriginGameData
): boolean {
  if (!cond) return true;
  if (Object.hasOwn(cond, 'var')) {
    return evaluateVar(cond, state);
  }

  return Object.entries(cond).every(([key, value]) => {
    switch (key) {
      case 'flag': {
        const flagName = value as string;
        if (state.flags[flagName] === true) return true;
        if (
          (flagName === 'klasa_miecz' || flagName === 'klasa_wlocznia') &&
          state.character?.classId &&
          `klasa_${state.character.classId}` === flagName
        ) {
          return true;
        }
        return false;
      }
      case 'notFlag': {
        const flagName = value as string;
        if (state.flags[flagName] === true) return false;
        if (
          (flagName === 'klasa_miecz' || flagName === 'klasa_wlocznia') &&
          state.character?.classId &&
          `klasa_${state.character.classId}` === flagName
        ) {
          return false;
        }
        return true;
      }
      case 'all':
        return (value as ConditionSpec[]).every((sub) => evaluateCondition(sub, state, data));
      case 'any':
        return (value as ConditionSpec[]).some((sub) => evaluateCondition(sub, state, data));
      case 'timeOfDay': {
        const current = timeOfDay(state.time.minutes, data.rules);
        const list = Array.isArray(value) ? (value as TimeOfDayId[]) : [value as TimeOfDayId];
        return list.includes(current);
      }
      case 'location':
        return state.world.location === (value as string);
      case 'region':
        return matchesWorldRegion(state, value as string);
      case 'known':
        return state.world.knownPlaces.includes(value as string);
      case 'questStatus': {
        const spec = value as { id: string; is: string };
        const expected = spec.is === 'done' ? 'completed' : spec.is;
        return (state.quests[spec.id] ?? 'none') === expected;
      }
      case 'item': {
        if (!state.character) return false;
        const spec = typeof value === 'string' ? { id: value, qty: 1 } : (value as { id: string; qty?: number });
        return countItem(state, spec.id) >= (spec.qty ?? 1);
      }
      case 'money':
        return state.character ? state.character.money >= (value as number) : false;
      case 'moneyBelow':
        return state.character ? state.character.money < (value as number) : false;
      case 'attribute': {
        if (!state.character) return false;
        const spec = value as { id: AttributeId; gte: number };
        return getStats(state, data).attributes[spec.id] >= spec.gte;
      }
      case 'skill': {
        if (!state.character) return false;
        const spec = value as { id: SkillId; gte: number };
        return getStats(state, data).skills[spec.id] >= spec.gte;
      }
      case 'effect':
        return state.character
          ? state.character.effects.some((e) => e.id === (value as string))
          : false;
      case 'effectStacks': {
        if (!state.character) return false;
        const spec = value as { id: string; gte?: number; lte?: number };
        const stacks = state.character.effects.find((e) => e.id === spec.id)?.stacks ?? 0;
        if (typeof spec.gte === 'number') return stacks >= spec.gte;
        if (typeof spec.lte === 'number') return stacks <= spec.lte;
        return false;
      }
      case 'search': {
        const current = state.vars.search ?? 0;
        if (typeof value === 'number') return current >= value;
        const spec = value as { gte?: number; lte?: number; min?: number; max?: number };
        const lo = typeof spec.gte === 'number' ? spec.gte : spec.min;
        const hi = typeof spec.lte === 'number' ? spec.lte : spec.max;
        if (typeof lo === 'number' && current < lo) return false;
        if (typeof hi === 'number' && current > hi) return false;
        return typeof lo === 'number' || typeof hi === 'number';
      }
      default:
        return false;
    }
  });
}
