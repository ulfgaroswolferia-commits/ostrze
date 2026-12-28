import type { OstrzeAmbienceMood } from '../audio/ostrzeAudio';
import type {
  ConditionSpec,
  OriginGameData,
  OriginTravelEventDef,
  OstrzeGameState
} from '../data/originTypes';
import { evaluateCondition } from './conditions';
import type { SeededRng } from './dice';
import { timeOfDay } from './time';
import type { ChapterId } from '../state/saveManager';

export interface OstrzeLocationMeta {
  id: string;
  chapter: ChapterId;
  name: string;
  subtitle: string;
  danger: number;
  ambience: OstrzeAmbienceMood;
  travelMinutes: number;
}

export const OSTRZE_LOCATIONS: readonly OstrzeLocationMeta[] = [
  {
    id: 'brzezina_dziedziniec',
    chapter: 'prologue',
    name: 'Brzezina — Dziedziniec',
    subtitle: 'Szkoła Ostrzy na Pogórzu',
    danger: 1,
    ambience: 'dawn',
    travelMinutes: 90
  },
  {
    id: 'trakt_zasadzka',
    chapter: 'prologue',
    name: 'Leśny Trakt',
    subtitle: 'Droga przez lasy Pogórza',
    danger: 2,
    ambience: 'forest',
    travelMinutes: 75
  },
  {
    id: 'uroczysko_noc',
    chapter: 'prologue',
    name: 'Uroczysko',
    subtitle: 'Polana na skraju boru',
    danger: 3,
    ambience: 'creepy_forest',
    travelMinutes: 90
  },
  {
    id: 'pobojowisko_swit',
    chapter: 'prologue',
    name: 'Rozdroże i Pobojowisko',
    subtitle: 'Przedpola Wilczego Brodu',
    danger: 2,
    ambience: 'dawn',
    travelMinutes: 60
  },
  {
    id: 'wilczy_brod',
    chapter: 'chapter1',
    name: 'Strażnica Wilczy Bród',
    subtitle: 'Główna strażnica na Pogórzu',
    danger: 1,
    ambience: 'town',
    travelMinutes: 60
  },
  {
    id: 'wilcza_nora',
    chapter: 'chapter1',
    name: 'Wilcza Nora',
    subtitle: 'Wąwóz w górę strumienia',
    danger: 3,
    ambience: 'creepy_forest',
    travelMinutes: 80
  },
  {
    id: 'wilczy_las',
    chapter: 'chapter1',
    name: 'Las Rubieży',
    subtitle: 'Puszcza wokół Wilczego Brodu',
    danger: 2,
    ambience: 'forest',
    travelMinutes: 75
  },
  {
    id: 'stary_mlyn',
    chapter: 'chapter1',
    name: 'Stary Młyn nad Rzeką',
    subtitle: 'Młyn Ostapa przy brodzie',
    danger: 2,
    ambience: 'dawn',
    travelMinutes: 60
  },
  {
    id: 'trakt_kupiecki',
    chapter: 'chapter1',
    name: 'Trakt Kupiecki',
    subtitle: 'Gościniec ku przełęczy',
    danger: 2,
    ambience: 'forest',
    travelMinutes: 85
  },
  {
    id: 'lesniczowka',
    chapter: 'chapter1',
    name: 'Leśniczówka na Skraju Puszczy',
    subtitle: 'Siedziba leśniczego',
    danger: 2,
    ambience: 'forest',
    travelMinutes: 75
  },
  {
    id: 'ruiny_straznicy',
    chapter: 'chapter1',
    name: 'Ruiny Starej Strażnicy',
    subtitle: 'Zarośnięte gruzowisko na wzgórzu',
    danger: 3,
    ambience: 'creepy_forest',
    travelMinutes: 95
  },
  {
    id: 'ostoja_zbojcow',
    chapter: 'chapter1',
    name: 'Ostoja Zbójców',
    subtitle: 'Ukryty obóz herszta na wschód od Wilczego Brodu',
    danger: 3,
    ambience: 'forest',
    travelMinutes: 150
  },
  {
    id: 'twierdza_graniczna',
    chapter: 'chapter1',
    name: 'Twierdza Graniczna',
    subtitle: 'Opuszczony fort celny na skraju Pogórza',
    danger: 3,
    ambience: 'creepy_forest',
    travelMinutes: 180
  },
  {
    id: 'kamienna_przelecz',
    chapter: 'chapter1',
    name: 'Kamienna Przełęcz',
    subtitle: 'Górski przesmyk Pogórza',
    danger: 3,
    ambience: 'dawn',
    travelMinutes: 110
  },
  {
    id: 'gluszec',
    chapter: 'chapter2',
    name: 'Osada Głuszec',
    subtitle: 'Leśna osada za Kamienną Przełęczą',
    danger: 1,
    ambience: 'town',
    travelMinutes: 90
  },
  {
    id: 'bor_klusownikow',
    chapter: 'chapter2',
    name: 'Bór Kłusowników',
    subtitle: 'Gęsty bór pełen sideł i obozów maruderów',
    danger: 3,
    ambience: 'forest',
    travelMinutes: 105
  },
  {
    id: 'stary_trakt',
    chapter: 'chapter2',
    name: 'Stary Trakt',
    subtitle: 'Zarośnięty gościniec i wąwóz zaginionej karawany',
    danger: 3,
    ambience: 'forest',
    travelMinutes: 120
  },
  {
    id: 'kapliczka_rozstaje',
    chapter: 'chapter2',
    name: 'Kapliczka na Rozstajach',
    subtitle: 'Stara kapliczka, pustelnik i Siostra Halina',
    danger: 1,
    ambience: 'dawn',
    travelMinutes: 75
  },
  {
    id: 'kamieniolom',
    chapter: 'chapter2',
    name: 'Kamieniołom',
    subtitle: 'Głęboka sztolnia, dozorca i ranny górnik',
    danger: 3,
    ambience: 'creepy_forest',
    travelMinutes: 110
  },
  {
    id: 'bagna_szarej_wody',
    chapter: 'chapter2',
    name: 'Bagna Szarej Wody',
    subtitle: 'Zbutwiała grobla, trzcinowisko i topiel z utopcami',
    danger: 4,
    ambience: 'creepy_forest',
    travelMinutes: 130
  },
  {
    id: 'wzgorze_wartownicze',
    chapter: 'chapter2',
    name: 'Wzgórze Wartownicze',
    subtitle: 'Punkt obserwacyjny i szlak cesarskiej obławy',
    danger: 4,
    ambience: 'dawn',
    travelMinutes: 115
  },
  {
    id: 'spalona_osada',
    chapter: 'chapter2',
    name: 'Spalona Osada',
    subtitle: 'Zgliszcza po pożodze, ocalała piwnica i maruderzy',
    danger: 3,
    ambience: 'creepy_forest',
    travelMinutes: 140
  },
  {
    id: 'stara_kopalnia',
    chapter: 'chapter2',
    name: 'Stara Kopalnia',
    subtitle: 'Zalana sztolnia i żyła gwiezdnego żelaza',
    danger: 4,
    ambience: 'dungeon',
    travelMinutes: 150
  },
  // Akt III — Gwiazdy (9 lokacji kanonicznych + 2 poboczne mini-lokacje setowe)
  {
    id: 'obserwatorium',
    chapter: 'chapter3',
    name: 'Obserwatorium na Szklanym Wzgórzu',
    subtitle: 'Siedziba Hieronima, kuźnia Brygidy i tablica zleceń',
    danger: 1,
    ambience: 'dawn',
    travelMinutes: 60
  },
  {
    id: 'pole_szkla',
    chapter: 'chapter3',
    name: 'Pole Szkła',
    subtitle: 'Szklista pustka i strefy rezonansu odłamków',
    danger: 3,
    ambience: 'dawn',
    travelMinutes: 80
  },
  {
    id: 'krater_gwiazdy',
    chapter: 'chapter3',
    name: 'Krater Spadłej Gwiazdy',
    subtitle: 'Miejsce uderzenia i żyła gwiezdnego metalu',
    danger: 4,
    ambience: 'void_vortex',
    travelMinutes: 140
  },
  {
    id: 'menhiry',
    chapter: 'chapter3',
    name: 'Krąg Menhirów',
    subtitle: 'Kamienie na wzgórzu i szałas pustelnika',
    danger: 2,
    ambience: 'forest',
    travelMinutes: 100
  },
  {
    id: 'wrak_maszyny',
    chapter: 'chapter3',
    name: 'Wrak Maszyny',
    subtitle: 'Obca konstrukcja i panel sterowniczy',
    danger: 3,
    ambience: 'void_vortex',
    travelMinutes: 110
  },
  {
    id: 'zapadlisko_ciszy',
    chapter: 'chapter3',
    name: 'Zapadlisko Ciszy',
    subtitle: 'Mglista kotlina, w której milkną ptaki',
    danger: 3,
    ambience: 'dungeon',
    travelMinutes: 120
  },
  {
    id: 'ostatnia_strazica',
    chapter: 'chapter3',
    name: 'Ostatnia Strażnica',
    subtitle: 'Wieża na górskiej grani i Stary Żołnierz',
    danger: 2,
    ambience: 'dawn',
    travelMinutes: 130
  },
  {
    id: 'rozbita_lodz',
    chapter: 'chapter3',
    name: 'Rozbita łódź z nieba',
    subtitle: 'Rdzawy kadłub pod Szklanymi Wzgórzami',
    danger: 3,
    ambience: 'creepy_forest',
    travelMinutes: 135
  },
  {
    id: 'ruiny_stacji',
    chapter: 'chapter3',
    name: 'Ruiny stacji',
    subtitle: 'Zimna wieża Rdzenia i Pełnomocnik Rdzenia',
    danger: 4,
    ambience: 'void_vortex',
    travelMinutes: 160
  },
  {
    id: 'szczelina_odlamkow',
    chapter: 'chapter3',
    name: 'Szczelina Odłamków',
    subtitle: 'Zlecenie poboczne — gniazdo szkła i element setu Obserwatora',
    danger: 3,
    ambience: 'void_vortex',
    travelMinutes: 90
  },
  {
    id: 'krypta_astrolabium',
    chapter: 'chapter3',
    name: 'Krypta Astrolabium',
    subtitle: 'Zlecenie poboczne — dawna komora Bractwa Gwiazd i relikty setu',
    danger: 4,
    ambience: 'dungeon',
    travelMinutes: 105
  },
  // Akt IVa — Front (9 lokacji kanonicznych + 2 poboczne mini-lokacje setowe)
  {
    id: 'oboz_wronia',
    chapter: 'chapter4a',
    name: 'Obóz na Wroniej Górze',
    subtitle: 'Główny obóz frontowy, szpital polowy Dobromiły i kantyna',
    danger: 1,
    ambience: 'war_camp',
    travelMinutes: 60
  },
  {
    id: 'przeprawa_szarej',
    chapter: 'chapter4a',
    name: 'Przeprawa przez Szarą',
    subtitle: 'Zerwany most i posterunki po obu brzegach',
    danger: 2,
    ambience: 'forest',
    travelMinutes: 85
  },
  {
    id: 'pole_bitwy',
    chapter: 'chapter4a',
    name: 'Pole sprzed trzech dni',
    subtitle: 'Pobojowisko, szulerzy i stada kruków',
    danger: 3,
    ambience: 'war_camp',
    travelMinutes: 95
  },
  {
    id: 'spalona_wies',
    chapter: 'chapter4a',
    name: 'Skjeldowo, pogorzelisko',
    subtitle: 'Spalone chałupy i zatruta studnia pod Skjeldowem',
    danger: 2,
    ambience: 'creepy_forest',
    travelMinutes: 90
  },
  {
    id: 'ruiny_fortu',
    chapter: 'chapter4a',
    name: 'Ruiny fortu granicznego',
    subtitle: 'Stara twierdza na linii frontu',
    danger: 3,
    ambience: 'dawn',
    travelMinutes: 115
  },
  {
    id: 'oboz_cesarski_przedni',
    chapter: 'chapter4a',
    name: 'Przedni obóz cesarski',
    subtitle: 'Wysunięta reduta cesarskich pikinierów i kuszników',
    danger: 3,
    ambience: 'war_camp',
    travelMinutes: 120
  },
  {
    id: 'oboz_jarnowian_przedni',
    chapter: 'chapter4a',
    name: 'Przedni obóz Jarnowian',
    subtitle: 'Reduta strzelców i finałowe starcie z Setnikiem Haukiem',
    danger: 4,
    ambience: 'war_camp',
    travelMinutes: 130
  },
  {
    id: 'wzgorze_wisielcow',
    chapter: 'chapter4a',
    name: 'Wzgórze Wisielców',
    subtitle: 'Ponure wzgórze przy głównym trakcie wojennym',
    danger: 4,
    ambience: 'creepy_forest',
    travelMinutes: 110
  },
  {
    id: 'jar_dezerterow',
    chapter: 'chapter4a',
    name: 'Jar Dezerterów',
    subtitle: 'Ukryty wąwóz ludzi, którzy opuścili obie armie',
    danger: 3,
    ambience: 'forest',
    travelMinutes: 125
  },
  {
    id: 'okopy_saperow',
    chapter: 'chapter4a',
    name: 'Okopy Saperów',
    subtitle: 'Zlecenie poboczne — linia okopów, zapas prochu i element setu Frontu',
    danger: 3,
    ambience: 'war_camp',
    travelMinutes: 95
  },
  {
    id: 'kurhan_chorazego',
    chapter: 'chapter4a',
    name: 'Kurhan Chorążego',
    subtitle: 'Zlecenie poboczne — mogiła pułkowa i Napierśnik Chorążego',
    danger: 4,
    ambience: 'creepy_forest',
    travelMinutes: 105
  },
  // Akt IVb — Stolica (10 lokacji kanonicznych + 2 poboczne mini-lokacje) + Akt IVc (Loch)
  {
    id: 'ulfgrod',
    chapter: 'chapter4b',
    name: 'Ulfgród',
    subtitle: 'Cesarska stolica — gospoda Hjalmara, archiwum i skrytka Smyka',
    danger: 1,
    ambience: 'town',
    travelMinutes: 45
  },
  {
    id: 'targ_pod_murem',
    chapter: 'chapter4b',
    name: 'Targ Pod Murem',
    subtitle: 'Kramy, przekupka i stolik szulerów',
    danger: 2,
    ambience: 'town',
    travelMinutes: 40
  },
  {
    id: 'zaulek_szklarzy',
    chapter: 'chapter4b',
    name: 'Zaułek Szklarzy',
    subtitle: 'Piece szklarskie i patrole węszycieli',
    danger: 2,
    ambience: 'town',
    travelMinutes: 45
  },
  {
    id: 'dom_ciszy',
    chapter: 'chapter4b',
    name: 'Dom Ciszy',
    subtitle: 'Klasztorny azyl Sióstr Ciszy',
    danger: 1,
    ambience: 'dawn',
    travelMinutes: 40
  },
  {
    id: 'port_rzeczny',
    chapter: 'chapter4b',
    name: 'Port rzeczny',
    subtitle: 'Nabrzeże, przemyt i łodzie ku morzu',
    danger: 3,
    ambience: 'town',
    travelMinutes: 55
  },
  {
    id: 'koszary',
    chapter: 'chapter4b',
    name: 'Koszary miejskie',
    subtitle: 'Garnizon straży i patrole Ulfgrodu',
    danger: 3,
    ambience: 'town',
    travelMinutes: 55
  },
  {
    id: 'cmentarz_zbiorowy',
    chapter: 'chapter4b',
    name: 'Cmentarz zbiorowy',
    subtitle: 'Bezimienne mogiły i grabarz ze stolicy',
    danger: 3,
    ambience: 'creepy_forest',
    travelMinutes: 60
  },
  {
    id: 'palac',
    chapter: 'chapter4b',
    name: 'Pałac cesarski',
    subtitle: 'Audiencja u Cesarza i zejście do Lochu pod Pałacem',
    danger: 4,
    ambience: 'dawn',
    travelMinutes: 60
  },
  {
    id: 'stare_wodociagi',
    chapter: 'chapter4b',
    name: 'Stare wodociągi',
    subtitle: 'Podziemne kanały pod Ulfgrodem',
    danger: 4,
    ambience: 'dungeon',
    travelMinutes: 70
  },
  {
    id: 'opuszczony_klasztor',
    chapter: 'chapter4b',
    name: 'Opuszczony klasztor',
    subtitle: 'Zrujnowane opactwo nad rzeką',
    danger: 4,
    ambience: 'creepy_forest',
    travelMinutes: 75
  },
  {
    id: 'piwnice_szklarzy',
    chapter: 'chapter4b',
    name: 'Piwnice Szklarzy',
    subtitle: 'Zlecenie poboczne — skład szkła i Rękawice Mistrza Szklarzy',
    danger: 3,
    ambience: 'dungeon',
    travelMinutes: 55
  },
  {
    id: 'komora_sluz',
    chapter: 'chapter4b',
    name: 'Komora Śluz',
    subtitle: 'Zlecenie poboczne — skarbiec w wodociągach i Płaszcz',
    danger: 4,
    ambience: 'dungeon',
    travelMinutes: 65
  },
  {
    id: 'loch_pod_palacem',
    chapter: 'chapter4c',
    name: 'Loch pod pałacem',
    subtitle: 'Akt IVc — Nieśpiący i rozstrzygnięcie losu cesarza',
    danger: 4,
    ambience: 'dungeon',
    travelMinutes: 30
  },
  // Akt V — Jarnowo (8 lokacji kanonicznych + 2 poboczne mini-lokacje)
  {
    id: 'przystan_jarnowo',
    chapter: 'chapter5',
    name: 'Przystań Jarnowo',
    subtitle: 'Główny port wyspiarzy, kapitanat, Brygida i tablica zleceń',
    danger: 1,
    ambience: 'sea_coast',
    travelMinutes: 50
  },
  {
    id: 'stocznia',
    chapter: 'chapter5',
    name: 'Stocznia',
    subtitle: 'Kadłuby okrętów i decyzja o arsenale prochu',
    danger: 2,
    ambience: 'sea_coast',
    travelMinutes: 55
  },
  {
    id: 'kuznie',
    chapter: 'chapter5',
    name: 'Kuźnie wyspiarzy',
    subtitle: 'Kuźnia Ragnara i decyzja o produkcji rusznic',
    danger: 2,
    ambience: 'town',
    travelMinutes: 60
  },
  {
    id: 'cmentarz_lodzi',
    chapter: 'chapter5',
    name: 'Cmentarz Łodzi',
    subtitle: 'Spalone kadłuby i szabrownicy wraków',
    danger: 3,
    ambience: 'sea_coast',
    travelMinutes: 75
  },
  {
    id: 'oboz_hetmana',
    chapter: 'chapter5',
    name: 'Obóz hetmana',
    subtitle: 'Kwatera Hetmana Skjeldomira',
    danger: 3,
    ambience: 'war_camp',
    travelMinutes: 80
  },
  {
    id: 'dom_czarnego_szkla',
    chapter: 'chapter5',
    name: 'Dom z Czarnego Szkła',
    subtitle: 'Monolity wyspy i Strażnik Czarnego Szkła',
    danger: 4,
    ambience: 'void_vortex',
    travelMinutes: 90
  },
  {
    id: 'wraki_floty',
    chapter: 'chapter5',
    name: 'Wraki floty',
    subtitle: 'Zniszczone okręty na skałach wybrzeża',
    danger: 4,
    ambience: 'sea_coast',
    travelMinutes: 95
  },
  {
    id: 'lysa_skala',
    chapter: 'chapter5',
    name: 'Łysa Skała',
    subtitle: 'Grań przed Bramą Wiru — wejście do Aktu VI (Finał)',
    danger: 4,
    ambience: 'void_vortex',
    travelMinutes: 100
  },
  {
    id: 'jaskinia_szypra',
    chapter: 'chapter5',
    name: 'Jaskinia Szypra',
    subtitle: 'Zlecenie poboczne — grota wraków i Buty Morskie z Jarnowa',
    danger: 3,
    ambience: 'dungeon',
    travelMinutes: 65
  },
  {
    id: 'rafy_wrakow',
    chapter: 'chapter5',
    name: 'Rafy Wraków',
    subtitle: 'Zlecenie poboczne — mielizna sług Wiru i Pas Kapitana Floty',
    danger: 4,
    ambience: 'sea_coast',
    travelMinutes: 75
  },
  // Akt VI — Wir na Łysej Skale (Finał kampanii)
  {
    id: 'wir_lysa_skala',
    chapter: 'chapter6',
    name: 'Wir na Łysej Skale',
    subtitle: 'Akt VI — Finał kampanii: Istota zza Gwiazd, Dług i Wola',
    danger: 5,
    ambience: 'void_vortex',
    travelMinutes: 0
  }
];

