import attributesJson from '../../../origin/data/attributes.json';
import classesJson from '../../../origin/data/classes.json';
import skillsJson from '../../../origin/data/skills.json';
import perksJson from '../../../origin/data/perks.json';
import effectsJson from '../../../origin/data/effects.json';
import phenomenaJson from '../../../origin/data/phenomena.json';
import itemsJson from '../../../origin/data/items.json';
import enemiesJson from '../../../origin/data/enemies.json';
import questsJson from '../../../origin/data/quests.json';
import shopsJson from '../../../origin/data/shops.json';
import storyJson from '../../../origin/data/story.json';
import travelJson from '../../../origin/data/travel.json';
import rulesJson from '../../../origin/data/rules.json';

import dlgKurier from '../../../origin/data/dialogues/kurier.json';
import dlgDelegacja from '../../../origin/data/dialogues/delegacja.json';
import dlgKwatermistrz from '../../../origin/data/dialogues/kwatermistrz.json';
import dlgTowarzysze from '../../../origin/data/dialogues/towarzysze.json';
import dlgOgnisko from '../../../origin/data/dialogues/ognisko.json';
import dlgIstota from '../../../origin/data/dialogues/istota.json';
import dlgPobojowisko from '../../../origin/data/dialogues/pobojowisko.json';
import dlgRozdroze from '../../../origin/data/dialogues/rozdroze.json';

import dlgKomendant from '../../../origin/data/dialogues/komendant.json';
import dlgKomendantNamysl from '../../../origin/data/dialogues/komendant_namysl.json';
import dlgKomendantRaport from '../../../origin/data/dialogues/komendant_raport.json';
import dlgKomendantOdburk from '../../../origin/data/dialogues/komendant_odburk.json';
import dlgKomendantPo from '../../../origin/data/dialogues/komendant_po.json';
import dlgWrzosek from '../../../origin/data/dialogues/wrzosek.json';
import dlgSzkarad from '../../../origin/data/dialogues/szkarad.json';
import dlgOstromir from '../../../origin/data/dialogues/ostromir.json';
import dlgOstromirBrama from '../../../origin/data/dialogues/ostromir_brama.json';
import dlgOstromirPowrot from '../../../origin/data/dialogues/ostromir_powrot.json';
import dlgOstromirPozegnanie from '../../../origin/data/dialogues/ostromir_pozegnanie.json';
import dlgOstromirTrakt from '../../../origin/data/dialogues/ostromir_trakt.json';
import dlgKowal from '../../../origin/data/dialogues/kowal.json';
import dlgUlepszeniaZbych from '../../../origin/data/dialogues/ulepszenia_zbych.json';
import dlgUlepszeniaSzkarad from '../../../origin/data/dialogues/ulepszenia_szkarad.json';
import dlgZonaBorka from '../../../origin/data/dialogues/zona_borka.json';
import dlgCorka from '../../../origin/data/dialogues/corka.json';
import dlgOstap from '../../../origin/data/dialogues/ostap.json';
import dlgLesniczy from '../../../origin/data/dialogues/lesniczy.json';
import dlgZwiadowcy from '../../../origin/data/dialogues/zwiadowcy.json';
import dlgPoZwiadowcach from '../../../origin/data/dialogues/po_zwiadowcach.json';
import dlgBorekRuiny from '../../../origin/data/dialogues/borek_ruiny.json';
import dlgGlodnyWedrowiec from '../../../origin/data/dialogues/glodny_wedrowiec.json';
import dlgZnalZwlokiKupca from '../../../origin/data/dialogues/znal_zwloki_kupca.json';
import dlgZnalPorzuconyWozek from '../../../origin/data/dialogues/znal_porzucony_wozek.json';
import dlgZnalKapliczkaOfiary from '../../../origin/data/dialogues/znal_kapliczka_ofiary.json';
import dlgMoralGlodnaWdowa from '../../../origin/data/dialogues/moral_glodna_wdowa.json';
import dlgKontrolaDroga from '../../../origin/data/dialogues/kontrola_droga.json';
import dlgProsbaPaczkaDlaMlynarki from '../../../origin/data/dialogues/prosba_paczka_dla_mlynarki.json';
import dlgProsbaListOdGonca from '../../../origin/data/dialogues/prosba_list_od_gonca.json';
import dlgZnalRozbityOboz from '../../../origin/data/dialogues/znal_rozbity_oboz.json';
import dlgZnalMartwyZolnierz from '../../../origin/data/dialogues/znal_martwy_zolnierz.json';
import dlgZnalZagubionaSkrzynia from '../../../origin/data/dialogues/znal_zagubiona_skrzynia.json';
import dlgMoralDezerterNaDrodze from '../../../origin/data/dialogues/moral_dezerter_na_drodze.json';
import dlgProsbaOstatniListZolnierza from '../../../origin/data/dialogues/prosba_ostatni_list_zolnierza.json';
import dlgProsbaKobialkaDlaZielarki from '../../../origin/data/dialogues/prosba_kobialka_dla_zielarki.json';
import dlgZnalSzklanyZagon from '../../../origin/data/dialogues/znal_szklany_zagon.json';
import dlgZnalSzkieletZwiadowcy from '../../../origin/data/dialogues/znal_szkielet_zwiadowcy.json';
import dlgZnalMetalowySzkielet from '../../../origin/data/dialogues/znal_metalowy_szkielet.json';
import dlgMoralSzeptZeSzkla from '../../../origin/data/dialogues/moral_szept_ze_szkla.json';
import dlgProsbaNotatnikUcznia from '../../../origin/data/dialogues/prosba_notatnik_ucznia.json';
import dlgProsbaOdlamkiDlaZbieracza from '../../../origin/data/dialogues/prosba_odlamki_dla_zbieracza.json';
import dlgZnalPoleglyGoniec from '../../../origin/data/dialogues/znal_polegly_goniec.json';
import dlgZnalWozekZaopatrzenia from '../../../origin/data/dialogues/znal_wozek_zaopatrzenia.json';
import dlgZnalOporzadzenieRusznikarza from '../../../origin/data/dialogues/znal_oporzadzenie_rusznikarza.json';
import dlgMoralJeniecPodStraza from '../../../origin/data/dialogues/moral_jeniec_pod_straza.json';
import dlgProsbaSiodloDlaZwiadowcow from '../../../origin/data/dialogues/prosba_siodlo_dla_zwiadowcow.json';
import dlgProsbaSwieceNaKapliczke from '../../../origin/data/dialogues/prosba_swiece_na_kapliczke.json';
import dlgProsbaZwojDlaPustelnika from '../../../origin/data/dialogues/prosba_zwoj_dla_pustelnika.json';
import dlgProsbaButyDlaWartownika from '../../../origin/data/dialogues/prosba_buty_dla_wartownika.json';
import dlgProsbaChlebDlaGrabarza from '../../../origin/data/dialogues/prosba_chleb_dla_grabarza.json';
import dlgProsbaGwozdzieDlaStoczni from '../../../origin/data/dialogues/prosba_gwozdzie_dla_stoczni.json';
import dlgDostawaPaczkaDlaMlynarki from '../../../origin/data/dialogues/dostawa_paczka_dla_mlynarki.json';
import dlgDostawaListOdGonca from '../../../origin/data/dialogues/dostawa_list_od_gonca.json';
import dlgDostawaOstatniListZolnierza from '../../../origin/data/dialogues/dostawa_ostatni_list_zolnierza.json';
import dlgDostawaKobialkaDlaZielarki from '../../../origin/data/dialogues/dostawa_kobialka_dla_zielarki.json';
import dlgDostawaSiodloDlaZwiadowcow from '../../../origin/data/dialogues/dostawa_siodlo_dla_zwiadowcow.json';
import dlgDostawaSwieceNaKapliczke from '../../../origin/data/dialogues/dostawa_swiece_na_kapliczke.json';
import dlgEchoIstoty from '../../../origin/data/dialogues/echo_istoty.json';

