import type { OriginGameData, OstrzeGameState } from '../data/originTypes';
import { resolveEnemyArchetype } from './combatAi';
import {
  formatEnemyResistances,
  resolveEnemyPixArtId,
  type EnemyResistanceTag
} from './combatEnemyMeta';

export const HUNTER_LORE_KILL_THRESHOLD = 3;
export const HUNTER_LORE_BONUS_DAMAGE = 1;
export const HUNTER_MASTER_KILL_THRESHOLD = 6;
export const HUNTER_MASTER_BONUS_DAMAGE = 2;
export const HUNTER_MASTER_CRIT_BONUS_PCT = 5;

export interface BestiaryMetaDef {
  id: string;
  habitat: string;
  lootDrops: readonly string[];
  loreText: string;
  tacticalTip: string;
}

export const BESTIARY_META: readonly BestiaryMetaDef[] = [
  {
    id: 'instruktor',
    habitat: 'Brzezina — Dziedziniec Szkoły Ostrzy',
    lootDrops: ['Doświadczenie szermiercze'],
    loreText: 'Doświadczony fechmistrz Szkoły Ostrzy w Brzezinie. Uczy adeptów pracy nóg i szacunku do gardy.',
    tacticalTip: 'Obserwuj jego postawę obronną i używaj Finty lub Cięcia Łukiem, by przełamać gardę.'
  },
  {
    id: 'bandyta',
    habitat: 'Stary Trakt · Pogórze · Rozdroża',
    lootDrops: ['Grosze', 'Prosty nóż', 'Prowiant'],
    loreText: 'Zdesperowany zbój z leśnych traktów Pogórza, polujący na samotnych kupców i gońców.',
    tacticalTip: 'W zwarciu przechodzi do gardy przy niskim HP — dobij go manewrem [R] lub atakiem z zaskoczenia [A].'
  },
  {
    id: 'rabus',
    habitat: 'Przełęcz · Spalone Ruiny · Trakt',
    lootDrops: ['Grosze', 'Zdobyczny toporek', 'Bandaż'],
    loreText: 'Obdarty rzezimieszek z szajki z przełęczy, uzbrojony w wyszczerbiony topór lub pałkę.',
    tacticalTip: 'Podatny na Krwawienie i szybkie wyeliminowanie zanim okrąży cię z kompanami.'
  },
  {
    id: 'rabus_lucznik',
    habitat: 'Bór Kłusowników · Stary Trakt',
    lootDrops: ['Strzały', 'Łuk myśliwski', 'Grosze'],
    loreText: 'Strzelec zasadzki trzymający dystans między drzewami i ostrzeliwujący wędrowców.',
    tacticalTip: 'Korzystaj z Osłon terenowych (-20% trafienia dyst.) lub przyprzyj go do krawędzi, by wymusić słaby cios nożem.'
  },
  {
    id: 'klusownik',
    habitat: 'Bór Kłusowników · Las Rubieży',
    lootDrops: ['Strzały', 'Surowe mięso', 'Skóra'],
    loreText: 'Leśny strzelec z Boru Kłusowników, znający każdą ścieżkę i wykrot w Głuszy.',
    tacticalTip: 'Odskakuje przy próbie zwarcia — użyj Pchnięcia Włócznią (2 kafle), Strzału w Ścięgno lub Świecy dymnej.'
  },
  {
    id: 'maruder',
    habitat: 'Spalona Osada · Pobojowisko',
    lootDrops: ['Grosze', 'Flasza oleju', 'Łup wojenny'],
    loreText: 'Zbrojny szabrownik żerujący na spalonych osadach i porzuconych wozach.',
    tacticalTip: 'Walczy w grupie wokół ognisk i beczek ze smołą — zdetonuj beczkę (3 AP), by podpalić cały oddział.'
  },
  {
    id: 'herszt_zbojcow',
    habitat: 'Obóz Banitów · Spalone Ruiny',
    lootDrops: ['Ciężki pancerz', 'Sakiewka srebra', 'Trofeum herszta'],
    loreText: 'Brutalny przywódca banitów w ciężkim pancerzu lamelkowym i szyszaku.',
    tacticalTip: 'Gdy bierze zamach (⚠️), włącz Gardę [3] lub ogłusz go Garnkiem huku / Hukiem Zaporowym.'
  },
  {
    id: 'wilk',
    habitat: 'Wilcza Nora · Stary Trakt · Las Rubieży',
    lootDrops: ['Wilcza skóra', 'Wilczy kieł', 'Surowe mięso'],
    loreText: 'Wygłodniały drapieżnik z Wilczej Nory i Starego Traktu, polujący w zgranej watasze.',
    tacticalTip: 'Wilki flankują i nakładają Krwawienie — nie daj się otoczyć i trzymaj bandaże na Pasie [4–7].'
  },
  {
    id: 'dzik',
    habitat: 'Las Rubieży · Bór Kłusowników',
    lootDrops: ['Szable odyńca', 'Gruba skóra', 'Surowe mięso'],
    loreText: 'Masywny odyniec z gęstwiny Lasu Rubieży, szarżujący bez strachu na każdego intruza.',
    tacticalTip: 'Duża pula HP, ale niska obrona — broń drzewcowa i celowane ciosy szybko go powalą.'
  },
  {
    id: 'zmija_lesna',
    habitat: 'Kamienne Rozpadliny · Bagna · Las',
    lootDrops: ['Gruczoł jadowy', 'Skóra żmii'],
    loreText: 'Zwinna żmija kryjąca się w paprociach i kamiennych rozpadlinach.',
    tacticalTip: 'Jej ukąszenie nakłada Zatrucie (-10% trafienia i obrażenia co turę) — miej pod ręką Odtrutkę.'
  },
  {
    id: 'utopiec',
    habitat: 'Bagna Szarej Wody · Zalane Sztolnie',
    lootDrops: ['Mózg utopca', 'Bagienne ziele', 'Stare monety'],
    loreText: 'Trupi stwór z Bagien Szarej Wody i zalanych sztolni, wciągający ofiary w topiel.',
    tacticalTip: 'Bardzo groźny w grupie nad wodą — ogień (Flasza oleju, beczki) oraz cięcia mieczem szybko go niszczą.'
  },
  {
    id: 'blednik',
    habitat: 'Bagna Szarej Wody · Nocne Uroczysko',
    lootDrops: ['Pył błędnika', 'Eteryczna iskra'],
    loreText: 'Zdradliwy świetlik moczarów, mamiący podróżnych we mgle i sprowadzający rozkojarzenie.',
    tacticalTip: 'Niska wytrzymałość, ale wysoka zwinność — użyj broni o wysokiej celności lub ataku obszarowego.'
  },
  {
    id: 'skrzat_zlosnik',
    habitat: 'Stary Młyn · Leśne Ostępy',
    lootDrops: ['Drobne świecidełka', 'Zioła', 'Grosze'],
    loreText: 'Złośliwy duch leśnych ostępów i opuszczonych młynów, rzucający klątwy i kamienie.',
    tacticalTip: 'Nie pozwól mu przedłużać starcia — szybki doskok i jeden celny manewr wystarczą.'
  },
  {
    id: 'upior_zwiadowca',
    habitat: 'Uroczysko · Okolice Starej Kopalni',
    lootDrops: ['Popiół upiora', 'Odłamek gwiezdnego żelaza'],
    loreText: 'Pomniejszy cień zrodzony w pobliżu spadłego gwiezdnego żelaza, patrolujący mroczne uroczyska.',
    tacticalTip: 'Zwykła stal zadaje mu ułamek obrażeń — użyj Flaszy oleju, ognia lub Gwiezdnego Ostrza.'
  },
  {
    id: 'upior_nocy',
    habitat: 'Stara Kopalnia · Uroczysko · Stary Młyn',
    lootDrops: ['Esencja zmory', 'Gwiezdny pył', 'Relikt'],
    loreText: 'Pradawna Zmora z Uroczyska, Starego Młyna i głębi Starej Kopalni, niemal niewrażliwa na zwykłe żelazo.',
    tacticalTip: 'Odporna (-90%) na zwykłe cięcia i kłucia! Używaj Flaszy oleju (×2 obr.), wybuchowych beczek lub Gwiezdnego Ostrza od Bogdana.'
  }
];