export function getOstrzeLocationMeta(locationId: string): OstrzeLocationMeta | undefined {
  return OSTRZE_LOCATIONS.find((loc) => loc.id === locationId);
}

/**
 * Returns true when the given scene/location ID belongs to Act IVb (Ulfgród),
 * where the `ulfgrod_patrol_alert` city-watch alert mechanic applies.
 */
export function isUlfgrodLocation(locationId: string | null | undefined): boolean {
  if (!locationId) return false;
  return getOstrzeLocationMeta(locationId)?.chapter === 'chapter4b';
}

/**
 * Computes effective travel duration in minutes, honoring the active phenomenon's
 * `world.travel` modifier (`slow` = +25%, `dangerous` = +15%, rounded to 5 minutes).
 */
export function getEffectiveTravelMinutes(
  baseMinutes: number,
  state: OstrzeGameState,
  data: OriginGameData
): number {
  if (baseMinutes <= 0) return 0;
  const phenId = state.world.activePhenomenon;
  if (!phenId) return baseMinutes;
  const phen = data.phenomena.find((p) => p.id === phenId);
  const travelEffect = phen?.world?.travel;
  if (travelEffect === 'slow') {
    return Math.max(5, Math.round((baseMinutes * 1.25) / 5) * 5);
  }
  if (travelEffect === 'dangerous') {
    return Math.max(5, Math.round((baseMinutes * 1.15) / 5) * 5);
  }
  return baseMinutes;
}