import { CHAPTER1_SATELLITE_DIALOGUES } from './chapter1SatellitesData';
import {
  PROLOGUE_COMPANION_DIALOGUES,
  PROLOGUE_COMPANION_ITEMS
} from './prologueCompanionsData';
import {
  ROAD_ENCOUNTER_DIALOGUES,
  ROAD_ENCOUNTER_TRAVEL_EVENTS
} from './roadEncounters';
import { RELIKTY_ITEMS } from './secretCachesAndRelics';
import { CHAPTER_SET_AND_TROPHY_ITEMS } from './chapterSetItems';
import type {
  AttributeDef,
  ClassDef,
  DialogueFileDef,
  EffectDef,
  EnemyDef,
  ItemDef,
  OriginGameData,
  OriginTravelEventDef,
  PerkDef,
  PhenomenonDef,
  QuestDef,
  RulesDef,
  ShopDef,
  SkillDef,
  StoryDataDef
} from './originTypes';

/**
 * Direct adapter over origin/data/*.json.
 * Keeps all source narrative, rules, items, and Prologue + Chapter 1 dialogues in one place
 * without duplicating JSON content.
 */
const travelScenes: Record<string, { id: string; title?: string; text?: string; type?: string }> = {};
for (const ev of (travelJson as { events?: Array<{ scenes?: Array<{ id: string; title?: string; text?: string; type?: string }> }> }).events ?? []) {
  for (const sc of ev.scenes ?? []) {
    if (sc && typeof sc.id === 'string') {
      travelScenes[sc.id] = sc;
    }
  }
}

