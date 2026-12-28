import lootTablesJson from '../../../origin/data/loot.json';
import { hasPixArt } from '../assets/pixArt';
import type { EnemyDef, OriginGameData, OstrzeGameState } from '../data/originTypes';

export interface EnemyResistanceTag {
  damageType: string;
  label: string;
  kind: 'resist' | 'weak';
}

const DAMAGE_TYPE_LABELS: Record<string, string> = {
  sieczne: 'cięte',
  ciete: 'cięte',
  klute: 'kłute',
  obuchowe: 'obuchowe',
  ogien: 'ogień',
  palne: 'ogień',
  magia: 'magia',
  proch: 'proch',
  gwiezdne: 'gwiezdne'
};

export function getDamageTypeLabel(damageType: string): string {
  return DAMAGE_TYPE_LABELS[damageType] ?? damageType;
}

/**
 * Resolves the active weapon's canonical Ostrze damage type for the player.
 */
export function resolvePlayerWeaponDamageType(
  state: OstrzeGameState | null,
  data: OriginGameData
): string {
  const bronId = state?.inventory?.equipped?.bron;
  const equippedItem = bronId ? data.items.find((i) => i.id === bronId) : undefined;
  const isRangedWeapon = equippedItem?.skill === 'proch' || equippedItem?.skill === 'strzelecka';
  if (state?.flags?.bogdan_gwiezdne_ostrze && !isRangedWeapon) {
    return 'gwiezdne';
  }
  if (equippedItem?.damageType) {
    return equippedItem.damageType === 'palne' ? 'ogien' : equippedItem.damageType;
  }
  return state?.character?.classId === 'wlocznia' ? 'klute' : 'sieczne';
}

/**
 * Supplemental resistance/weakness multipliers for Act III–VI astral, glass, undead,
 * and Vortex archetypes not listed in the Act I–II `origin/data/enemies.json`.
 */
const ACT3_TO_6_DAMAGE_TAKEN: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  straz_szklanna: { klute: 0.75, obuchowe: 1.35, gwiezdne: 1.4 },
  straznik_progu: { sieczne: 0.8, obuchowe: 1.25, gwiezdne: 1.35 },
  szeptacz: { sieczne: 0.55, klute: 0.55, ogien: 1.5, gwiezdne: 1.6 },
  kustosz_kabli: { klute: 0.8, ogien: 1.3, gwiezdne: 1.35 },
  pelnomocnik: { sieczne: 0.75, klute: 0.75, ogien: 1.25, gwiezdne: 1.45 },
  upior_schodow: { sieczne: 0.45, klute: 0.45, ogien: 1.6, gwiezdne: 1.75 },
  niespiacy: { sieczne: 0.8, klute: 0.8, ogien: 1.25, gwiezdne: 1.35 },
  sluga_wiru: { sieczne: 0.65, klute: 0.65, ogien: 1.35, gwiezdne: 1.55 },
  straznik_wiru: { sieczne: 0.7, klute: 0.7, obuchowe: 1.25, gwiezdne: 1.5 },
  istota_szklanna: { sieczne: 0.7, klute: 0.7, ogien: 1.3, gwiezdne: 1.6 }
};

function resolveDamageTakenTable(
  originEnemyId: string,
  data: OriginGameData
): Readonly<Record<string, number>> | null {
  const def = data.enemies.find((e) => e.id === originEnemyId);
  const baseTable = def?.damageTaken && Object.keys(def.damageTaken).length > 0 ? def.damageTaken : null;
  const supplemental = ACT3_TO_6_DAMAGE_TAKEN[originEnemyId] ?? null;
  if (baseTable && supplemental) {
    return { ...supplemental, ...baseTable };
  }
  return baseTable ?? supplemental;
}

/**
 * Returns the enemy's `damageTaken` multiplier for a given damage type (default 1.0).
 */
export function getEnemyDamageMultiplier(
  originEnemyId: string | null,
  damageType: string,
  data: OriginGameData
): number {
  if (!originEnemyId) return 1;
  const normalized = damageType === 'palne' ? 'ogien' : damageType === 'ciete' ? 'sieczne' : damageType;
  const table = resolveDamageTakenTable(originEnemyId, data);
  const rawMult = table ? (table[normalized] ?? table[damageType]) : undefined;
  let mult = typeof rawMult === 'number' && Number.isFinite(rawMult) && rawMult > 0 ? rawMult : 1;

  // Apply enemy type-specific percentage reduction from origin/data/enemies.json (e.g. cesarski_pikinier sieczne: 25%)
  const def = data.enemies.find((e) => e.id === originEnemyId);
  const redTable = def?.reduction;
  if (redTable) {
    const rawRed = redTable[normalized] ?? redTable[damageType];
    if (typeof rawRed === 'number' && Number.isFinite(rawRed) && rawRed > 0) {
      const clampedRed = Math.min(75, Math.max(0, rawRed));
      mult *= 1 - clampedRed / 100;
    }
  }
  return mult;
}

