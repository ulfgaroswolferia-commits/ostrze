import type { OriginGameData, OstrzeGameState } from './originTypes';
import { evaluateCondition } from '../rules/conditions';
import { getOstrzeLocationMeta } from '../rules/travel';

export type WorldMapRegionId = 'pogorze' | 'glusz' | 'gwiazdy' | 'front' | 'stolica' | 'jarnowo' | 'wir';

export type WorldMapNodeKind = 'hub' | 'village' | 'wilds' | 'ruins' | 'pass';

export interface WorldMapNode {
  id: string;
  region: WorldMapRegionId;
  x: number;
  y: number;
  icon: string;
  kind: WorldMapNodeKind;
}

export interface WorldMapRoad {
  region: WorldMapRegionId;
  from: string;
  to: string;
  dashed?: boolean;
}

export interface WorldMapRegionMeta {
  id: WorldMapRegionId;
  label: string;
  subtitle: string;
  riverPath: string;
  forestZones: Array<{ cx: number; cy: number; rx: number; ry: number }>;
  mountainPeaks: Array<{ x: number; y: number; scale?: number }>;
}

export const WORLD_MAP_REGIONS: Record<WorldMapRegionId, WorldMapRegionMeta> = {
  pogorze: {
    id: 'pogorze',
    label: '⛰️ Pogórze',
    subtitle: 'Prolog i Akt I — Brzezina, Strażnica Wilczy Bród i okoliczne rubieże',
    riverPath: 'M 40 250 C 145 235, 220 265, 315 225 C 395 190, 470 210, 565 160',
    forestZones: [
      { cx: 145, cy: 145, rx: 72, ry: 42 },
      { cx: 315, cy: 96, rx: 95, ry: 44 },
      { cx: 195, cy: 332, rx: 76, ry: 34 }
    ],
    mountainPeaks: [
      { x: 528, y: 112, scale: 1.1 },
      { x: 562, y: 128, scale: 1.3 },
      { x: 588, y: 245, scale: 1.15 },
      { x: 552, y: 274, scale: 0.95 },
      { x: 465, y: 82, scale: 0.9 }
    ]
  },
  glusz: {
    id: 'glusz',
    label: '🌲 Głusz',
    subtitle: 'Akt II — Osada Głuszec, Bór Kłusowników, Bagna Szarej Wody i sztolnie',
    riverPath: 'M 380 390 C 425 320, 465 265, 495 215 C 525 165, 565 135, 610 110',
    forestZones: [
      { cx: 175, cy: 118, rx: 92, ry: 48 },
      { cx: 125, cy: 275, rx: 72, ry: 42 },
      { cx: 488, cy: 268, rx: 88, ry: 46 }
    ],
    mountainPeaks: [
      { x: 345, y: 74, scale: 1.15 },
      { x: 445, y: 68, scale: 1.25 },
      { x: 520, y: 88, scale: 1.3 },
      { x: 572, y: 168, scale: 1.05 }
    ]
  },
  gwiazdy: {
    id: 'gwiazdy',
    label: '🔭 Gwiazdy',
    subtitle: 'Akt III — Obserwatorium na Szklanym Wzgórzu, Pole Szkła, Krater i Ruiny Stacji',
    riverPath: 'M 70 365 C 155 330, 235 280, 320 265 C 415 248, 505 290, 595 240',
    forestZones: [
      { cx: 145, cy: 135, rx: 74, ry: 40 },
      { cx: 435, cy: 318, rx: 86, ry: 42 }
    ],
    mountainPeaks: [
      { x: 225, y: 82, scale: 1.2 },
      { x: 325, y: 68, scale: 1.35 },
      { x: 465, y: 84, scale: 1.25 },
      { x: 556, y: 120, scale: 1.15 }
    ]
  },
  front: {
    id: 'front',
    label: '🔥 Front',
    subtitle: 'Akt IVa — Obóz na Wroniej Górze, Przeprawa przez Szarą, Skjeldowo i dwa obozy',
    riverPath: 'M 290 40 C 310 130, 275 215, 315 295 C 340 345, 355 375, 365 405',
    forestZones: [
      { cx: 130, cy: 130, rx: 75, ry: 42 },
      { cx: 510, cy: 315, rx: 82, ry: 40 }
    ],
    mountainPeaks: [
      { x: 115, y: 74, scale: 1.15 },
      { x: 185, y: 66, scale: 1.2 },
      { x: 525, y: 82, scale: 1.1 }
    ]
  },
  stolica: {
    id: 'stolica',
    label: '🏛️ Stolica',
    subtitle: 'Akt IVb+c — Ulfgród, dzielnice stolicy, Pałac cesarski i Loch pod pałacem',
    riverPath: 'M 40 335 C 165 310, 310 340, 445 300 C 525 278, 575 262, 620 250',
    forestZones: [
      { cx: 115, cy: 115, rx: 60, ry: 34 },
      { cx: 525, cy: 112, rx: 65, ry: 34 }
    ],
    mountainPeaks: [
      { x: 315, y: 62, scale: 1.3 },
      { x: 380, y: 74, scale: 1.1 }
    ]
  },
  jarnowo: {
    id: 'jarnowo',
    label: '⚓ Jarnowo',
    subtitle: 'Akt V — Przystań Jarnowo, Stocznia, Kuźnie wyspiarzy, Dom z Czarnego Szkła i Łysa Skała',
    riverPath: 'M 30 350 C 165 370, 325 385, 495 345 C 555 328, 595 295, 625 255',
    forestZones: [
      { cx: 185, cy: 130, rx: 72, ry: 36 },
      { cx: 435, cy: 270, rx: 64, ry: 34 }
    ],
    mountainPeaks: [
      { x: 485, y: 82, scale: 1.35 },
      { x: 552, y: 98, scale: 1.25 }
    ]
  },
  wir: {
    id: 'wir',
    label: '🌀 Wir',
    subtitle: 'Akt VI — Finał na Łysej Skale: Istota zza Gwiazd i ilustrowane Epilogi',
    riverPath: 'M 40 365 C 180 345, 340 370, 610 325',
    forestZones: [],
    mountainPeaks: [
      { x: 220, y: 112, scale: 1.3 },
      { x: 325, y: 86, scale: 1.5 },
      { x: 435, y: 112, scale: 1.3 }
    ]
  }
};

