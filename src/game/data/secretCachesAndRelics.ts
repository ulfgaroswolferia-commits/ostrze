import type { ItemDef, OriginGameData, OstrzeGameState } from './originTypes';
import { grantXp } from '../rules/character';
import { getStats } from '../rules/stats';

export const RELIKTY_ITEMS: readonly ItemDef[] = [
  {
    id: 'relikt_plaszcz_wilczy',
    name: 'Płaszcz z Wilczej Skóry',
    type: 'armor',
    slot: 'plaszcz',
    value: 55,
    weight: 2,
    armor: 1,
    modifiers: { skradanie: 8, hpMax: 5 },
    description: 'Gruby, ciemnoszary płaszcz z futra basiora. Tłumi szelest kroków i chroni przed chłodem.'
  },
  {
    id: 'relikt_talizman_mlyna',
    name: 'Talizman Młyńskiego Koła',
    type: 'trinket',
    slot: 'talizman',
    value: 50,
    weight: 0.5,
    modifiers: { resist_strach: 15, defense: 2 },
    description: 'Stary mosiężny krążek z wyrytym znakiem wody i ziarna. Uspokaja serce w obliczu nocnych zjaw.'
  },
  {
    id: 'relikt_rekawice_strazy',
    name: 'Rękawice Dawnej Straży',
    type: 'armor',
    slot: 'rece',
    value: 60,
    weight: 1.5,
    armor: 1,
    modifiers: { sieczna: 6, drzewcowa: 6 },
    description: 'Skórzane karwasze nabijane żelaznymi nitami z czasów dawnego garnizonu na Pogórzu.'
  },
  {
    id: 'relikt_pas_klusownika',
    name: 'Pas Mistrza Kłusowników',
    type: 'armor',
    slot: 'pas',
    value: 65,
    weight: 1,
    modifiers: { strzelecka: 8, miotanie: 8, initiative: 2 },
    description: 'Szeroki pas z kieszeniami na cięciwy, noże i mieszki. Pozwala błyskawicznie sięgnąć po broń.'
  },
  {
    id: 'relikt_amulet_szarej_wody',
    name: 'Amulet Szarej Wody',
    type: 'trinket',
    slot: 'talizman',
    value: 70,
    weight: 0.5,
    modifiers: { resist_ogluszenie: 20, hpMax: 8 },
    description: 'Bursztyn opleciony korzeniem szarej trzciny. Chroni głowę przed zamroczeniem i jadem moczarów.'
  },
  {
    id: 'relikt_kolczuga_gwardii',
    name: 'Kuta Kolczuga Gwardii',
    type: 'armor',
    slot: 'tulow',
    value: 110,
    weight: 6,
    armor: 5,
    modifiers: { hpMax: 10 },
    description: 'Znakomicie zachowana kolczuga z hartowanych pierścieni, ukryta niegdyś w suchej niszy starej kopalni.'
  },
  // Akt III–V Relikty ze Skrytek Sekretnych
  {
    id: 'relikt_soczewka_astrolabium',
    name: 'Soczewka Astrolabium',
    type: 'trinket',
    slot: 'talizman',
    value: 85,
    weight: 0.4,
    modifiers: { wiedza_tajemna: 12, strzelecka: 8, initiative: 2 },
    description: 'Kryształowy okular z Wraku Maszyny — wyostrza spojrzenie i wyczuwa drgania obcej materii.'
  },
  {
    id: 'relikt_plaszcz_nieba',
    name: 'Płaszcz z Rozbitej Łodzi',
    type: 'armor',
    slot: 'plaszcz',
    value: 95,
    weight: 1.8,
    armor: 2,
    modifiers: { resist_strach: 18, defense: 3 },
    description: 'Srebrzysta tkanina niepalna wycięta z osłony kadłuba na Szklanych Wzgórzach.'
  },
  {
    id: 'relikt_karwasze_saperow',
    name: 'Karwasze Cesarskich Saperów',
    type: 'armor',
    slot: 'rece',
    value: 90,
    weight: 1.6,
    armor: 2,
    modifiers: { sieczna: 8, drzewcowa: 8, hpMax: 6 },
    description: 'Okute mosiądzem rękawice saperskie z dawnej twierdzy granicznej.'
  },
  {
    id: 'relikt_sygnatura_chorazego',
    name: 'Sygnet Poległego Chorążego',
    type: 'trinket',
    slot: 'talizman',
    value: 85,
    weight: 0.3,
    modifiers: { wymowa: 10, resist_strach: 15, defense: 2 },
    description: 'Srebrna pieczęć pułkowa odnaleziona pod Wzgórzem Wisielców.'
  },
  {
    id: 'relikt_pas_przemytnika_stolica',
    name: 'Pas Cechu Przemytników',
    type: 'armor',
    slot: 'pas',
    value: 100,
    weight: 1.0,
    armor: 1,
    modifiers: { skradanie: 12, defense: 8, initiative: 3 },
    description: 'Mistrzowsko uszyty pas z ukrytymi kieszeniami ze starych wodociągów Ulfgrodu.'
  },
  {
    id: 'relikt_medalion_opactwa',
    name: 'Medalion Opactwa Ciszy',
    type: 'trinket',
    slot: 'talizman',
    value: 105,
    weight: 0.4,
    modifiers: { wiedza_tajemna: 10, resist_ogluszenie: 22, hpMax: 10 },
    description: 'Złocony relikwiarz z Opuszczonego Klasztoru — koi rany i chroni umysł przed szeptem.'
  },
  {
    id: 'relikt_busola_jarnowa',
    name: 'Busola Kapitanów Jarnowa',
    type: 'trinket',
    slot: 'talizman',
    value: 115,
    weight: 0.5,
    modifiers: { initiative: 4, defense: 10, strzelecka: 8 },
    description: 'Stara mosiężna busola, której igła drży zawsze w stronę najbliższego zagrożenia.'
  },
  {
    id: 'relikt_buty_sztormowe',
    name: 'Buty Sztormowe Floty',
    type: 'armor',
    slot: 'buty',
    value: 120,
    weight: 2.0,
    armor: 2,
    modifiers: { defense: 10, initiative: 2, hpMax: 8 },
    description: 'Podkute miedzianymi ćwiekami buty żeglarskie, które trzymają krok nawet na mokrych skałach.'
  },
  // Dodatkowe relikty Akt III–V (zagęszczenie do 4 skrytek/akt)
  {
    id: 'relikt_pierscien_straznicy',
    name: 'Sygnet Ostatniej Strażnicy',
    type: 'trinket',
    slot: 'talizman',
    value: 92,
    weight: 0.3,
    modifiers: { defense: 3, resist_strach: 18, hpMax: 8 },
    description: 'Pęknięty sygnet dawnego dowódcy strażnicy ze szczeliny w murze na Szklanych Wzgórzach.'
  },
  {
    id: 'relikt_pas_menhirow',
    name: 'Pas Runiczny Kręgu Menhirów',
    type: 'armor',
    slot: 'pas',
    value: 95,
    weight: 1.2,
    armor: 1,
    modifiers: { wiedza_tajemna: 12, resist_ogluszenie: 20, initiative: 2 },
    description: 'Skórzany pas z wszytymi łupkami wyrytymi pod kręgiem menhirów — tłumi szept anomalii.'
  },
  {
    id: 'relikt_plaszcz_zwiadowcy_frontu',
    name: 'Płaszcz Zwiadowcy znad Szarej',
    type: 'armor',
    slot: 'plaszcz',
    value: 98,
    weight: 1.7,
    armor: 2,
    modifiers: { skradanie: 10, defense: 8, strzelecka: 6 },
    description: 'Ciemnozielony płaszcz maskujący wygrzebany z porzuconego schronu w Jarze Dezerterów.'
  },
  {
    id: 'relikt_krzyz_lazaretu',
    name: 'Amulet Lazaretu Polowego',
    type: 'trinket',
    slot: 'talizman',
    value: 94,
    weight: 0.4,
    modifiers: { medycyna: 14, hpMax: 12, resist_strach: 12 },
    description: 'Miedziany medalion medyków polowych odnaleziony pod progiem spalonego Skjeldowa.'
  },
  {
    id: 'relikt_rekawice_szklarza_cechu',
    name: 'Rękawice Mistrza Cechu Szklarzy',
    type: 'armor',
    slot: 'rece',
    value: 108,
    weight: 1.3,
    armor: 2,
    modifiers: { sieczna: 10, drzewcowa: 8, defense: 6 },
    description: 'Grube rękawice ze skóry podszytej azbestowym płótnem — chronią przed ogniem i szkłem.'
  },
  {
    id: 'relikt_klucz_skarbnika',
    name: 'Pieczęć Zaginionego Skarbnika',
    type: 'trinket',
    slot: 'talizman',
    value: 112,
    weight: 0.3,
    modifiers: { wymowa: 12, handel: 14, initiative: 3 },
    description: 'Złocona pieczęć miejska ukryta w cieniu zbiorowej mogiły Ulfgrodu.'
  },
  {
    id: 'relikt_naramienniki_stoczni',
    name: 'Naramienniki Mistrza Stoczni',
    type: 'armor',
    slot: 'rece',
    value: 122,
    weight: 2.1,
    armor: 3,
    modifiers: { sieczna: 10, drzewcowa: 10, hpMax: 10 },
    description: 'Masywne karwasze i naramienniki kute ze stoczniowej stali odpornej na słoną wodę.'
  },
  {
    id: 'relikt_amulet_czarnego_szkla',
    name: 'Okruch Czarnego Szkła w Srebrze',
    type: 'trinket',
    slot: 'talizman',
    value: 130,
    weight: 0.4,
    modifiers: { wiedza_tajemna: 15, resist_strach: 25, defense: 3 },
    description: 'Chłodny odłamek z progu Łysej Skały oprawiony w srebrny drut — wzmacnia wolę wobec Wiru.'
  }
];