export interface EvaluatedBestiaryEntry {
  id: string;
  name: string;
  archetypeLabel: string;
  habitat: string;
  lootDrops: readonly string[];
  unlocked: boolean;
  killCount: number;
  hunterLoreActive: boolean;
  masterTierActive: boolean;
  masteryTier: 0 | 1 | 2;
  hp: number;
  ap: number;
  defense: number;
  pixArtId: string | null;
  resistances: EnemyResistanceTag[];
  loreText: string;
  tacticalTip: string;
}

export interface BestiaryProgressSummary {
  total: number;
  unlocked: number;
  tier1Count: number;
  tier2Count: number;
  pctUnlocked: number;
}

export function summarizeBestiaryProgress(
  entries: readonly EvaluatedBestiaryEntry[]
): BestiaryProgressSummary {
  const total = entries.length;
  const unlocked = entries.filter((e) => e.unlocked).length;
  const tier1Count = entries.filter((e) => e.hunterLoreActive).length;
  const tier2Count = entries.filter((e) => e.masterTierActive).length;
  const pctUnlocked = total > 0 ? Math.round((unlocked / total) * 100) : 0;
  return { total, unlocked, tier1Count, tier2Count, pctUnlocked };
}

export function recordBestiaryEncounter(
  state: OstrzeGameState | null | undefined,
  originId: string | null | undefined
): void {
  if (!state || !originId) return;
  if (!BESTIARY_META.some((m) => m.id === originId)) return;
  state.flags[`bestiary_seen_${originId}`] = true;
}