const CRAFTING_AND_FORGE_ITEMS: ItemDef[] = [
  {
    id: 'zlom_stalowy',
    name: 'Złom stalowy',
    type: 'material',
    weight: 0.4,
    value: 6,
    description:
      'Odzyskane z rozłożonego oręża sztabki i okucia. Podstawa hartowania broni i pancerzy w Kuźni oraz przy Ognisku.'
  },
  {
    id: 'rdzen_szklany',
    name: 'Rdzeń szklany',
    type: 'material',
    weight: 0.3,
    value: 75,
    description:
      'Krystaliczny rdzeń z ruin Szklanego Wzgórza (Akt III). Rzadki katalizator do runicznego przekucia +3 w Kuźni.'
  },
  {
    id: 'stal_cesarska',
    name: 'Sztaba stali cesarskiej',
    type: 'material',
    weight: 0.8,
    value: 85,
    description:
      'Wielokrotnie skuwana stal z cesarskich kuźni frontowych i Ulfgrodu (Akt IV). Materiał do runicznego przekucia +3.'
  },
  {
    id: 'odlamek_czarnego_szkla',
    name: 'Odłamek Czarnego Szkła',
    type: 'material',
    weight: 0.3,
    value: 95,
    description:
      'Ciemny okruch z Domu z Czarnego Szkła na Jarnowie (Akt V). Najczystszy składnik do runicznego przekucia +3 przed Wirem.'
  }
];

const CRAFTING_AND_ECONOMY_PERKS: PerkDef[] = [
  {
    id: 'kowal_polowy',
    name: 'Kowal Polowy',
    description:
      'Znasz się na stali: usługi w Kuźni są o 25% tańsze, a polowe hartowanie +1 przy Ognisku wymaga wyłącznie złomu stalowego.',
    requires: { attributes: { krzepa: 6 } },
    modifiers: { armor: 1 }
  },
  {
    id: 'alchemik_pogorza',
    name: 'Alchemik Pogórza',
    description:
      'Zioła z Pogórza nie mają przed tobą tajemnic: 35% szansy na podwójną porcję (×2) podczas warzenia mikstur w Obozie oraz +10 do Medycyny.',
    requires: { skills: { medycyna: 30 } },
    modifiers: { medycyna: 10 }
  },
  {
    id: 'lowca_trofeow',
    name: 'Łowca Trofeów',
    description:
      'Wiesz, jak skórować i sprzedawać zdobycz: +15% wyższa cena sprzedaży trofeów u kupców oraz +1 dodatkowy Złom stalowy przy rozkładaniu sprzętu w Kuźni.',
    requires: { attributes: { bystrosc: 6 } },
    modifiers: { handel: 10 }
  },
  {
    id: 'mistrz_rynsztunku',
    name: 'Mistrz Rynsztunku',
    description:
      'Potrafisz wycisnąć maksimum ze zgranego ekwipunku: dowolny aktywny bonus zestawu (2/3 lub 3/3) daje dodatkowo +1 Pancerz i +6 maks. HP.',
    requires: { level: 3 },
    modifiers: { carry: 8 }
  }
];

const SPEAR_PARITY_DAMAGE: Readonly<Record<string, [number, number]>> = {
  para_wloczni: [4, 7],
  para_wloczni_u1: [4, 7],
  para_wloczni_u2: [4, 7],
  para_wloczni_lowieckich: [5, 9],
  para_wloczni_lowieckich_u1: [5, 9],
  para_wloczni_lowieckich_u2: [5, 9],
  para_wloczni_strazniczych: [6, 11],
  para_wloczni_strazniczych_u1: [6, 11],
  para_wloczni_strazniczych_u2: [6, 11],
  para_wloczni_kutych: [8, 14],
  para_wloczni_kutych_u1: [8, 14],
  para_wloczni_kutych_u2: [8, 14],
  para_gwiazd_surowa: [8, 12],
  para_gwiazd_bogdana: [9, 14]
};