export function markOstrzeLocationVisited(state: OstrzeGameState, sceneId: string): void {
  if (!getOstrzeLocationMeta(sceneId)) return;
  if (!state.world.knownPlaces.includes(sceneId)) {
    state.world.knownPlaces.push(sceneId);
  }
}

export function getVisitedOstrzeLocations(state: OstrzeGameState): OstrzeLocationMeta[] {
  const known = new Set(state.world.knownPlaces);
  if (known.has('brzezina')) {
    known.add('brzezina_dziedziniec');
  }
  return OSTRZE_LOCATIONS.filter((loc) => known.has(loc.id));
}

function isSupportedTravelEvent(ev: OriginTravelEventDef, data: OriginGameData): boolean {
  if (ev.weight <= 0 || ev.endsTrip) return false;
  if (ev.kind !== 'encounter' && ev.kind !== 'attack' && ev.kind !== 'weather') return false;
  if (ev.kind === 'weather') return typeof ev.phenomenon === 'string';
  if (!Array.isArray(ev.scenes) || ev.scenes.length === 0) return false;
  for (const sc of ev.scenes) {
    if (sc.type === 'dialogue' && (!sc.dialogue || !data.prologueDialogues[sc.dialogue])) {
      return false;
    }
    if (sc.type === 'shop' && (!sc.shop || !data.shops.some((s) => s.id === sc.shop))) {
      return false;
    }
  }
  return true;
}