export const WORLD_MAP_NODES: readonly WorldMapNode[] = [
  // Pogórze (12 locations: 4 Prologue + 8 Act I)
  { id: 'brzezina_dziedziniec', region: 'pogorze', x: 82, y: 334, icon: '🏡', kind: 'village' },
  { id: 'trakt_zasadzka', region: 'pogorze', x: 162, y: 288, icon: '🌲', kind: 'wilds' },
  { id: 'uroczysko_noc', region: 'pogorze', x: 118, y: 214, icon: '🌙', kind: 'wilds' },
  { id: 'pobojowisko_swit', region: 'pogorze', x: 222, y: 244, icon: '⚔️', kind: 'ruins' },
  { id: 'wilczy_brod', region: 'pogorze', x: 318, y: 218, icon: '🏰', kind: 'hub' },
  { id: 'stary_mlyn', region: 'pogorze', x: 256, y: 162, icon: '⚙️', kind: 'village' },
  { id: 'wilczy_las', region: 'pogorze', x: 182, y: 124, icon: '🐺', kind: 'wilds' },
  { id: 'lesniczowka', region: 'pogorze', x: 312, y: 102, icon: '🪓', kind: 'village' },
  { id: 'wilcza_nora', region: 'pogorze', x: 416, y: 112, icon: '🦴', kind: 'wilds' },
  { id: 'ruiny_straznicy', region: 'pogorze', x: 438, y: 212, icon: '🏚️', kind: 'ruins' },
  { id: 'ostoja_zbojcow', region: 'pogorze', x: 472, y: 146, icon: '🪓', kind: 'wilds' },
  { id: 'twierdza_graniczna', region: 'pogorze', x: 528, y: 288, icon: '🏰', kind: 'ruins' },
  { id: 'trakt_kupiecki', region: 'pogorze', x: 392, y: 312, icon: '🛞', kind: 'wilds' },
  { id: 'kamienna_przelecz', region: 'pogorze', x: 548, y: 216, icon: '⛰️', kind: 'pass' },

  // Głusz (9 locations: Act II)
  { id: 'gluszec', region: 'glusz', x: 248, y: 214, icon: '🏘️', kind: 'hub' },
  { id: 'bor_klusownikow', region: 'glusz', x: 168, y: 122, icon: '🏹', kind: 'wilds' },
  { id: 'stary_trakt', region: 'glusz', x: 112, y: 268, icon: '🛞', kind: 'wilds' },
  { id: 'kapliczka_rozstaje', region: 'glusz', x: 246, y: 326, icon: '🕯️', kind: 'village' },
  { id: 'kamieniolom', region: 'glusz', x: 344, y: 118, icon: '⛏️', kind: 'ruins' },
  { id: 'stara_kopalnia', region: 'glusz', x: 486, y: 104, icon: '💎', kind: 'ruins' },
  { id: 'spalona_osada', region: 'glusz', x: 374, y: 318, icon: '🔥', kind: 'ruins' },
  { id: 'bagna_szarej_wody', region: 'glusz', x: 492, y: 268, icon: '🌿', kind: 'wilds' },
  { id: 'wzgorze_wartownicze', region: 'glusz', x: 558, y: 184, icon: '🚩', kind: 'pass' },

  // Gwiazdy (11 locations: 9 canonical Act III + 2 optional side-quest mini-locations)
  { id: 'obserwatorium', region: 'gwiazdy', x: 165, y: 210, icon: '🔭', kind: 'hub' },
  { id: 'pole_szkla', region: 'gwiazdy', x: 275, y: 145, icon: '✨', kind: 'wilds' },
  { id: 'krater_gwiazdy', region: 'gwiazdy', x: 395, y: 112, icon: '☄️', kind: 'ruins' },
  { id: 'menhiry', region: 'gwiazdy', x: 245, y: 295, icon: '🪨', kind: 'village' },
  { id: 'wrak_maszyny', region: 'gwiazdy', x: 365, y: 248, icon: '⚙️', kind: 'ruins' },
  { id: 'zapadlisko_ciszy', region: 'gwiazdy', x: 342, y: 348, icon: '🌫️', kind: 'wilds' },
  { id: 'ostatnia_strazica', region: 'gwiazdy', x: 122, y: 108, icon: '🏰', kind: 'village' },
  { id: 'rozbita_lodz', region: 'gwiazdy', x: 472, y: 204, icon: '🛸', kind: 'ruins' },
  { id: 'ruiny_stacji', region: 'gwiazdy', x: 558, y: 142, icon: '🏛️', kind: 'pass' },
  { id: 'szczelina_odlamkow', region: 'gwiazdy', x: 315, y: 202, icon: '💎', kind: 'wilds' },
  { id: 'krypta_astrolabium', region: 'gwiazdy', x: 148, y: 325, icon: '🧭', kind: 'ruins' },

  // Front (11 locations: 9 canonical Act IVa + 2 optional side-quest mini-locations)
  { id: 'oboz_wronia', region: 'front', x: 142, y: 214, icon: '🏕️', kind: 'hub' },
  { id: 'przeprawa_szarej', region: 'front', x: 298, y: 196, icon: '🌊', kind: 'wilds' },
  { id: 'pole_bitwy', region: 'front', x: 232, y: 118, icon: '⚔️', kind: 'ruins' },
  { id: 'spalona_wies', region: 'front', x: 215, y: 304, icon: '🏚️', kind: 'village' },
  { id: 'ruiny_fortu', region: 'front', x: 388, y: 108, icon: '🏰', kind: 'ruins' },
  { id: 'oboz_cesarski_przedni', region: 'front', x: 458, y: 274, icon: '🚩', kind: 'ruins' },
  { id: 'oboz_jarnowian_przedni', region: 'front', x: 548, y: 168, icon: '💥', kind: 'pass' },
  { id: 'wzgorze_wisielcow', region: 'front', x: 368, y: 332, icon: '🐦‍⬛', kind: 'wilds' },
  { id: 'jar_dezerterow', region: 'front', x: 118, y: 338, icon: '🌲', kind: 'village' },
  { id: 'okopy_saperow', region: 'front', x: 382, y: 212, icon: '💣', kind: 'wilds' },
  { id: 'kurhan_chorazego', region: 'front', x: 122, y: 114, icon: '🛡️', kind: 'ruins' },

  // Stolica + Loch (13 locations)
  { id: 'ulfgrod', region: 'stolica', x: 268, y: 214, icon: '🏛️', kind: 'hub' },
  { id: 'targ_pod_murem', region: 'stolica', x: 162, y: 236, icon: '🧺', kind: 'village' },
  { id: 'zaulek_szklarzy', region: 'stolica', x: 184, y: 142, icon: '🔮', kind: 'wilds' },
  { id: 'dom_ciszy', region: 'stolica', x: 378, y: 146, icon: '🕯️', kind: 'village' },
  { id: 'port_rzeczny', region: 'stolica', x: 232, y: 318, icon: '⚓', kind: 'wilds' },
  { id: 'koszary', region: 'stolica', x: 392, y: 248, icon: '🛡️', kind: 'ruins' },
  { id: 'cmentarz_zbiorowy', region: 'stolica', x: 102, y: 312, icon: '⚰️', kind: 'wilds' },
  { id: 'palac', region: 'stolica', x: 492, y: 158, icon: '👑', kind: 'pass' },
  { id: 'stare_wodociagi', region: 'stolica', x: 342, y: 316, icon: '💧', kind: 'ruins' },
  { id: 'opuszczony_klasztor', region: 'stolica', x: 512, y: 294, icon: '⛪', kind: 'ruins' },
  { id: 'piwnice_szklarzy', region: 'stolica', x: 112, y: 112, icon: '🧤', kind: 'ruins' },
  { id: 'komora_sluz', region: 'stolica', x: 422, y: 354, icon: '🌊', kind: 'ruins' },
  { id: 'loch_pod_palacem', region: 'stolica', x: 562, y: 128, icon: '⛓️', kind: 'pass' },

  // Jarnowo (10 locations: 8 canonical Act V + 2 optional side-quest mini-locations)
  { id: 'przystan_jarnowo', region: 'jarnowo', x: 168, y: 248, icon: '⚓', kind: 'hub' },
  { id: 'stocznia', region: 'jarnowo', x: 122, y: 158, icon: '⛵', kind: 'village' },
  { id: 'kuznie', region: 'jarnowo', x: 268, y: 162, icon: '⚒️', kind: 'village' },
  { id: 'cmentarz_lodzi', region: 'jarnowo', x: 252, y: 316, icon: '🪵', kind: 'wilds' },
  { id: 'oboz_hetmana', region: 'jarnowo', x: 372, y: 214, icon: '🚩', kind: 'village' },
  { id: 'dom_czarnego_szkla', region: 'jarnowo', x: 446, y: 132, icon: '🖤', kind: 'ruins' },
  { id: 'wraki_floty', region: 'jarnowo', x: 392, y: 322, icon: '🌊', kind: 'ruins' },
  { id: 'lysa_skala', region: 'jarnowo', x: 548, y: 156, icon: '🌀', kind: 'pass' },
  { id: 'jaskinia_szypra', region: 'jarnowo', x: 118, y: 332, icon: '🧭', kind: 'wilds' },
  { id: 'rafy_wrakow', region: 'jarnowo', x: 512, y: 288, icon: '🦪', kind: 'ruins' },

  // Wir (Akt VI — Finał)
  { id: 'wir_lysa_skala', region: 'wir', x: 325, y: 210, icon: '🌀', kind: 'pass' }
];