export interface SecretCacheDef {
  propId: string;
  sceneId: string;
  name: string;
  flagId: string;
  relicId: string;
  moneyReward: number;
  xpReward: number;
  requirementLabel: string;
  checkRequirement: (state: OstrzeGameState, data: OriginGameData) => boolean;
}

export const SECRET_CACHES: Readonly<Record<string, SecretCacheDef>> = {
  skrytka_wilcza_nora: {
    propId: 'skrytka_wilcza_nora',
    sceneId: 'wilcza_nora',
    name: 'Ukryty schowek myśliwego pod nawisem',
    flagId: 'cache_opened_wilcza_nora',
    relicId: 'relikt_plaszcz_wilczy',
    moneyReward: 20,
    xpReward: 30,
    requirementLabel: 'Bystrość ≥ 6 lub Skradanie ≥ 35%',
    checkRequirement: (state, data) => {
      const st = getStats(state, data);
      return st.attributes.bystrosc >= 6 || st.skills.skradanie >= 35;
    }
  },
  skrytka_stary_mlyn: {
    propId: 'skrytka_stary_mlyn',
    sceneId: 'stary_mlyn',
    name: 'Skrytka pod kamieniem młyńskim',
    flagId: 'cache_opened_stary_mlyn',
    relicId: 'relikt_talizman_mlyna',
    moneyReward: 15,
    xpReward: 25,
    requirementLabel: 'Wiedza tajemna ≥ 20% lub Bystrość ≥ 6',
    checkRequirement: (state, data) => {
      const st = getStats(state, data);
      return st.skills.wiedza_tajemna >= 20 || st.attributes.bystrosc >= 6;
    }
  },
  skrytka_ruiny_straznicy: {
    propId: 'skrytka_ruiny_straznicy',
    sceneId: 'ruiny_straznicy',
    name: 'Zamurowana nisza zbrojowni',
    flagId: 'cache_opened_ruiny_straznicy',
    relicId: 'relikt_rekawice_strazy',
    moneyReward: 25,
    xpReward: 35,
    requirementLabel: 'Bystrość ≥ 6 lub Skradanie ≥ 35%',
    checkRequirement: (state, data) => {
      const st = getStats(state, data);
      return st.attributes.bystrosc >= 6 || st.skills.skradanie >= 35;
    }
  },
  skrytka_bor_klusownikow: {
    propId: 'skrytka_bor_klusownikow',
    sceneId: 'bor_klusownikow',
    name: 'Dziupla z łupem kłusowników',
    flagId: 'cache_opened_bor_klusownikow',
    relicId: 'relikt_pas_klusownika',
    moneyReward: 25,
    xpReward: 40,
    requirementLabel: 'Skradanie ≥ 35% lub Bystrość ≥ 6',
    checkRequirement: (state, data) => {
      const st = getStats(state, data);
      return st.skills.skradanie >= 35 || st.attributes.bystrosc >= 6;
    }
  },
  skrytka_bagna_szarej_wody: {
    propId: 'skrytka_bagna_szarej_wody',
    sceneId: 'bagna_szarej_wody',
    name: 'Zatopiona szkatuła w korzeniach',
    flagId: 'cache_opened_bagna_szarej_wody',
    relicId: 'relikt_amulet_szarej_wody',
    moneyReward: 20,
    xpReward: 40,
    requirementLabel: 'Wiedza tajemna ≥ 22% lub Bystrość ≥ 6',
    checkRequirement: (state, data) => {
      const st = getStats(state, data);
      return st.skills.wiedza_tajemna >= 22 || st.attributes.bystrosc >= 6;
    }
  },
  skrytka_stara_kopalnia: {
    propId: 'skrytka_stara_kopalnia',
    sceneId: 'stara_kopalnia',
    name: 'Kuta skrzynia dawnego sztygara',
    flagId: 'cache_opened_stara_kopalnia',
    relicId: 'relikt_kolczuga_gwardii',
    moneyReward: 35,
    xpReward: 50,
    requirementLabel: 'Bystrość ≥ 6 lub Wiedza tajemna ≥ 25%',
    checkRequirement: (state, data) => {
      const st = getStats(state, data);
      return st.attributes.bystrosc >= 6 || st.skills.wiedza_tajemna >= 25;
    }
  },
  // Akt III — Gwiazdy
  skrytka_wrak_maszyny: {
    propId: 'skrytka_wrak_maszyny',
    sceneId: 'wrak_maszyny',
    name: 'Zapieczętowany luk pomiarowy wraku',
    flagId: 'cache_opened_wrak_maszyny',
    relicId: 'relikt_soczewka_astrolabium',
    moneyReward: 40,
    xpReward: 60,
    requirementLabel: 'Wiedza tajemna ≥ 25% lub Bystrość ≥ 7',
    checkRequirement: (state, data) => {
      const st = getStats(state, data);
      return st.skills.wiedza_tajemna >= 25 || st.attributes.bystrosc >= 7;
    }
  },
  skrytka_rozbita_lodz: {
    propId: 'skrytka_rozbita_lodz',
    sceneId: 'rozbita_lodz',
    name: 'Ukryta komora w poszyciu łodzi',
    flagId: 'cache_opened_rozbita_lodz',
    relicId: 'relikt_plaszcz_nieba',
    moneyReward: 45,
    xpReward: 65,
    requirementLabel: 'Skradanie ≥ 35% lub Bystrość ≥ 7',
    checkRequirement: (state, data) => {
      const st = getStats(state, data);
      return st.skills.skradanie >= 35 || st.attributes.bystrosc >= 7;
    }
  },
  skrytka_ostatnia_strazica: {
    propId: 'skrytka_ostatnia_strazica',
    sceneId: 'ostatnia_strazica',
    name: 'Szczelina w murze Ostatniej Strażnicy',
    flagId: 'cache_opened_ostatnia_strazica',
    relicId: 'relikt_pierscien_straznicy',
    moneyReward: 50,
    xpReward: 70,
    requirementLabel: 'Bystrość ≥ 6 lub Skradanie ≥ 30%',
    checkRequirement: (state, data) => {
      const st = getStats(state, data);
      return st.attributes.bystrosc >= 6 || st.skills.skradanie >= 30;
    }
  },
  skrytka_menhiry: {
    propId: 'skrytka_menhiry',
    sceneId: 'menhiry',
    name: 'Runiczna nisza pod centralnym menhirem',
    flagId: 'cache_opened_menhiry',
    relicId: 'relikt_pas_menhirow',
    moneyReward: 45,
    xpReward: 65,
    requirementLabel: 'Wiedza tajemna ≥ 24% lub Bystrość ≥ 6',
    checkRequirement: (state, data) => {
      const st = getStats(state, data);
      return st.skills.wiedza_tajemna >= 24 || st.attributes.bystrosc >= 6;
    }
  },
  // Akt IVa — Front
  skrytka_ruiny_fortu: {
    propId: 'skrytka_ruiny_fortu',
    sceneId: 'ruiny_fortu',
    name: 'Zamurowana skrzynia saperska fortu',
    flagId: 'cache_opened_ruiny_fortu',
    relicId: 'relikt_karwasze_saperow',
    moneyReward: 45,
    xpReward: 65,
    requirementLabel: 'Bystrość ≥ 7 lub Siła ≥ 7',
    checkRequirement: (state, data) => {
      const st = getStats(state, data);
      return st.attributes.bystrosc >= 7 || st.attributes.sila >= 7;
    }
  },
  skrytka_wzgorze_wisielcow: {
    propId: 'skrytka_wzgorze_wisielcow',
    sceneId: 'wzgorze_wisielcow',
    name: 'Płytki schowek pod korzeniami',
    flagId: 'cache_opened_wzgorze_wisielcow',
    relicId: 'relikt_sygnatura_chorazego',
    moneyReward: 40,
    xpReward: 60,
    requirementLabel: 'Skradanie ≥ 40% lub Bystrość ≥ 7',
    checkRequirement: (state, data) => {
      const st = getStats(state, data);
      return st.skills.skradanie >= 40 || st.attributes.bystrosc >= 7;
    }
  },
  skrytka_jar_dezerterow: {
    propId: 'skrytka_jar_dezerterow',
    sceneId: 'jar_dezerterow',
    name: 'Zasypany schron dezerterów w jarze',
    flagId: 'cache_opened_jar_dezerterow',
    relicId: 'relikt_plaszcz_zwiadowcy_frontu',
    moneyReward: 50,
    xpReward: 70,
    requirementLabel: 'Skradanie ≥ 36% lub Bystrość ≥ 6',
    checkRequirement: (state, data) => {
      const st = getStats(state, data);
      return st.skills.skradanie >= 36 || st.attributes.bystrosc >= 6;
    }
  },
  skrytka_spalona_wies: {
    propId: 'skrytka_spalona_wies',
    sceneId: 'spalona_wies',
    name: 'Piwniczka pod pogorzeliskiem Skjeldowa',
    flagId: 'cache_opened_spalona_wies',
    relicId: 'relikt_krzyz_lazaretu',
    moneyReward: 48,
    xpReward: 68,
    requirementLabel: 'Bystrość ≥ 6 lub Medycyna ≥ 25%',
    checkRequirement: (state, data) => {
      const st = getStats(state, data);
      return st.attributes.bystrosc >= 6 || st.skills.medycyna >= 25;
    }
  },
  // Akt IVb — Stolica (Ulfgród)
  skrytka_stare_wodociagi: {
    propId: 'skrytka_stare_wodociagi',
    sceneId: 'stare_wodociagi',
    name: 'Krata przemytników w kanale',
    flagId: 'cache_opened_stare_wodociagi',
    relicId: 'relikt_pas_przemytnika_stolica',
    moneyReward: 55,
    xpReward: 75,
    requirementLabel: 'Skradanie ≥ 40%, Zręczność ≥ 7 lub Bystrość ≥ 7',
    checkRequirement: (state, data) => {
      const st = getStats(state, data);
      return st.skills.skradanie >= 40 || st.attributes.zrecznosc >= 7 || st.attributes.bystrosc >= 7;
    }
  },
  skrytka_opuszczony_klasztor: {
    propId: 'skrytka_opuszczony_klasztor',
    sceneId: 'opuszczony_klasztor',
    name: 'Zamknięta nisza w krypcie opactwa',
    flagId: 'cache_opened_opuszczony_klasztor',
    relicId: 'relikt_medalion_opactwa',
    moneyReward: 55,
    xpReward: 75,
    requirementLabel: 'Wiedza tajemna ≥ 30% lub Bystrość ≥ 7',
    checkRequirement: (state, data) => {
      const st = getStats(state, data);
      return st.skills.wiedza_tajemna >= 30 || st.attributes.bystrosc >= 7;
    }
  },
  skrytka_zaulek_szklarzy: {
    propId: 'skrytka_zaulek_szklarzy',
    sceneId: 'zaulek_szklarzy',
    name: 'Skrytka za piecem hutniczym w Zaułku',
    flagId: 'cache_opened_zaulek_szklarzy',
    relicId: 'relikt_rekawice_szklarza_cechu',
    moneyReward: 58,
    xpReward: 78,
    requirementLabel: 'Bystrość ≥ 6 lub Skradanie ≥ 38%',
    checkRequirement: (state, data) => {
      const st = getStats(state, data);
      return st.attributes.bystrosc >= 6 || st.skills.skradanie >= 38;
    }
  },
  skrytka_cmentarz_zbiorowy: {
    propId: 'skrytka_cmentarz_zbiorowy',
    sceneId: 'cmentarz_zbiorowy',
    name: 'Zamaskowana płyta przy murze cmentarnym',
    flagId: 'cache_opened_cmentarz_zbiorowy',
    relicId: 'relikt_klucz_skarbnika',
    moneyReward: 60,
    xpReward: 80,
    requirementLabel: 'Bystrość ≥ 6 lub Wiedza tajemna ≥ 25%',
    checkRequirement: (state, data) => {
      const st = getStats(state, data);
      return st.attributes.bystrosc >= 6 || st.skills.wiedza_tajemna >= 25;
    }
  },
  // Akt V — Jarnowo
  skrytka_cmentarz_lodzi: {
    propId: 'skrytka_cmentarz_lodzi',
    sceneId: 'cmentarz_lodzi',
    name: 'Skrzynia nawigatora pod stępką',
    flagId: 'cache_opened_cmentarz_lodzi',
    relicId: 'relikt_busola_jarnowa',
    moneyReward: 65,
    xpReward: 85,
    requirementLabel: 'Bystrość ≥ 7 lub Skradanie ≥ 42%',
    checkRequirement: (state, data) => {
      const st = getStats(state, data);
      return st.attributes.bystrosc >= 7 || st.skills.skradanie >= 42;
    }
  },
  skrytka_wraki_floty: {
    propId: 'skrytka_wraki_floty',
    sceneId: 'wraki_floty',
    name: 'Zapieczętowany kufer kapitański',
    flagId: 'cache_opened_wraki_floty',
    relicId: 'relikt_buty_sztormowe',
    moneyReward: 70,
    xpReward: 90,
    requirementLabel: 'Zręczność ≥ 7, Bystrość ≥ 7 lub Wiedza tajemna ≥ 32%',
    checkRequirement: (state, data) => {
      const st = getStats(state, data);
      return st.attributes.zrecznosc >= 7 || st.attributes.bystrosc >= 7 || st.skills.wiedza_tajemna >= 32;
    }
  },
  skrytka_stocznia: {
    propId: 'skrytka_stocznia',
    sceneId: 'stocznia',
    name: 'Kuta skrzynia pod stępką okrętu',
    flagId: 'cache_opened_stocznia',
    relicId: 'relikt_naramienniki_stoczni',
    moneyReward: 68,
    xpReward: 88,
    requirementLabel: 'Siła ≥ 7 lub Bystrość ≥ 6',
    checkRequirement: (state, data) => {
      const st = getStats(state, data);
      return st.attributes.sila >= 7 || st.attributes.bystrosc >= 6;
    }
  },
  skrytka_lysa_skala: {
    propId: 'skrytka_lysa_skala',
    sceneId: 'lysa_skala',
    name: 'Szczelina ofiarna pod progiem Łysej Skały',
    flagId: 'cache_opened_lysa_skala',
    relicId: 'relikt_amulet_czarnego_szkla',
    moneyReward: 75,
    xpReward: 95,
    requirementLabel: 'Wiedza tajemna ≥ 28% lub Bystrość ≥ 7',
    checkRequirement: (state, data) => {
      const st = getStats(state, data);
      return st.skills.wiedza_tajemna >= 28 || st.attributes.bystrosc >= 7;
    }
  }
};