/**
 * Rolls a random travel encounter between two Ostrze locations using origin/data/travel.json
 * and origin/data/rules.json (`localEventChance`, repeat decay, night attack weight).
 */
export function rollOriginTravelEncounter(
  state: OstrzeGameState,
  data: OriginGameData,
  rng: SeededRng,
  fromId: string,
  toId: string
): OriginTravelEventDef | null {
  const dest = getOstrzeLocationMeta(toId);
  const travelRules = data.rules.travel ?? {
    localEventChance: 40,
    localDangerBonus: 20,
    repeat: { decay: 0.8, floorWalk: 15 },
    night: { periods: ['zmierzch', 'noc'], eventBonus: 20, attackWeight: 3 }
  };
  const passKey = [fromId, toId].sort().join('>');
  state.world.passes ??= {};
  const passes = state.world.passes[passKey] ?? 0;
  state.world.passes[passKey] = passes + 1;

  const baseChance =
    travelRules.localEventChance + ((dest?.danger ?? 1) >= 3 ? travelRules.localDangerBonus : 0);
  const decay = travelRules.repeat?.decay ?? 0.8;
  const floor = travelRules.repeat?.floorWalk ?? 15;
  const thinnedChance = Math.min(baseChance, Math.max(floor, Math.round(baseChance * decay ** passes)));

  const currentPeriod = timeOfDay(state.time.minutes, data.rules);
  const isDark = travelRules.night?.periods.includes(currentPeriod) ?? false;
  const activePhenomenon = state.world.activePhenomenon
    ? data.phenomena.find((p) => p.id === state.world.activePhenomenon)
    : undefined;
  const isDangerousWeather = activePhenomenon?.world?.travel === 'dangerous';
  const finalChance = Math.min(
    95,
    thinnedChance + (isDark ? (travelRules.night?.eventBonus ?? 0) : 0) + (isDangerousWeather ? 15 : 0)
  );

  if (rng.int(1, 100) > finalChance) {
    return null;
  }

  const seen = new Set(state.world.eventsSeen ?? []);
  const pool = data.travelEvents.filter((ev) => {
    if (!isSupportedTravelEvent(ev, data)) return false;
    if (ev.once && seen.has(ev.id)) return false;
    if (ev.if && !evaluateCondition(ev.if as ConditionSpec, state, data)) return false;
    return true;
  });

  if (pool.length === 0) return null;

  const attackMult =
    (isDark ? (travelRules.night?.attackWeight ?? 1) : 1) * (isDangerousWeather ? 1.5 : 1);
  const weighted = pool.map((ev) => ({
    ev,
    w: Math.max(1, Math.round(ev.weight * (ev.kind === 'attack' ? attackMult : 1)))
  }));
  const totalWeight = weighted.reduce((sum, item) => sum + item.w, 0);
  let roll = rng.int(1, Math.max(1, totalWeight));
  let picked = weighted[weighted.length - 1].ev;
  for (const item of weighted) {
    roll -= item.w;
    if (roll <= 0) {
      picked = item.ev;
      break;
    }
  }

  if (picked.once) {
    state.world.eventsSeen ??= [];
    if (!state.world.eventsSeen.includes(picked.id)) {
      state.world.eventsSeen.push(picked.id);
    }
  }

  return picked;
}