export const WORLD_MAP_ROADS: readonly WorldMapRoad[] = [
  // Pogórze
  { region: 'pogorze', from: 'brzezina_dziedziniec', to: 'trakt_zasadzka' },
  { region: 'pogorze', from: 'trakt_zasadzka', to: 'uroczysko_noc', dashed: true },
  { region: 'pogorze', from: 'trakt_zasadzka', to: 'pobojowisko_swit' },
  { region: 'pogorze', from: 'uroczysko_noc', to: 'pobojowisko_swit', dashed: true },
  { region: 'pogorze', from: 'pobojowisko_swit', to: 'wilczy_brod' },
  { region: 'pogorze', from: 'wilczy_brod', to: 'stary_mlyn' },
  { region: 'pogorze', from: 'stary_mlyn', to: 'wilczy_las' },
  { region: 'pogorze', from: 'wilczy_las', to: 'lesniczowka', dashed: true },
  { region: 'pogorze', from: 'wilczy_brod', to: 'lesniczowka' },
  { region: 'pogorze', from: 'lesniczowka', to: 'wilcza_nora', dashed: true },
  { region: 'pogorze', from: 'wilczy_brod', to: 'ruiny_straznicy' },
  { region: 'pogorze', from: 'wilczy_brod', to: 'trakt_kupiecki' },
  { region: 'pogorze', from: 'trakt_kupiecki', to: 'kamienna_przelecz' },
  { region: 'pogorze', from: 'ruiny_straznicy', to: 'kamienna_przelecz', dashed: true },
  { region: 'pogorze', from: 'wilczy_brod', to: 'ostoja_zbojcow', dashed: true },
  { region: 'pogorze', from: 'lesniczowka', to: 'ostoja_zbojcow', dashed: true },
  { region: 'pogorze', from: 'wilczy_brod', to: 'twierdza_graniczna', dashed: true },
  { region: 'pogorze', from: 'ostoja_zbojcow', to: 'twierdza_graniczna', dashed: true },

  // Głusz
  { region: 'glusz', from: 'gluszec', to: 'bor_klusownikow' },
  { region: 'glusz', from: 'gluszec', to: 'stary_trakt' },
  { region: 'glusz', from: 'gluszec', to: 'kapliczka_rozstaje' },
  { region: 'glusz', from: 'gluszec', to: 'kamieniolom' },
  { region: 'glusz', from: 'kamieniolom', to: 'stara_kopalnia', dashed: true },
  { region: 'glusz', from: 'kapliczka_rozstaje', to: 'spalona_osada' },
  { region: 'glusz', from: 'spalona_osada', to: 'bagna_szarej_wody', dashed: true },
  { region: 'glusz', from: 'gluszec', to: 'bagna_szarej_wody' },
  { region: 'glusz', from: 'bagna_szarej_wody', to: 'wzgorze_wartownicze' },
  { region: 'glusz', from: 'stara_kopalnia', to: 'wzgorze_wartownicze', dashed: true },

  // Gwiazdy
  { region: 'gwiazdy', from: 'obserwatorium', to: 'pole_szkla' },
  { region: 'gwiazdy', from: 'pole_szkla', to: 'krater_gwiazdy' },
  { region: 'gwiazdy', from: 'obserwatorium', to: 'menhiry' },
  { region: 'gwiazdy', from: 'menhiry', to: 'wrak_maszyny' },
  { region: 'gwiazdy', from: 'menhiry', to: 'zapadlisko_ciszy', dashed: true },
  { region: 'gwiazdy', from: 'obserwatorium', to: 'ostatnia_strazica' },
  { region: 'gwiazdy', from: 'wrak_maszyny', to: 'rozbita_lodz' },
  { region: 'gwiazdy', from: 'krater_gwiazdy', to: 'ruiny_stacji' },
  { region: 'gwiazdy', from: 'rozbita_lodz', to: 'ruiny_stacji', dashed: true },
  { region: 'gwiazdy', from: 'pole_szkla', to: 'szczelina_odlamkow', dashed: true },
  { region: 'gwiazdy', from: 'obserwatorium', to: 'krypta_astrolabium', dashed: true },

  // Front
  { region: 'front', from: 'oboz_wronia', to: 'przeprawa_szarej' },
  { region: 'front', from: 'oboz_wronia', to: 'pole_bitwy' },
  { region: 'front', from: 'oboz_wronia', to: 'spalona_wies' },
  { region: 'front', from: 'spalona_wies', to: 'jar_dezerterow', dashed: true },
  { region: 'front', from: 'przeprawa_szarej', to: 'ruiny_fortu' },
  { region: 'front', from: 'przeprawa_szarej', to: 'oboz_cesarski_przedni' },
  { region: 'front', from: 'ruiny_fortu', to: 'oboz_jarnowian_przedni' },
  { region: 'front', from: 'oboz_cesarski_przedni', to: 'oboz_jarnowian_przedni', dashed: true },
  { region: 'front', from: 'spalona_wies', to: 'wzgorze_wisielcow' },
  { region: 'front', from: 'przeprawa_szarej', to: 'okopy_saperow', dashed: true },
  { region: 'front', from: 'oboz_wronia', to: 'kurhan_chorazego', dashed: true },

  // Stolica + Loch
  { region: 'stolica', from: 'ulfgrod', to: 'targ_pod_murem' },
  { region: 'stolica', from: 'ulfgrod', to: 'zaulek_szklarzy' },
  { region: 'stolica', from: 'ulfgrod', to: 'dom_ciszy' },
  { region: 'stolica', from: 'ulfgrod', to: 'port_rzeczny' },
  { region: 'stolica', from: 'ulfgrod', to: 'koszary' },
  { region: 'stolica', from: 'targ_pod_murem', to: 'cmentarz_zbiorowy', dashed: true },
  { region: 'stolica', from: 'dom_ciszy', to: 'palac' },
  { region: 'stolica', from: 'koszary', to: 'palac', dashed: true },
  { region: 'stolica', from: 'port_rzeczny', to: 'stare_wodociagi' },
  { region: 'stolica', from: 'stare_wodociagi', to: 'opuszczony_klasztor', dashed: true },
  { region: 'stolica', from: 'zaulek_szklarzy', to: 'piwnice_szklarzy', dashed: true },
  { region: 'stolica', from: 'stare_wodociagi', to: 'komora_sluz', dashed: true },
  { region: 'stolica', from: 'palac', to: 'loch_pod_palacem', dashed: true },

  // Jarnowo
  { region: 'jarnowo', from: 'przystan_jarnowo', to: 'stocznia' },
  { region: 'jarnowo', from: 'przystan_jarnowo', to: 'kuznie' },
  { region: 'jarnowo', from: 'przystan_jarnowo', to: 'cmentarz_lodzi' },
  { region: 'jarnowo', from: 'kuznie', to: 'oboz_hetmana' },
  { region: 'jarnowo', from: 'oboz_hetmana', to: 'dom_czarnego_szkla' },
  { region: 'jarnowo', from: 'cmentarz_lodzi', to: 'wraki_floty' },
  { region: 'jarnowo', from: 'dom_czarnego_szkla', to: 'lysa_skala' },
  { region: 'jarnowo', from: 'oboz_hetmana', to: 'lysa_skala', dashed: true },
  { region: 'jarnowo', from: 'przystan_jarnowo', to: 'jaskinia_szypra', dashed: true },
  { region: 'jarnowo', from: 'wraki_floty', to: 'rafy_wrakow', dashed: true }
];