/**
 * Canonical `origin/src/systems/combat/state.js:seasoned` veteran scaling:
 * from `rules.combat.veteranFromLevel` (or the enemy's own `veteranFrom`), enemies that define a
 * `veteran` variant in `enemies.json` promote to their seasoned veteran stats (never in training).
 */
export function resolveSeasonedEnemy(
  originEnemyId: string | null,
  heroLevel: number | null,
  data: OriginGameData,
  isTraining = false
): { base: EnemyDef; veteran: EnemyDef } | null {
  if (!originEnemyId || isTraining || heroLevel === null) return null;
  const base = data.enemies.find((e) => e.id === originEnemyId);
  if (!base) return null;
  const veteranId = (base as unknown as { veteran?: string }).veteran;
  if (!veteranId) return null;
  const rulesThreshold =
    (data.rules.combat as unknown as { veteranFromLevel?: number }).veteranFromLevel ?? 6;
  const threshold = (base as unknown as { veteranFrom?: number }).veteranFrom ?? rulesThreshold;
  if (heroLevel < threshold) return null;
  const veteran = data.enemies.find((e) => e.id === veteranId);
  if (!veteran) return null;
  return { base, veteran };
}

/**
 * Resolves the canonical enemy ID from origin/data/enemies.json for a 2.5D actor.
 */
export function resolveEnemyOriginId(actorId: string, actorName: string): string | null {
  const key = `${actorId} ${actorName}`.toLowerCase();
  if (key.includes('radogost') || key.includes('instruktor')) return 'instruktor';
  // Akt III–VI bossowie i unikalne archetypy (przed ogólnymi wzorcami)
  if (key.includes('pelnomocnik') || key.includes('pełnomocnik')) return 'pelnomocnik';
  if (key.includes('setnik_hauk') || key.includes('setnik hauk')) return 'setnik_hauk';
  if (key.includes('niespiacy') || key.includes('nieśpiący')) return 'niespiacy';
  if (key.includes('czarnego_szkla') || key.includes('czarnego szkła')) return 'straznik_wiru';
  if (key.includes('istota_wir') || key.includes('istota zza gwiazd') || key.includes('istota_szklanna')) return 'istota_szklanna';
  if (key.includes('straz_szklanna') || key.includes('strażnik szklany')) return 'straz_szklanna';
  if (key.includes('kustosz')) return 'kustosz_kabli';
  if (key.includes('szeptacz')) return 'szeptacz';
  if (key.includes('straznik_progu') || key.includes('strażnik progu')) return 'straznik_progu';
  if (
    key.includes('pikinier') ||
    key.includes('kapitan_fortu') ||
    key.includes('kapitan garnizonu') ||
    key.includes('strażnik miejski') ||
    key.includes('straznik miejski') ||
    key.includes('koszary_patrol')
  ) {
    return 'cesarski_pikinier';
  }
  if (key.includes('kusznik') || key.includes('strzelec')) return 'jarnowski_strzelec';
  if (key.includes('jarnowski kowal') || key.includes('hauk_kowal') || key.includes('okopy_3') || key.includes('wf_2')) return 'jarnowski_kowal';
  if (key.includes('weszyciel') || key.includes('węszyciel')) return 'cesarski_weszyciel';
  if (
    key.includes('rzezimieszek') ||
    key.includes('włamywacz') ||
    key.includes('wlamywacz') ||
    key.includes('enemy_cmentarz') ||
    key.includes('enemy_targ_2') ||
    key.includes('enemy_port_2')
  ) {
    return 'rzezimieszek_z_portu';
  }
  if (key.includes('upior_schodow') || key.includes('upiór schodów')) return 'upior_schodow';
  if (key.includes('sluga_wiru') || key.includes('sługa wiru') || key.includes('straznik_wiru') || key.includes('strażnik wiru')) return 'sluga_wiru';
  if (
    key.includes('szabrownik') ||
    key.includes('korsarz_wrakow') ||
    key.includes('bosman wrak') ||
    key.includes('enemy_maruder_os_') ||
    key.includes('enemy_skjeldowo_1') ||
    key.includes('enemy_wisielce_2') ||
    key.includes('enemy_kurhan_2')
  ) {
    return 'szabrownik_wrakow';
  }
  if (
    key.includes('oblawa_zwiadowca') ||
    key.includes('zwiadowca_cesarski') ||
    key.includes('strażnik obławy') ||
    key.includes('straznik oblawy')
  ) {
    return 'zwiadowca_cesarski';
  }
  if (key.includes('sierzant_pogranicza') || key.includes('sierżant pogranicza')) return 'sierzant_pogranicza';
  if (key.includes('zolnierz_pogranicza') || key.includes('żołnierz pogranicza')) return 'zolnierz_pogranicza';
  // Prolog & Akt I–II
  if (key.includes('zmora')) return 'zmora_kopalni';
  if (key.includes('upior_zwiadowca') || key.includes('upiór zwiadowca')) return 'upior_zwiadowca';
  if (key.includes('upior') || key.includes('upiór')) return 'upior_nocy';
  if (key.includes('herszt')) return 'herszt_zbojcow';
  if (key.includes('lucznik') || key.includes('łucznik')) return 'rabus_lucznik';
  if (key.includes('rabus') || key.includes('rabuś') || key.includes('rozbój') || key.includes('zbój')) return 'rabus';
  if (key.includes('bandyt') || key.includes('zbir') || key.includes('łupież')) return 'bandyta';
  if (key.includes('wilk') || key.includes('basior')) return 'wilk';
  if (key.includes('dzik')) return 'dzik';
  if (key.includes('zmija') || key.includes('żmija')) return 'zmija_lesna';
  if (key.includes('blednik') || key.includes('błędnik')) return 'blednik';
  if (key.includes('skrzat') || key.includes('chochlik')) return 'skrzat_zlosnik';
  if (key.includes('utopiec') || key.includes('topielec')) return 'utopiec';
  if (key.includes('klusownik') || key.includes('kłusownik')) return 'klusownik';
  if (key.includes('maruder')) return 'maruder';
  if (key.includes('kieszonk')) return 'kieszonkowiec';
  if (key.includes('jarnowski zwiadowca')) return 'jarnowski_strzelec';
  return null;
}