export interface TravelEncounterPreviewMeta {
  title: string;
  icon: string;
  kind: 'combat' | 'merchant' | 'event';
}

/**
 * Maps a rolled road travel event to a compact animated-map stop banner.
 */
export function describeTravelEncounterPreview(
  ev: OriginTravelEventDef
): TravelEncounterPreviewMeta {
  const idLower = ev.id.toLowerCase();
  if (ev.kind === 'attack') {
    if (idLower.includes('karawan') || idLower.includes('bandyc')) {
      return { title: 'Napad na karawanę na trakcie', icon: '⚔️', kind: 'combat' };
    }
    if (idLower.includes('zmij')) {
      return { title: 'Gniazdo żmij przy trakcie', icon: '🐍', kind: 'combat' };
    }
    if (idLower.includes('wilk') || idLower.includes('watah')) {
      return { title: 'Zasadzka watahy wilków', icon: '🐺', kind: 'combat' };
    }
    return { title: 'Zasadzka na trakcie', icon: '⚔️', kind: 'combat' };
  }
  if (
    idLower.includes('kupiec') ||
    idLower.includes('kram') ||
    ev.scenes?.some((s) => s.type === 'shop')
  ) {
    return { title: 'Wędrowny kupiec na trakcie', icon: '💰', kind: 'merchant' };
  }
  if (ev.kind === 'weather') {
    return { title: 'Nagła zmiana pogody', icon: '🌩️', kind: 'event' };
  }
  return { title: 'Spotkanie na trakcie', icon: '❗', kind: 'event' };
}