export function resolveExpeditionNodeId(destId: string): string {
  if (destId === 'expedition:wilcza_nora') return 'wilcza_nora';
  if (destId === 'expedition:eskorta_ostromira') return 'kamienna_przelecz';
  if (destId === 'expedition:finish_ch1') return 'kamienna_przelecz';
  if (destId === 'brzezina') return 'brzezina_dziedziniec';
  return destId;
}

export const WORLD_MAP_REGION_IDS: readonly WorldMapRegionId[] = Object.keys(
  WORLD_MAP_REGIONS
) as WorldMapRegionId[];

const CHAPTER_DEFAULT_REGION: Record<string, WorldMapRegionId> = {
  prologue: 'pogorze',
  chapter1: 'pogorze',
  chapter2: 'glusz',
  chapter3: 'gwiazdy',
  chapter4a: 'front',
  chapter4b: 'stolica',
  chapter4c: 'stolica',
  chapter5: 'jarnowo',
  chapter6: 'wir'
};

export function getRegionForLocation(locationId: string | null | undefined): WorldMapRegionId {
  if (!locationId) return WORLD_MAP_REGION_IDS[0];
  const resolved = resolveExpeditionNodeId(locationId);
  const node = WORLD_MAP_NODES.find((n) => n.id === resolved);
  if (node) return node.region;
  const meta = getOstrzeLocationMeta(resolved);
  return (meta?.chapter ? CHAPTER_DEFAULT_REGION[meta.chapter] : undefined) ?? WORLD_MAP_REGION_IDS[0];
}