const ORIGIN_ENEMY_TO_PIX: Record<string, string> = {
  instruktor: 'instruktor',
  bandyta: 'bandyta',
  rabus: 'bandyta',
  rabus_lucznik: 'bandyta',
  upior_nocy: 'upior_zwiadowca',
  zmora_kopalni: 'upior_zwiadowca',
  wilk: 'wilk',
  dzik: 'dzik',
  klusownik: 'klusownik',
  maruder: 'maruder',
  herszt_zbojcow: 'herszt_zbojcow',
  kieszonkowiec: 'kieszonkowiec',
  // Akt III–VI archetypy i bossowie
  straz_szklanna: 'upior_zwiadowca',
  straznik_progu: 'upior_zwiadowca',
  szeptacz: 'upior_zwiadowca',
  kustosz_kabli: 'upior_zwiadowca',
  pelnomocnik: 'upior_zwiadowca',
  cesarski_pikinier: 'herszt_zbojcow',
  jarnowski_strzelec: 'klusownik',
  setnik_hauk: 'herszt_zbojcow',
  cesarski_weszyciel: 'kieszonkowiec',
  rzezimieszek_z_portu: 'bandyta',
  upior_schodow: 'upior_zwiadowca',
  niespiacy: 'upior_zwiadowca',
  szabrownik_wrakow: 'maruder',
  jarnowski_kowal: 'herszt_zbojcow',
  sluga_wiru: 'upior_zwiadowca',
  straznik_wiru: 'upior_zwiadowca',
  istota_szklanna: 'upior_zwiadowca'
};

/**
 * Resolves the best 64x48 `.pix` enemy sprite ID from origin/data/art/.
 */
export function resolveEnemyPixArtId(actorId: string, actorName: string): string | null {
  const originId = resolveEnemyOriginId(actorId, actorName);
  if (originId) {
    const mapped = ORIGIN_ENEMY_TO_PIX[originId] ?? originId;
    if (hasPixArt(mapped)) return mapped;
    if (hasPixArt(originId)) return originId;
  }
  return null;
}

/**
 * Formats enemy damageTaken multipliers from origin/data/enemies.json into UI resistance/weakness pills.
 */