export interface SecretCacheOpenResult {
  handled: boolean;
  opened: boolean;
  alreadyOpened: boolean;
  message: string;
}

export function tryOpenSecretCache(
  propId: string,
  state: OstrzeGameState,
  data: OriginGameData
): SecretCacheOpenResult {
  const def = SECRET_CACHES[propId];
  if (!def || !state.character) {
    return { handled: false, opened: false, alreadyOpened: false, message: '' };
  }
  if (state.flags[def.flagId]) {
    return {
      handled: true,
      opened: false,
      alreadyOpened: true,
      message: `🔒 ${def.name} została już wcześniej opróżniona.`
    };
  }
  if (!def.checkRequirement(state, data)) {
    return {
      handled: true,
      opened: false,
      alreadyOpened: false,
      message: `🔍 Dostrzegasz ślady skrytki (${def.name}), ale nie potrafisz jej otworzyć (wymagane: ${def.requirementLabel}).`
    };
  }

  state.flags[def.flagId] = true;
  const existing = state.inventory.items.find((i) => i.id === def.relicId);
  if (existing) {
    existing.qty += 1;
  } else {
    state.inventory.items.push({ id: def.relicId, qty: 1 });
  }
  state.character.money += def.moneyReward;
  grantXp(state, def.xpReward, data);
  const relicName = data.items.find((i) => i.id === def.relicId)?.name ?? def.relicId;

  return {
    handled: true,
    opened: true,
    alreadyOpened: false,
    message: `🗝️ Odkryto skrytkę (${def.name})! Zdobyto: ${relicName}, +${def.moneyReward} gr, +${def.xpReward} XP.`
  };
}