const QUEST_HINT_KEYWORDS: ReadonlyArray<{ nodeId: string; keywords: string[] }> = [
  { nodeId: 'wilcza_nora', keywords: ['wilcza_nora', 'wilcz', 'nora'] },
  { nodeId: 'stary_mlyn', keywords: ['stary_mlyn', 'młyn', 'mlyn', 'ostap'] },
  { nodeId: 'wilczy_las', keywords: ['wilczy_las', 'las rubieży', 'gajowy'] },
  { nodeId: 'trakt_kupiecki', keywords: ['trakt_kupiecki', 'kupiec'] },
  { nodeId: 'lesniczowka', keywords: ['lesniczowka', 'leśnicz'] },
  { nodeId: 'ruiny_straznicy', keywords: ['ruiny_straznicy', 'ruiny'] },
  { nodeId: 'kamienna_przelecz', keywords: ['kamienna_przelecz', 'przełęcz', 'ostromir'] },
  { nodeId: 'wilczy_brod', keywords: ['wilczy_brod', 'wilczy bród', 'komendant', 'wszebor', 'wrzosek'] },
  { nodeId: 'bor_klusownikow', keywords: ['bor_klusownikow', 'kłusown', 'stach'] },
  { nodeId: 'stary_trakt', keywords: ['stary_trakt', 'karawan', 'sieciech'] },
  { nodeId: 'kapliczka_rozstaje', keywords: ['kapliczka', 'halin', 'pustelnik'] },
  { nodeId: 'kamieniolom', keywords: ['kamieniolom', 'kamieniołom', 'sztolni'] },
  { nodeId: 'bagna_szarej_wody', keywords: ['bagna', 'topiel', 'utopiec', 'szarej wody'] },
  { nodeId: 'wzgorze_wartownicze', keywords: ['wzgorze_wartownicze', 'wzgórze', 'obław'] },
  { nodeId: 'spalona_osada', keywords: ['spalona_osada', 'spalon', 'zgliszcz'] },
  { nodeId: 'stara_kopalnia', keywords: ['stara_kopalnia', 'kopalni', 'gwiezdn'] },
  { nodeId: 'gluszec', keywords: ['gluszec', 'głuszec', 'sołtys', 'bogdan', 'kogut'] },
  { nodeId: 'obserwatorium', keywords: ['obserwatorium', 'hieronim', 'brygid'] },
  { nodeId: 'szczelina_odlamkow', keywords: ['szczelina_odlamkow', 'szczelin', 'odłamk'] },
  { nodeId: 'krypta_astrolabium', keywords: ['krypta_astrolabium', 'astrolabium', 'krypt'] },
  { nodeId: 'ruiny_stacji', keywords: ['ruiny_stacji', 'pełnomocnik', 'stacj'] },
  { nodeId: 'oboz_wronia', keywords: ['oboz_wronia', 'wroni', 'dobromi'] },
  { nodeId: 'okopy_saperow', keywords: ['okopy_saperow', 'okop', 'saper'] },
  { nodeId: 'kurhan_chorazego', keywords: ['kurhan_chorazego', 'chorąż', 'kurhan'] },
  { nodeId: 'oboz_jarnowian_przedni', keywords: ['oboz_jarnowian', 'hauk', 'setnik'] },
  { nodeId: 'ulfgrod', keywords: ['ulfgrod', 'ulfgród', 'hjalmar', 'smyk'] },
  { nodeId: 'piwnice_szklarzy', keywords: ['piwnice_szklarzy', 'piwnic'] },
  { nodeId: 'komora_sluz', keywords: ['komora_sluz', 'śluz', 'sluz'] },
  { nodeId: 'palac', keywords: ['palac', 'pałac', 'cesarz'] },
  { nodeId: 'przystan_jarnowo', keywords: ['jarnowo', 'przystan', 'hetman'] },
  { nodeId: 'jaskinia_szypra', keywords: ['jaskinia_szypra', 'szypra'] },
  { nodeId: 'rafy_wrakow', keywords: ['rafy_wrakow', 'rafy'] },
  { nodeId: 'lysa_skala', keywords: ['lysa_skala', 'łysa skała', 'wir'] }
];