export function recordBestiaryKill(
  state: OstrzeGameState | null | undefined,
  originId: string | null | undefined
): { newKillCount: number; justUnlockedHunterLore: boolean; justUnlockedMasterTier: boolean } {
  if (!state || !originId || !BESTIARY_META.some((m) => m.id === originId)) {
    return { newKillCount: 0, justUnlockedHunterLore: false, justUnlockedMasterTier: false };
  }
  state.flags[`bestiary_seen_${originId}`] = true;
  const key = `bestiary_kills_${originId}`;
  const prev = state.vars[key] ?? 0;
  const next = prev + 1;
  state.vars[key] = next;
  return {
    newKillCount: next,
    justUnlockedHunterLore: prev < HUNTER_LORE_KILL_THRESHOLD && next >= HUNTER_LORE_KILL_THRESHOLD,
    justUnlockedMasterTier: prev < HUNTER_MASTER_KILL_THRESHOLD && next >= HUNTER_MASTER_KILL_THRESHOLD
  };
}

export function getHunterLoreBonusDamage(
  state: OstrzeGameState | null | undefined,
  originId: string | null | undefined
): number {
  if (!state || !originId) return 0;
  const kills = state.vars[`bestiary_kills_${originId}`] ?? 0;
  if (kills >= HUNTER_MASTER_KILL_THRESHOLD) return HUNTER_MASTER_BONUS_DAMAGE;
  return kills >= HUNTER_LORE_KILL_THRESHOLD ? HUNTER_LORE_BONUS_DAMAGE : 0;
}

export function getHunterLoreCritBonusPct(
  state: OstrzeGameState | null | undefined,
  originId: string | null | undefined
): number {
  if (!state || !originId) return 0;
  const kills = state.vars[`bestiary_kills_${originId}`] ?? 0;
  return kills >= HUNTER_MASTER_KILL_THRESHOLD ? HUNTER_MASTER_CRIT_BONUS_PCT : 0;
}

export function evaluateBestiaryEntries(
  state: OstrzeGameState,
  data: OriginGameData
): EvaluatedBestiaryEntry[] {
  const archetypeLabels = {
    boss: '👑 Boss / Elita',
    ranged_kiter: '🏹 Strzelec',
    predator: '🐺 Drapieżnik',
    melee_cautious: '⚔️ Zbrojny'
  } as const;

  return BESTIARY_META.map((meta) => {
    const def = data.enemies.find((e) => e.id === meta.id);
    const killCount = state.vars[`bestiary_kills_${meta.id}`] ?? 0;
    const unlocked = Boolean(state.flags[`bestiary_seen_${meta.id}`]) || killCount > 0;
    const archetype = resolveEnemyArchetype(meta.id, def);
    const masterTierActive = killCount >= HUNTER_MASTER_KILL_THRESHOLD;
    const hunterLoreActive = killCount >= HUNTER_LORE_KILL_THRESHOLD;
    const masteryTier: 0 | 1 | 2 = masterTierActive ? 2 : hunterLoreActive ? 1 : 0;
    return {
      id: meta.id,
      name: def?.name ?? meta.id,
      archetypeLabel: archetypeLabels[archetype],
      habitat: meta.habitat,
      lootDrops: meta.lootDrops,
      unlocked,
      killCount,
      hunterLoreActive,
      masterTierActive,
      masteryTier,
      hp: def?.hp ?? 20,
      ap: def?.ap ?? 6,
      defense: def?.defense ?? 10,
      pixArtId: resolveEnemyPixArtId(meta.id, def?.name ?? meta.id),
      resistances: formatEnemyResistances(meta.id, data),
      loreText: meta.loreText,
      tacticalTip: meta.tacticalTip
    };
  });
}