const ACT3_TO_ACT6_ENEMIES: EnemyDef[] = [
  // Akt II — Boss kopalni (dedykowany wpis zamiast niepokonanego upiora z prologu)
  {
    id: 'zmora_kopalni',
    name: 'Zmora z Kopalni',
    hp: 52,
    ap: 7,
    defense: 18,
    armor: 3,
    initiative: 12,
    xp: 140,
    attacks: [
      {
        name: 'Szpon z mroku kopalni',
        apCost: 4,
        hit: 74,
        damage: [8, 14],
        damageType: 'magia',
        effects: [
          { id: 'krwawienie', chance: 25 },
          { id: 'strach', chance: 25 }
        ]
      }
    ],
    damageTaken: { sieczne: 0.55, klute: 0.55, obuchowe: 0.85, ogien: 2.0, gwiezdne: 1.5 },
    loot: [{ chance: 100, giveMoney: 35 }]
  },
  // Akt III — Gwiazdy
  {
    id: 'straz_szklanna',
    name: 'Strażnik szklany',
    hp: 38,
    ap: 7,
    defense: 22,
    armor: 4,
    initiative: 12,
    xp: 80,
    attacks: [
      {
        name: 'Cięcie szklanym ostrzem',
        apCost: 4,
        hit: 72,
        damage: [9, 14],
        damageType: 'sieczne',
        effects: [{ id: 'ogluszenie', chance: 20 }]
      }
    ],
    damageTaken: { obuchowe: 1.2, sieczne: 0.85, gwiezdne: 1.2 }
  },
  {
    id: 'kustosz_kabli',
    name: 'Kustosz Kabli',
    hp: 42,
    ap: 7,
    defense: 18,
    armor: 5,
    initiative: 10,
    xp: 85,
    attacks: [
      {
        name: 'Bicz miedziany',
        apCost: 4,
        hit: 70,
        damage: [10, 15],
        damageType: 'obuchowe',
        effects: [
          { id: 'ogluszenie', chance: 25 },
          { id: 'podpalenie', chance: 20 }
        ]
      }
    ],
    damageTaken: { gwiezdne: 1.25, ogien: 1.2, klute: 0.85 }
  },
  {
    id: 'szeptacz',
    name: 'Szeptacz',
    hp: 34,
    ap: 7,
    defense: 26,
    armor: 2,
    initiative: 15,
    xp: 80,
    attacks: [
      {
        name: 'Sztych z ciszy',
        apCost: 4,
        hit: 74,
        damage: [8, 13],
        damageType: 'klute',
        effects: [
          { id: 'strach', chance: 35 },
          { id: 'rozkojarzenie', chance: 25 }
        ]
      }
    ],
    damageTaken: { gwiezdne: 1.3, klute: 0.85 }
  },
  {
    id: 'straznik_progu',
    name: 'Strażnik Progu',
    hp: 40,
    ap: 7,
    defense: 20,
    armor: 5,
    initiative: 11,
    xp: 85,
    attacks: [{ name: 'Halabarda Progu', apCost: 4, hit: 72, damage: [10, 16], damageType: 'sieczne' }],
    damageTaken: { obuchowe: 1.15, sieczne: 0.85 }
  },
  {
    id: 'pelnomocnik',
    name: 'Pełnomocnik Rdzenia',
    hp: 96,
    ap: 8,
    defense: 22,
    armor: 4,
    initiative: 13,
    xp: 220,
    attacks: [
      {
        name: 'Promień Rdzenia',
        apCost: 4,
        hit: 76,
        damage: [13, 19],
        damageType: 'gwiezdne',
        effects: [
          { id: 'spowolnienie', chance: 40 },
          { id: 'krwawienie', chance: 30 }
        ]
      }
    ],
    damageTaken: { gwiezdne: 1.35, obuchowe: 1.15, sieczne: 0.9 }
  },
  // Akt IVa — Front nad Szarą
  {
    id: 'cesarski_pikinier',
    name: 'Cesarski pikinier',
    hp: 46,
    ap: 7,
    defense: 22,
    armor: 5,
    initiative: 12,
    xp: 90,
    attacks: [{ name: 'Pchnięcie piką', apCost: 4, hit: 74, damage: [11, 16], damageType: 'klute' }],
    damageTaken: { obuchowe: 1.15, klute: 0.85 }
  },
  {
    id: 'jarnowski_strzelec',
    name: 'Jarnowski strzelec',
    hp: 42,
    ap: 7,
    defense: 24,
    armor: 3,
    initiative: 14,
    xp: 85,
    attacks: [{ name: 'Strzał z kuszy / łuku', apCost: 4, hit: 76, damage: [10, 16], damageType: 'klute' }],
    damageTaken: { sieczne: 1.1 }
  },
  {
    id: 'jarnowski_kowal',
    name: 'Jarnowski kowal',
    hp: 50,
    ap: 7,
    defense: 18,
    armor: 6,
    initiative: 10,
    xp: 95,
    attacks: [
      {
        name: 'Młot kuźniczy',
        apCost: 4,
        hit: 72,
        damage: [12, 18],
        damageType: 'obuchowe',
        effects: [{ id: 'zamroczenie', chance: 15 }]
      }
    ],
    damageTaken: { klute: 1.15, obuchowe: 0.85 }
  },
  {
    id: 'setnik_hauk',
    name: 'Setnik Hauk',
    hp: 105,
    ap: 8,
    defense: 17,
    armor: 5,
    initiative: 11,
    xp: 260,
    attacks: [
      {
        name: 'Cięcie halabardą',
        apCost: 4,
        hit: 75,
        damage: [11, 16],
        damageType: 'sieczne',
        effects: [{ id: 'krwawienie', chance: 25 }]
      }
    ],
    damageTaken: { obuchowe: 1.15, sieczne: 0.9 },
    loot: [{ chance: 100, giveMoney: 45 }]
  },
  {
    id: 'szabrownik_wrakow',
    name: 'Szabrownik',
    hp: 46,
    ap: 7,
    defense: 22,
    armor: 4,
    initiative: 13,
    xp: 90,
    attacks: [{ name: 'Cios hakiem', apCost: 4, hit: 73, damage: [10, 16], damageType: 'sieczne' }],
    damageTaken: { sieczne: 1.05 }
  },
  // Akt IVbc — Stolica Ulfgród & Loch
  {
    id: 'cesarski_weszyciel',
    name: 'Cesarski węszyciel',
    hp: 46,
    ap: 7,
    defense: 28,
    armor: 4,
    initiative: 16,
    xp: 95,
    attacks: [
      {
        name: 'Sztylet z ukrycia',
        apCost: 4,
        hit: 76,
        damage: [11, 17],
        damageType: 'klute',
        effects: [{ id: 'trucizna', chance: 25 }]
      }
    ],
    damageTaken: { sieczne: 1.1 }
  },
  {
    id: 'rzezimieszek_z_portu',
    name: 'Rzezimieszek z portu',
    hp: 42,
    ap: 7,
    defense: 24,
    armor: 3,
    initiative: 14,
    xp: 85,
    attacks: [{ name: 'Kordelas portowy', apCost: 4, hit: 74, damage: [10, 16], damageType: 'sieczne' }]
  },
  {
    id: 'upior_schodow',
    name: 'Upiór schodów',
    hp: 50,
    ap: 7,
    defense: 24,
    armor: 4,
    initiative: 14,
    xp: 95,
    attacks: [
      {
        name: 'Chłodny dotyk lochu',
        apCost: 4,
        hit: 74,
        damage: [11, 17],
        damageType: 'magia',
        effects: [
          { id: 'krwawienie', chance: 20 },
          { id: 'strach', chance: 30 }
        ]
      }
    ],
    damageTaken: { gwiezdne: 1.35, ogien: 1.5, sieczne: 0.75, klute: 0.75 }
  },
  {
    id: 'niespiacy',
    name: 'Nieśpiący',
    hp: 120,
    ap: 8,
    defense: 22,
    armor: 4,
    initiative: 12,
    xp: 300,
    attacks: [
      {
        name: 'Glewia Nieśpiącego',
        apCost: 4,
        hit: 78,
        damage: [15, 22],
        damageType: 'sieczne',
        effects: [{ id: 'krwawienie', chance: 30 }]
      }
    ],
    damageTaken: { gwiezdne: 1.35, obuchowe: 1.2, sieczne: 0.85 }
  },
  // Akt V–VI — Jarnowo & Wir
  {
    id: 'sluga_wiru',
    name: 'Sługa Wiru',
    hp: 52,
    ap: 7,
    defense: 20,
    armor: 4,
    initiative: 15,
    xp: 110,
    attacks: [
      {
        name: 'Pazur Wiru',
        apCost: 4,
        hit: 76,
        damage: [13, 19],
        damageType: 'magia',
        effects: [{ id: 'rozkojarzenie', chance: 25 }]
      }
    ],
    damageTaken: { gwiezdne: 1.3, ogien: 1.2, obuchowe: 0.9 }
  },
  {
    id: 'straznik_wiru',
    name: 'Strażnik Czarnego Szkła',
    hp: 132,
    ap: 8,
    defense: 22,
    armor: 4,
    initiative: 14,
    xp: 340,
    attacks: [
      {
        name: 'Ostrze Czarnego Szkła',
        apCost: 4,
        hit: 80,
        damage: [16, 23],
        damageType: 'gwiezdne',
        effects: [{ id: 'ogluszenie', chance: 20 }]
      }
    ],
    damageTaken: { gwiezdne: 1.35, obuchowe: 1.15, sieczne: 0.85 }
  },
  {
    id: 'istota_szklanna',
    name: 'Istota zza Gwiazd',
    hp: 156,
    ap: 9,
    defense: 20,
    armor: 3,
    initiative: 16,
    xp: 500,
    attacks: [
      {
        name: 'Rozdarcie Gwiezdnego Żelaza',
        apCost: 4,
        hit: 82,
        damage: [17, 25],
        damageType: 'gwiezdne',
        effects: [
          { id: 'spowolnienie', chance: 35 },
          { id: 'krwawienie', chance: 40 }
        ]
      }
    ],
    damageTaken: { gwiezdne: 1.35, ogien: 1.15, sieczne: 0.85, klute: 0.85 }
  }
];