/**
 * Maps active quests to world-map node IDs so pins with active objectives display `❗`.
 */
export function getActiveQuestPins(
  state: OstrzeGameState,
  data: OriginGameData
): Map<string, string[]> {
  const map = new Map<string, string[]>();
  const addPin = (nodeId: string, questTitle: string): void => {
    const existing = map.get(nodeId) ?? [];
    if (!existing.includes(questTitle)) {
      existing.push(questTitle);
      map.set(nodeId, existing);
    }
  };

  for (const [questId, status] of Object.entries(state.quests)) {
    if (status !== 'active') continue;
    const def = data.quests.find((q) => q.id === questId);
    const title = def?.name ?? questId;
    const activeObjectives = (def?.objectives ?? []).filter(
      (o) => !o.done || !evaluateCondition(o.done, state, data)
    );
    const objectivesToInspect =
      activeObjectives.length > 0 ? activeObjectives : (def?.objectives ?? []);
    const haystack = [
      questId,
      def?.name ?? '',
      def?.description ?? '',
      def?.location ?? '',
      ...objectivesToInspect.map((o) => `${o.at ?? ''} ${o.text}`)
    ]
      .join(' ')
      .toLowerCase();

    let pinnedFromObjective = false;
    for (const obj of objectivesToInspect) {
      if (obj.at) {
        const baseAt = obj.at.split('.')[0];
        const resolved = resolveExpeditionNodeId(baseAt);
        if (WORLD_MAP_NODES.some((n) => n.id === resolved)) {
          addPin(resolved, title);
          pinnedFromObjective = true;
        }
      }
    }

    if (!pinnedFromObjective && def?.location) {
      const baseLoc = def.location.split('.')[0];
      const resolved = resolveExpeditionNodeId(baseLoc);
      if (WORLD_MAP_NODES.some((n) => n.id === resolved)) {
        addPin(resolved, title);
      }
    }

    if (!pinnedFromObjective) {
      for (const rule of QUEST_HINT_KEYWORDS) {
        if (rule.keywords.some((kw) => haystack.includes(kw))) {
          addPin(rule.nodeId, title);
        }
      }
    }
  }

  return map;
}
