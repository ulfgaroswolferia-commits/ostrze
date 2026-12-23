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
  displayName?: string;
  defaultHp?: number;
  defaultAp?: number;
  defaultDefense?: number;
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
  },
  // === Akt III (Gwiazdy) ===
  {
    id: 'straz_szklanna',
    displayName: 'Strażnik Szklany',
    defaultHp: 38,
    defaultAp: 7,
    defaultDefense: 12,
    habitat: 'Pole Szkła · Ruiny Stacji · Szczelina Odłamków',
    lootDrops: ['Odłamek szklany', 'Gwiezdny pył', 'Grosze'],
    loreText: 'Milczący konstrukt z hartowanego szkła gwiazdowego, pilnujący dawnych węzłów rezonansu wokół Obserwatorium.',
    tacticalTip: 'Aktywuj Kryształy Rezonansu (+2 AP) przed walką i rozbijaj jego gardę ciężkimi ciosami lub bronią z gwiezdnego metalu.'
  },
  {
    id: 'straznik_progu',
    displayName: 'Strażnik Progu',
    defaultHp: 42,
    defaultAp: 7,
    defaultDefense: 13,
    habitat: 'Wrak Maszyny · Ostatnia Strażnica',
    lootDrops: ['Rdzeń rezonansu', 'Złom stalowy', 'Grosze'],
    loreText: 'Ciężko opancerzony wartownik dawnych wraków, zrośnięty z miedzianymi przewodami i ciemnym szkłem.',
    tacticalTip: 'Wolniejszy, ale bardzo twardy — korzystaj z Przełamania Gardy [2]/[R] oraz wybuchowych beczek z olejem.'
  },
  {
    id: 'szeptacz',
    displayName: 'Szeptacz Ciszy',
    defaultHp: 34,
    defaultAp: 8,
    defaultDefense: 13,
    habitat: 'Krater Gwiazdy · Zapadlisko Ciszy · Szczelina Odłamków',
    lootDrops: ['Pył ciszy', 'Odłamek szkła'],
    loreText: 'Eteryczna sylwetka rodząca się tam, gdzie dźwięk zamiera. Jej szept mąci zmysły i wysysa Wolę.',
    tacticalTip: 'Wysoka zwinność i mobilność — nie daj się okrążyć i kontruj ogniem, Flaszą oleju lub Ostrzem Gwiazd.'
  },
  {
    id: 'kustosz_kabli',
    displayName: 'Kustosz Kabli',
    defaultHp: 44,
    defaultAp: 7,
    defaultDefense: 12,
    habitat: 'Krater Gwiazdy · Rozbita Łódź · Krypta Astrolabium',
    lootDrops: ['Miedziane cewki', 'Odłamek rdzenia', 'Grosze'],
    loreText: 'Zniekształcony strażnik starych przewodów zasilających, czerpiący energię z pękniętych rdzeni.',
    tacticalTip: 'W Krypcie Astrolabium trzymaj dystans przed Widmowym Rozdarciem i przerywaj jego szarże ogłuszeniem.'
  },
  {
    id: 'pelnomocnik_rdzenia',
    displayName: 'Pełnomocnik Rdzenia (Boss)',
    defaultHp: 96,
    defaultAp: 8,
    defaultDefense: 14,
    habitat: 'Ruiny Stacji (Akt III — Finał)',
    lootDrops: ['Czysty Odłamek Rdzenia', 'Element Setu Obserwatora', 'Grosze'],
    loreText: 'Głos dawnej stacji, mówiący przez pęknięte szkło. Broni dostępu do zapisów o pochodzeniu Wiru.',
    tacticalTip: 'Poniżej 50% HP uruchamia Przeciążenie Rdzenia (przeskok + +2 AP). Wykorzystaj kryształy rezonansu i Gardę [G] przeciw Rozdarciu.'
  },
  // === Akt IVa–IVc (Front, Stolica Ulfgród & Loch) ===
  {
    id: 'cesarski_pikinier',
    displayName: 'Cesarski Pikinier',
    defaultHp: 46,
    defaultAp: 7,
    defaultDefense: 13,
    habitat: 'Obóz Cesarski · Przeprawa przez Szarą · Koszary Ulfgrodu',
    lootDrops: ['Żołd cesarski', 'Bandaż', 'Złom stalowy'],
    loreText: 'Zdyscyplinowany żołnierz liniowy Cesarstwa, walczący w zwartym szyku piką i pawężą.',
    tacticalTip: 'Często wchodzi w Gardę — używaj Finty, Przełamania lub dymu z beczek prochu, by rozbić formację.'
  },
  {
    id: 'jarnowski_strzelec',
    displayName: 'Jarnowski Strzelec',
    defaultHp: 40,
    defaultAp: 7,
    defaultDefense: 12,
    habitat: 'Obóz Jarnowian · Pole Bitwy · Okopy Saperów',
    lootDrops: ['Proch czarny', 'Kule ołowiane', 'Grosze'],
    loreText: 'Zaprawiony w boju rusznicarz z wyspy Jarnowo. Jego salwa z bliskiej odległości potrafi przebić lżejszy pancerz.',
    tacticalTip: 'Odpalaj beczki prochu (zasłona dymna oślepia strzelców na 2 tury) i szybko skracaj dystans!'
  },
  {
    id: 'setnik_hauk',
    displayName: 'Setnik Hauk (Boss)',
    defaultHp: 108,
    defaultAp: 8,
    defaultDefense: 14,
    habitat: 'Obóz Jarnowian na Pogórzu (Akt IVa — Finał)',
    lootDrops: ['Rozkazy Frontu', 'Element Setu Frontu', 'Grosze'],
    loreText: 'Bezwzględny dowódca jarnowskiej linii nad Szarą. Łączy twardy szermierczy styl z salwami swoich strzelców.',
    tacticalTip: 'W Fazie II wzywa strzelców i rzuca Salwę Zaporową — zostaw beczkę prochu na jego posiłki i blokuj zamachy Gardą [G].'
  },
  {
    id: 'cesarski_weszyciel',
    displayName: 'Cesarski Węszyciel',
    defaultHp: 48,
    defaultAp: 8,
    defaultDefense: 14,
    habitat: 'Ulfgród · Stare Wodociągi · Piwnice Szklarzy',
    lootDrops: ['Sygnet węszyciela', 'Ostrze sztyletu', 'Grosze'],
    loreText: 'Tajny agent stolicy, tropiący buntowników i uciekinierów z pomocą psów oraz zatrutych ostrzy.',
    tacticalTip: 'Szybki i groźny w zasadzce — trzymaj Odtrutkę na pasie i nie pozwól mu zajść się od pleców.'
  },
  {
    id: 'kieszonkowiec',
    displayName: 'Kieszonkowiec z Ulfgrodu',
    defaultHp: 32,
    defaultAp: 8,
    defaultDefense: 13,
    habitat: 'Ulfgród · Targ pod Murem · Zaułek Szklarzy',
    lootDrops: ['Sakiewka monet', 'Sztylet uliczny', 'Grosze'],
    loreText: 'Zwinny uliczny złodziej z dolnych dzielnic Ulfgrodu, polujący na nieuwagę przyjezdnych w tłumie.',
    tacticalTip: 'Ma mało zdrowia, ale jest szybki — przytrzymaj go z bliska i nie daj mu wycofać się za zaułek.'
  },
  {
    id: 'rzezimieszek_port',
    displayName: 'Rzezimieszek Portowy',
    defaultHp: 44,
    defaultAp: 7,
    defaultDefense: 12,
    habitat: 'Port Rzeczny · Targ pod Murem · Komora Śluz',
    lootDrops: ['Grosze', 'Kordelas', 'Prowiant'],
    loreText: 'Nożownik z rzecznych nabrzeży Ulfgrodu, żyjący z przemytu i haraczy podczas wojennej blokady.',
    tacticalTip: 'Walczy brudno w grupie — eliminuj pojedynczo i wykorzystuj wąskie przejścia między skrzyniami.'
  },
  {
    id: 'upior_schodow',
    displayName: 'Upiór Schodów',
    defaultHp: 52,
    defaultAp: 8,
    defaultDefense: 14,
    habitat: 'Cmentarz Zbiorowy · Opuszczony Klasztor · Loch pod Pałacem',
    lootDrops: ['Popiół upiora', 'Relikt Ciszy'],
    loreText: 'Zimna zjawa błąkająca się po kamiennych stopniach pod Ulfgrodem, żywiąca się strachem skazańców.',
    tacticalTip: 'Silna odporność na zwykłą stal — sięgnij po Flaszę oleju, ogień lub wykute Ostrze Gwiazd.'
  },
  {
    id: 'niespiacy_straznik',
    displayName: 'Nieśpiący — Strażnik Lochu (Boss)',
    defaultHp: 118,
    defaultAp: 8,
    defaultDefense: 15,
    habitat: 'Loch pod Pałacem (Akt IVc — Finał)',
    lootDrops: ['Klucz Komory Ciszy', 'Element Setu Cienia Ulfgrodu', 'Grosze'],
    loreText: 'Najstarszy strażnik pałacowych podziemi, który od dekad nie zmrużył oka, pilnując tajemnicy cesarza.',
    tacticalTip: 'W Fazie II wzmacnia Gardę i zyskuje +2 AP — przełamuj jego tarczę manewrem [2]/[R] i unikaj Fali Strachu.'
  },
  // === Akt V–VI (Jarnowo & Wir na Łysej Skale) ===
  {
    id: 'szabrownik_wrakow',
    displayName: 'Szabrownik Wraków',
    defaultHp: 52,
    defaultAp: 7,
    defaultDefense: 13,
    habitat: 'Cmentarz Łodzi · Wraki Floty · Rafy Wraków',
    lootDrops: ['Srebro z wraku', 'Hak abordażowy', 'Grosze'],
    loreText: 'Wyspiarski grabieżca przeszukujący rozbite okręty w poszukiwaniu prochu, stali i czarnego szkła.',
    tacticalTip: 'Podobnie jak maruderzy lubi walczyć przy beczkach smoły — podpal pole walki na starcie starcia.'
  },
  {
    id: 'jarnowski_kowal',
    displayName: 'Kowal Szturmowy Jarnowa',
    defaultHp: 58,
    defaultAp: 7,
    defaultDefense: 14,
    habitat: 'Stocznia · Wraki Floty · Obóz Jarnowian',
    lootDrops: ['Hartowana stal', 'Ciężki młot', 'Grosze'],
    loreText: 'Potężny rzemieślnik-weteran z kuźni Jarnowa, walczący ciężkim młotem zdolnym skruszyć tarczę.',
    tacticalTip: 'Wysoka pula HP i mocne ciosy obuchowe — narzucaj Krwawienie i trzymaj dystans włócznią lub unikami.'
  },
  {
    id: 'sluga_wiru',
    displayName: 'Sługa Wiru',
    defaultHp: 56,
    defaultAp: 8,
    defaultDefense: 14,
    habitat: 'Dom z Czarnego Szkła · Łysa Skała · Wir na Łysej Skale',
    lootDrops: ['Odłamek Czarnego Szkła', 'Esencja Wiru'],
    loreText: 'Pusty pancerz wypełniony błękitnym światłem zza Bramy. Porusza się bez dźwięku i bez lęku.',
    tacticalTip: 'Niewrażliwy na Strach — najskuteczniejsze są ciosy Ostrzem Gwiazd, ogień oraz Przełamanie Gardy.'
  },
  {
    id: 'straznik_czarnego_szkla',
    displayName: 'Strażnik Czarnego Szkła (Boss)',
    defaultHp: 128,
    defaultAp: 8,
    defaultDefense: 15,
    habitat: 'Dom z Czarnego Szkła (Akt V — Finał)',
    lootDrops: ['Pieczęć Czarnego Szkła', 'Element Setu Jarnowa', 'Grosze'],
    loreText: 'Odbicie dawnych wojowników zamknięte w monolicie z czarnego szkła na brzegu Jarnowa.',
    tacticalTip: 'W Fazie II przeskakuje za taflę i przyspiesza (+2 AP). Oszczędzaj Garnek Huku na przerwanie Widmowego Rozdarcia.'
  },
  {
    id: 'istota_wir',
    displayName: 'Istota zza Gwiazd (Boss Finałowy)',
    defaultHp: 155,
    defaultAp: 9,
    defaultDefense: 16,
    habitat: 'Wir na Łysej Skale (Akt VI — Finał Kampanii)',
    lootDrops: ['Spłacony Dług', 'Święty Spokój'],
    loreText: 'Byt zza spadających gwiazd, który nałożył na bohatera Dług i podsycał wojnę między Cesarstwem a Jarnowem.',
    tacticalTip: 'Rozbrój Halę Cewek (+2 AP) przed finałem! W Fazie II regeneruje część HP z Wiru — Podpalenie zmniejsza leczenie o połowę.'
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

const BESTIARY_ID_ALIASES: Readonly<Record<string, string>> = {
  pelnomocnik: 'pelnomocnik_rdzenia',
  rzezimieszek_z_portu: 'rzezimieszek_port',
  niespiacy: 'niespiacy_straznik',
  straznik_wiru: 'straznik_czarnego_szkla',
  istota_szklanna: 'istota_wir'
};

export function resolveCanonicalBestiaryId(originId: string | null | undefined): string | null {
  if (!originId) return null;
  const mapped = BESTIARY_ID_ALIASES[originId] ?? originId;
  return BESTIARY_META.some((m) => m.id === mapped) ? mapped : null;
}

export function recordBestiaryEncounter(
  state: OstrzeGameState | null | undefined,
  originId: string | null | undefined
): void {
  const canonical = resolveCanonicalBestiaryId(originId);
  if (!state || !canonical) return;
  state.flags[`bestiary_seen_${canonical}`] = true;
}

export function recordBestiaryKill(
  state: OstrzeGameState | null | undefined,
  originId: string | null | undefined
): { newKillCount: number; justUnlockedHunterLore: boolean; justUnlockedMasterTier: boolean } {
  const canonical = resolveCanonicalBestiaryId(originId);
  if (!state || !canonical) {
    return { newKillCount: 0, justUnlockedHunterLore: false, justUnlockedMasterTier: false };
  }
  state.flags[`bestiary_seen_${canonical}`] = true;
  const key = `bestiary_kills_${canonical}`;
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
  const canonical = resolveCanonicalBestiaryId(originId);
  if (!state || !canonical) return 0;
  const kills = state.vars[`bestiary_kills_${canonical}`] ?? 0;
  if (kills >= HUNTER_MASTER_KILL_THRESHOLD) return HUNTER_MASTER_BONUS_DAMAGE;
  return kills >= HUNTER_LORE_KILL_THRESHOLD ? HUNTER_LORE_BONUS_DAMAGE : 0;
}

export function getHunterLoreCritBonusPct(
  state: OstrzeGameState | null | undefined,
  originId: string | null | undefined
): number {
  const canonical = resolveCanonicalBestiaryId(originId);
  if (!state || !canonical) return 0;
  const kills = state.vars[`bestiary_kills_${canonical}`] ?? 0;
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
    const def = data.enemies.find(
      (e) => e.id === meta.id || BESTIARY_ID_ALIASES[e.id] === meta.id
    );
    const dataEnemyId = def?.id ?? meta.id;
    const killCount = state.vars[`bestiary_kills_${meta.id}`] ?? 0;
    const unlocked = Boolean(state.flags[`bestiary_seen_${meta.id}`]) || killCount > 0;
    const archetype = resolveEnemyArchetype(dataEnemyId, def);
    const masterTierActive = killCount >= HUNTER_MASTER_KILL_THRESHOLD;
    const hunterLoreActive = killCount >= HUNTER_LORE_KILL_THRESHOLD;
    const masteryTier: 0 | 1 | 2 = masterTierActive ? 2 : hunterLoreActive ? 1 : 0;
    return {
      id: meta.id,
      name: def?.name ?? meta.displayName ?? meta.id,
      archetypeLabel: archetypeLabels[archetype],
      habitat: meta.habitat,
      lootDrops: meta.lootDrops,
      unlocked,
      killCount,
      hunterLoreActive,
      masterTierActive,
      masteryTier,
      hp: def?.hp ?? meta.defaultHp ?? 20,
      ap: def?.ap ?? meta.defaultAp ?? 6,
      defense: def?.defense ?? meta.defaultDefense ?? 10,
      pixArtId: resolveEnemyPixArtId(meta.id, def?.name ?? meta.displayName ?? meta.id),
      resistances: formatEnemyResistances(dataEnemyId, data),
      loreText: meta.loreText,
      tacticalTip: meta.tacticalTip
    };
  });
}