const LATE_WEAPON_VALUE_OVERRIDE: Readonly<Record<string, number>> = {
  miecz_mistrza: 260,
  miecz_mistrza_u1: 390,
  miecz_mistrza_u2: 650,
  para_wloczni_kutych: 260,
  para_wloczni_kutych_u1: 390,
  para_wloczni_kutych_u2: 650,
  kusza_cesarska: 280
};

const EXTRA_SHOP_STOCK: Readonly<Record<string, ReadonlyArray<{ id: string; qty: number }>>> = {
  kowal_brod: [{ id: 'zlom_stalowy', qty: 6 }],
  szkarad_ruszniczar: [{ id: 'zlom_stalowy', qty: 4 }],
  kowal_gluszec_sklep: [{ id: 'zlom_stalowy', qty: 6 }],
  warsztat_brygidy: [
    { id: 'zlom_stalowy', qty: 6 },
    { id: 'rdzen_szklany', qty: 2 }
  ],
  kuznia_polowa: [
    { id: 'zlom_stalowy', qty: 6 },
    { id: 'stal_cesarska', qty: 2 },
    { id: 'miecz_mistrza', qty: 1 },
    { id: 'para_wloczni_kutych', qty: 1 }
  ],
  szklarz: [
    { id: 'zlom_stalowy', qty: 6 },
    { id: 'stal_cesarska', qty: 2 }
  ],
  sklep_stoczni: [
    { id: 'zlom_stalowy', qty: 8 },
    { id: 'odlamek_czarnego_szkla', qty: 2 },
    { id: 'miecz_mistrza', qty: 1 },
    { id: 'para_wloczni_kutych', qty: 1 }
  ]
};