export function formatEnemyResistances(
  originEnemyId: string | null,
  data: OriginGameData
): EnemyResistanceTag[] {
  if (!originEnemyId) return [];
  const table = resolveDamageTakenTable(originEnemyId, data);
  if (!table) return [];

  const tags: EnemyResistanceTag[] = [];
  for (const [dmgType, mult] of Object.entries(table)) {
    if (typeof mult !== 'number' || mult === 1) continue;
    const typeLabel = DAMAGE_TYPE_LABELS[dmgType] ?? dmgType;
    if (mult < 1) {
      const pct = Math.round((1 - mult) * 100);
      tags.push({
        damageType: dmgType,
        label: `🛡️ -${pct}% ${typeLabel}`,
        kind: 'resist'
      });
    } else {
      const pct = Math.round((mult - 1) * 100);
      tags.push({
        damageType: dmgType,
        label: `🔥 +${pct}% ${typeLabel}`,
        kind: 'weak'
      });
    }
  }
  return tags;
}

/**
 * Classifies a combat log line to drive procedural WebAudio SFX & crit HUD feedback.
 */
export function classifyCombatLogEvent(line: string): 'crit' | 'hit' | 'miss' | null {
  const lower = line.toLowerCase();
  if (lower.includes('krytycz') || lower.includes('crit')) {
    return 'crit';
  }
  if (
    lower.includes('pudł') ||
    lower.includes('pudlo') ||
    lower.includes('chyb') ||
    lower.includes('unik') ||
    lower.includes('spudł') ||
    lower.includes('miss')
  ) {
    return 'miss';
  }
  if (
    lower.includes('obraż') ||
    lower.includes('obraz') ||
    lower.includes('zadaje') ||
    lower.includes('trafi') ||
    lower.includes('cios') ||
    lower.includes('damage')
  ) {
    return 'hit';
  }
  return null;
}

export interface EnemyLootRollResult {
  money: number;
  items: Array<{ id: string; name: string; qty: number }>;
}

/**
 * Rolls enemyDef.loot (giveMoney, giveItem, giveRandom via origin/data/loot.json) on enemy kill,
 * grants the resulting gold/items directly to OstrzeGameState, and returns a summary for combat log.
 */
export function rollEnemyCombatLoot(
  enemyDef: EnemyDef | undefined,
  state: OstrzeGameState | null,
  data: OriginGameData,
  rng: () => number = Math.random
): EnemyLootRollResult {
  const result: EnemyLootRollResult = { money: 0, items: [] };
  if (!enemyDef?.loot || enemyDef.loot.length === 0 || !state?.character) {
    return result;
  }

  const hasTrophyHunter = state.character.perks.includes('lowca_trofeow');
  const tables = (lootTablesJson as {
    tables?: Array<{ id: string; entries: Array<{ item: string; qty: number | [number, number]; weight: number }> }>;
  }).tables ?? [];

  const grantItem = (itemId: string, qty: number): void => {
    if (!itemId || qty <= 0) return;
    const itemDef = data.items.find((i) => i.id === itemId);
    if (!itemDef) return;
    const inv = state.inventory.items.find((i) => i.id === itemId);
    if (inv) inv.qty += qty;
    else state.inventory.items.push({ id: itemId, qty });
    const existing = result.items.find((i) => i.id === itemId);
    if (existing) existing.qty += qty;
    else result.items.push({ id: itemId, name: itemDef.name, qty });
  };

  for (const entry of enemyDef.loot) {
    const baseChance = Math.max(0, Math.min(100, entry.chance ?? 100));
    const effectiveChance =
      hasTrophyHunter && (entry.giveItem || entry.giveRandom === 'lupy_bestie' || entry.giveRandom === 'lupy_bagno')
        ? Math.min(100, baseChance + 15)
        : baseChance;
    if (rng() * 100 >= effectiveChance) continue;

    if (typeof entry.giveMoney === 'number' && entry.giveMoney > 0) {
      const gold = Math.floor(entry.giveMoney);
      state.character.money += gold;
      result.money += gold;
    }

    if (typeof entry.giveItem === 'string' && entry.giveItem) {
      grantItem(entry.giveItem, 1);
    }

    if (typeof entry.giveRandom === 'string' && entry.giveRandom) {
      const table = tables.find((t) => t.id === entry.giveRandom);
      if (table && table.entries.length > 0) {
        const totalWeight = table.entries.reduce((sum, e) => sum + Math.max(1, e.weight ?? 1), 0);
        let roll = rng() * totalWeight;
        let picked = table.entries[0];
        for (const te of table.entries) {
          roll -= Math.max(1, te.weight ?? 1);
          if (roll <= 0) {
            picked = te;
            break;
          }
        }
        const qty = Array.isArray(picked.qty)
          ? Math.max(1, picked.qty[0] + Math.floor(rng() * (picked.qty[1] - picked.qty[0] + 1)))
          : Math.max(1, picked.qty ?? 1);
        grantItem(picked.item, qty);
      }
    }
  }

  return result;
}