function enrichShopsStock(rawShops: ShopDef[]): ShopDef[] {
  const enriched = rawShops.map((shop) => {
    const extras = EXTRA_SHOP_STOCK[shop.id];
    if (!extras || extras.length === 0) return shop;
    const existingIds = new Set(shop.stock.map((entry) => entry.id));
    const toAdd = extras.filter((entry) => !existingIds.has(entry.id));
    if (toAdd.length === 0) return shop;
    return {
      ...shop,
      stock: [...shop.stock, ...toAdd]
    };
  });
  if (!enriched.some((s) => s.id === 'kuznia_ragnara')) {
    enriched.push({
      id: 'kuznia_ragnara',
      name: 'Kuźnia Ragnara (Jarnowo)',
      stock: [
        { id: 'miecz_mistrza', qty: 1 },
        { id: 'para_wloczni_kutych', qty: 1 },
        { id: 'kolczuga_straznicza', qty: 1 },
        { id: 'helm_zelazny', qty: 1 },
        { id: 'karwasze', qty: 1 },
        { id: 'nagolenniki', qty: 1 },
        { id: 'zlom_stalowy', qty: 8 },
        { id: 'stal_cesarska', qty: 3 },
        { id: 'odlamek_czarnego_szkla', qty: 2 }
      ],
      buys: ['weapon', 'armor', 'material'],
      priceModifiers: []
    });
  }
  return enriched;
}

function mergeEnemies(base: EnemyDef[], overrides: EnemyDef[]): EnemyDef[] {
  const byId = new Map<string, EnemyDef>();
  const order: string[] = [];
  for (const enemy of base) {
    byId.set(enemy.id, enemy);
    order.push(enemy.id);
  }
  for (const ov of overrides) {
    const existing = byId.get(ov.id);
    if (existing) {
      byId.set(ov.id, {
        ...existing,
        ...ov,
        damageTaken: ov.damageTaken ?? existing.damageTaken,
        ai: ov.ai ?? existing.ai
      });
    } else {
      byId.set(ov.id, ov);
      order.push(ov.id);
    }
  }
  return order.map((id) => byId.get(id)!);
}

export const ORIGIN_DATA: OriginGameData = {
  attributes: attributesJson as unknown as AttributeDef[],
  classes: classesJson as unknown as ClassDef[],
  skills: skillsJson as unknown as SkillDef[],
  perks: [...(perksJson as unknown as PerkDef[]), ...CRAFTING_AND_ECONOMY_PERKS],
  effects: effectsJson as unknown as EffectDef[],
  phenomena: phenomenaJson as unknown as PhenomenonDef[],
  items: [
    ...(itemsJson as unknown as ItemDef[]).map((it) => {
      const parityDmg = SPEAR_PARITY_DAMAGE[it.id];
      const valOverride = LATE_WEAPON_VALUE_OVERRIDE[it.id];
      if (!parityDmg && valOverride === undefined) return it;
      return {
        ...it,
        ...(parityDmg ? { damage: parityDmg } : {}),
        ...(valOverride !== undefined ? { value: valOverride } : {})
      };
    }),
    ...PROLOGUE_COMPANION_ITEMS,
    ...RELIKTY_ITEMS,
    ...CRAFTING_AND_FORGE_ITEMS,
    ...CHAPTER_SET_AND_TROPHY_ITEMS
  ],
  enemies: mergeEnemies(enemiesJson as unknown as EnemyDef[], ACT3_TO_ACT6_ENEMIES),
  shops: enrichShopsStock(shopsJson as unknown as ShopDef[]),
  quests: (questsJson as unknown as QuestDef[]).map((q) => {
    if (q.id === 'wilcza_nora' && (!q.objectives || q.objectives.length === 0)) {
      return {
        ...q,
        objectives: [
          {
            id: 'wilcza_nora_basior',
            text: 'Wytrop i pokonaj Basiora w Wilczej Norze',
            at: 'wilcza_nora',
            locationHint: 'Wilcza Nora · Legowisko Basiora',
            done: { flag: 'nora_wykonana' }
          },
          {
            id: 'wilcza_nora_powrot',
            text: 'Wróć do Wilczego Brodu po nagrodę i dalszy trop',
            at: 'wilczy_brod',
            locationHint: 'Wilczy Bród · Plac przy karczmie',
            done: { flag: 'nora_rozliczona' }
          }
        ]
      };
    }
    if (q.id === 'eskorta_ostromira' && (!q.objectives || q.objectives.length === 0)) {
      return {
        ...q,
        objectives: [
          {
            id: 'eskorta_ostromira_przelecz',
            text: 'Przeprowadź wóz Ostromira przez Kamienną Przełęcz i pokonaj zbójców',
            at: 'kamienna_przelecz',
            locationHint: 'Kamienna Przełęcz · Zasadzka zbójców',
            done: { flag: 'akt2_koniec' }
          },
          {
            id: 'eskorta_ostromira_odbior',
            text: 'Odbierz zapłatę od kupca Ostromira w Wilczym Brodzie',
            at: 'wilczy_brod',
            locationHint: 'Wilczy Bród · Brama przy wozie',
            done: { flag: 'akt2_koniec' }
          }
        ]
      };
    }
    return q;
  }),
  story: storyJson as unknown as StoryDataDef,
  travelScenes,
  travelEvents: [
    ...(((travelJson as { events?: OriginTravelEventDef[] }).events ?? []) as OriginTravelEventDef[]),
    ...ROAD_ENCOUNTER_TRAVEL_EVENTS
  ],
  rules: rulesJson as unknown as RulesDef,
  prologueDialogues: {
    kurier: dlgKurier as unknown as DialogueFileDef,
    delegacja: dlgDelegacja as unknown as DialogueFileDef,
    kwatermistrz: dlgKwatermistrz as unknown as DialogueFileDef,
    towarzysze: dlgTowarzysze as unknown as DialogueFileDef,
    ognisko: dlgOgnisko as unknown as DialogueFileDef,
    istota: dlgIstota as unknown as DialogueFileDef,
    pobojowisko: dlgPobojowisko as unknown as DialogueFileDef,
    rozdroze: dlgRozdroze as unknown as DialogueFileDef,
    komendant: dlgKomendant as unknown as DialogueFileDef,
    komendant_namysl: dlgKomendantNamysl as unknown as DialogueFileDef,
    komendant_raport: dlgKomendantRaport as unknown as DialogueFileDef,
    komendant_odburk: dlgKomendantOdburk as unknown as DialogueFileDef,
    komendant_po: dlgKomendantPo as unknown as DialogueFileDef,
    wrzosek: dlgWrzosek as unknown as DialogueFileDef,
    szkarad: dlgSzkarad as unknown as DialogueFileDef,
    ulepszenia_zbych: (() => {
      const raw = JSON.parse(JSON.stringify(dlgUlepszeniaZbych)) as DialogueFileDef;
      const priceOverrides: Record<string, number> = {
        u_miecz_mistrza_u1: 130,
        b_miecz_mistrza_u1: 130,
        u_para_wloczni_kutych_u1: 130,
        b_para_wloczni_kutych_u1: 130
      };
      for (const node of Object.values(raw.nodes ?? {})) {
        if (typeof node.text === 'string' && node.text.includes('uchwyt')) {
          node.text = `${node.text} (Przekucie u Zbycha zachowuje poziomy hartowania +1/+2/+3 z Kuźni.)`;
        }
        for (const opt of node.options ?? []) {
          const override = opt.id ? priceOverrides[opt.id] : undefined;
          if (override !== undefined) {
            opt.text = opt.text.replace(/\(\d+\s*gr\)/, `(${override} gr)`);
            if (opt.requires && typeof opt.requires.money === 'number') {
              opt.requires.money = override;
            }
            if (opt.requires && typeof (opt.requires as { moneyBelow?: number }).moneyBelow === 'number') {
              (opt.requires as { moneyBelow?: number }).moneyBelow = override;
            }
            for (const act of opt.actions ?? []) {
              if (typeof act.takeMoney === 'number') {
                act.takeMoney = override;
              }
            }
          }
        }
      }
      return raw;
    })(),
    ulepszenia_szkarad: dlgUlepszeniaSzkarad as unknown as DialogueFileDef,
    ostromir: dlgOstromir as unknown as DialogueFileDef,
    ostromir_brama: dlgOstromirBrama as unknown as DialogueFileDef,
    ostromir_powrot: dlgOstromirPowrot as unknown as DialogueFileDef,
    ostromir_pozegnanie: dlgOstromirPozegnanie as unknown as DialogueFileDef,
    ostromir_trakt: dlgOstromirTrakt as unknown as DialogueFileDef,
    glodny_wedrowiec: dlgGlodnyWedrowiec as unknown as DialogueFileDef,
    znal_zwloki_kupca: dlgZnalZwlokiKupca as unknown as DialogueFileDef,
    znal_porzucony_wozek: dlgZnalPorzuconyWozek as unknown as DialogueFileDef,
    znal_kapliczka_ofiary: dlgZnalKapliczkaOfiary as unknown as DialogueFileDef,
    moral_glodna_wdowa: dlgMoralGlodnaWdowa as unknown as DialogueFileDef,
    kontrola_droga: dlgKontrolaDroga as unknown as DialogueFileDef,
    prosba_paczka_dla_mlynarki: dlgProsbaPaczkaDlaMlynarki as unknown as DialogueFileDef,
    prosba_list_od_gonca: dlgProsbaListOdGonca as unknown as DialogueFileDef,
    znal_rozbity_oboz: dlgZnalRozbityOboz as unknown as DialogueFileDef,
    znal_martwy_zolnierz: dlgZnalMartwyZolnierz as unknown as DialogueFileDef,
    znal_zagubiona_skrzynia: dlgZnalZagubionaSkrzynia as unknown as DialogueFileDef,
    moral_dezerter_na_drodze: dlgMoralDezerterNaDrodze as unknown as DialogueFileDef,
    prosba_ostatni_list_zolnierza: dlgProsbaOstatniListZolnierza as unknown as DialogueFileDef,
    prosba_kobialka_dla_zielarki: dlgProsbaKobialkaDlaZielarki as unknown as DialogueFileDef,
    znal_szklany_zagon: dlgZnalSzklanyZagon as unknown as DialogueFileDef,
    znal_szkielet_zwiadowcy: dlgZnalSzkieletZwiadowcy as unknown as DialogueFileDef,
    znal_metalowy_szkielet: dlgZnalMetalowySzkielet as unknown as DialogueFileDef,
    moral_szept_ze_szkla: dlgMoralSzeptZeSzkla as unknown as DialogueFileDef,
    prosba_notatnik_ucznia: dlgProsbaNotatnikUcznia as unknown as DialogueFileDef,
    prosba_odlamki_dla_zbieracza: dlgProsbaOdlamkiDlaZbieracza as unknown as DialogueFileDef,
    znal_polegly_goniec: dlgZnalPoleglyGoniec as unknown as DialogueFileDef,
    znal_wozek_zaopatrzenia: dlgZnalWozekZaopatrzenia as unknown as DialogueFileDef,
    znal_oporzadzenie_rusznikarza: dlgZnalOporzadzenieRusznikarza as unknown as DialogueFileDef,
    moral_jeniec_pod_straza: dlgMoralJeniecPodStraza as unknown as DialogueFileDef,
    prosba_siodlo_dla_zwiadowcow: dlgProsbaSiodloDlaZwiadowcow as unknown as DialogueFileDef,
    prosba_swiece_na_kapliczke: dlgProsbaSwieceNaKapliczke as unknown as DialogueFileDef,
    prosba_zwoj_dla_pustelnika: dlgProsbaZwojDlaPustelnika as unknown as DialogueFileDef,
    prosba_buty_dla_wartownika: dlgProsbaButyDlaWartownika as unknown as DialogueFileDef,
    prosba_chleb_dla_grabarza: dlgProsbaChlebDlaGrabarza as unknown as DialogueFileDef,
    prosba_gwozdzie_dla_stoczni: dlgProsbaGwozdzieDlaStoczni as unknown as DialogueFileDef,
    dostawa_paczka_dla_mlynarki: dlgDostawaPaczkaDlaMlynarki as unknown as DialogueFileDef,
    dostawa_list_od_gonca: dlgDostawaListOdGonca as unknown as DialogueFileDef,
    dostawa_ostatni_list_zolnierza: dlgDostawaOstatniListZolnierza as unknown as DialogueFileDef,
    dostawa_kobialka_dla_zielarki: dlgDostawaKobialkaDlaZielarki as unknown as DialogueFileDef,
    dostawa_siodlo_dla_zwiadowcow: dlgDostawaSiodloDlaZwiadowcow as unknown as DialogueFileDef,
    dostawa_swiece_na_kapliczke: dlgDostawaSwieceNaKapliczke as unknown as DialogueFileDef,
    echo_istoty: dlgEchoIstoty as unknown as DialogueFileDef,
    kowal: dlgKowal as unknown as DialogueFileDef,
    zona_borka: dlgZonaBorka as unknown as DialogueFileDef,
    corka: dlgCorka as unknown as DialogueFileDef,
    ostap: dlgOstap as unknown as DialogueFileDef,
    lesniczy: dlgLesniczy as unknown as DialogueFileDef,
    zwiadowcy: dlgZwiadowcy as unknown as DialogueFileDef,
    po_zwiadowcach: dlgPoZwiadowcach as unknown as DialogueFileDef,
    borek_ruiny: dlgBorekRuiny as unknown as DialogueFileDef,
    ...PROLOGUE_COMPANION_DIALOGUES,
    ...CHAPTER1_SATELLITE_DIALOGUES,
    ...ROAD_ENCOUNTER_DIALOGUES
  }
};

export function findOriginItem(id: string, data: OriginGameData = ORIGIN_DATA): ItemDef | undefined {
  return data.items.find((item) => item.id === id);
}

export function findOriginEnemy(id: string, data: OriginGameData = ORIGIN_DATA): EnemyDef | undefined {
  return data.enemies.find((enemy) => enemy.id === id);
}

export function findOriginClass(id: string, data: OriginGameData = ORIGIN_DATA): ClassDef | undefined {
  return data.classes.find((cls) => cls.id === id);
}
