import type { ItemDef } from './originTypes';

/**
 * Statically bundled Act III–V equipment set items and regional trophy relics.
 * Kept in a standalone leaf module so `ORIGIN_DATA.items` always contains them
 * across save/reload in later chapters (including Act VI) without creating
 * circular imports with lazy-loaded chapter data modules.
 */
export const CHAPTER_SET_AND_TROPHY_ITEMS: readonly ItemDef[] = [
  // Act III — Gwiezdny Obserwator
  {
    id: 'plaszcz_obserwatora',
    name: 'Płaszcz Gwiezdnego Obserwatora',
    type: 'armor',
    slot: 'plaszcz',
    weight: 1.5,
    value: 95,
    armor: 2,
    modifiers: { defense: 6, wiedza_tajemna: 6 },
    description: 'Ciemnogranatowy płaszcz przetykany nitką z gwiezdnego kruszcu. Element setu Gwiezdnego Obserwatora.'
  },
  {
    id: 'rekawice_szklane',
    name: 'Rękawice ze Szklanego Splatu',
    type: 'armor',
    slot: 'rece',
    weight: 1.0,
    value: 85,
    armor: 1,
    modifiers: { critChance: 6, sieczna: 5 },
    description: 'Utwardzone rękawice chroniące dłonie przed rezonansem odłamków. Element setu Gwiezdnego Obserwatora.'
  },
  {
    id: 'helm_astrolabium',
    name: 'Hełm Bractwa Astrolabium',
    type: 'armor',
    slot: 'glowa',
    weight: 2.0,
    value: 110,
    armor: 2,
    modifiers: { initiative: 2, defense: 5 },
    description: 'Lekki, kuty szyszak z mosiężnym wygrawerowanym kręgiem gwiazd. Element setu Gwiezdnego Obserwatora.'
  },
  {
    id: 'odlamek_rdzenia',
    name: 'Czysty Odłamek Rdzenia',
    type: 'misc',
    weight: 0.4,
    value: 75,
    description: 'Zimny, pulsujący kryształ ze Szczeliny Odłamków — kupcy i badacze płacą za niego krocie.'
  },
  {
    id: 'soczewka_gwiazd',
    name: 'Stara Soczewka Astrolabium',
    type: 'misc',
    weight: 0.5,
    value: 90,
    description: 'Nienaruszona szlifowana soczewka z Krypty Astrolabium. Cenny zabytek na sprzedaż.'
  },
  // Act IVa — Weteran Frontu
  {
    id: 'helm_pikiniera',
    name: 'Szyszak Weterana Frontu',
    type: 'armor',
    slot: 'glowa',
    weight: 2.2,
    value: 115,
    armor: 2,
    modifiers: { defense: 6, resist_ogluszenie: 10 },
    description: 'Stalowy szyszak osmalony prochem znad Szarej. Element setu Weterana Frontu.'
  },
  {
    id: 'plaszcz_sapera',
    name: 'Płaszcz Saperów Frontu',
    type: 'armor',
    slot: 'plaszcz',
    weight: 1.8,
    value: 110,
    armor: 2,
    modifiers: { strzelecka: 8, defense: 5 },
    description: 'Gruby woskowany płaszcz odporny na iskry rusznic i deszcz w okopach. Element setu Weterana Frontu.'
  },
  {
    id: 'napiersnik_chorazego',
    name: 'Napierśnik Chorążego',
    type: 'armor',
    slot: 'tulow',
    weight: 6.5,
    value: 160,
    armor: 4,
    modifiers: { hpMax: 12, resist_strach: 15 },
    description: 'Hartowany napierśnik z wgnieceniem po kuli z rusznicy. Element setu Weterana Frontu.'
  },
  {
    id: 'proch_frontowy',
    name: 'Beczułka Drobnego Prochu',
    type: 'misc',
    weight: 1.0,
    value: 80,
    description: 'Suchy, drobno mielony proch z Okopów Saperów — rusznikarze i kwatermistrzowie płacą za niego złotem.'
  },
  {
    id: 'sygnet_pulkowy',
    name: 'Srebrny Sygnet Pułkowy',
    type: 'misc',
    weight: 0.2,
    value: 95,
    description: 'Pamiątkowy sygnet z Kurhanu Chorążego. Cenny łup na sprzedaż.'
  },
  // Act IVb/c — Cień Ulfgrodu
  {
    id: 'kaptur_cienia_ulfgrodu',
    name: 'Kaptur Cienia Ulfgrodu',
    type: 'armor',
    slot: 'glowa',
    weight: 0.8,
    value: 120,
    armor: 1,
    modifiers: { skradanie: 10, critChance: 6 },
    description: 'Ciemny kaptur ze skrytki Smyka — pozwala wtopić się w zaułki stolicy. Element setu Cienia Ulfgrodu.'
  },
  {
    id: 'rekawice_szklarza',
    name: 'Rękawice Mistrza Szklarzy',
    type: 'armor',
    slot: 'rece',
    weight: 0.9,
    value: 115,
    armor: 2,
    modifiers: { critChance: 8, initiative: 2 },
    description: 'Zwinne skórzane rękawice z podszewką przeciw odłamkom. Element setu Cienia Ulfgrodu.'
  },
  {
    id: 'plaszcz_wodociagow',
    name: 'Płaszcz ze Starych Wodociągów',
    type: 'armor',
    slot: 'plaszcz',
    weight: 1.4,
    value: 135,
    armor: 2,
    modifiers: { defense: 8, skradanie: 8 },
    description: 'Nieprzemakalny płaszcz nocnych przemytników Ulfgrodu. Element setu Cienia Ulfgrodu.'
  },
  {
    id: 'pieczec_skarbnika',
    name: 'Złota Pieczęć Skarbnika',
    type: 'misc',
    weight: 0.2,
    value: 95,
    description: 'Ciężka cesarska pieczęć z Piwnic Szklarzy — paserzy w porcie zapłacą za nią fortunę.'
  },
  {
    id: 'kielich_klasztoru',
    name: 'Srebrny Kielich ze Śluzy',
    type: 'misc',
    weight: 0.6,
    value: 110,
    description: 'Zdobiony kielich odzyskany z Komory Śluz. Cenny zabytek na sprzedaż.'
  },
  // Act V — Żeglarz z Jarnowa
  {
    id: 'kurtka_szypra',
    name: 'Sztormiak Szypra Jarnowa',
    type: 'armor',
    slot: 'tulow',
    weight: 3.5,
    value: 155,
    armor: 3,
    modifiers: { defense: 10, resist_ogluszenie: 15 },
    description: 'Gruba, natłuszczona kurtka żeglarska ze skrytki w Przystani. Element setu Żeglarza z Jarnowa.'
  },
  {
    id: 'buty_morskie_jarnowa',
    name: 'Buty Morskie z Jarnowa',
    type: 'armor',
    slot: 'nogi',
    weight: 1.4,
    value: 125,
    armor: 2,
    modifiers: { initiative: 3, defense: 6 },
    description: 'Pewny krok na mokrym pokładzie i śliskich skałach. Element setu Żeglarza z Jarnowa.'
  },
  {
    id: 'pas_kapitana_floty',
    name: 'Pas Kapitana Floty',
    type: 'armor',
    slot: 'pas',
    weight: 1.0,
    value: 140,
    armor: 1,
    modifiers: { damage: 2, critChance: 8 },
    description: 'Ciężki pas z mosiężną klamrą z wraków floty. Element setu Żeglarza z Jarnowa.'
  },
  {
    id: 'bursztynowy_kompas',
    name: 'Bursztynowy Kompas Nawigatora',
    type: 'misc',
    weight: 0.3,
    value: 115,
    description: 'Rzadki przyrząd z Jaskini Szypra — kupcy wyspiarscy płacą za niego czystym srebrem.'
  },
  {
    id: 'czarna_perla_wiru',
    name: 'Czarna Perła z Raf Wraków',
    type: 'misc',
    weight: 0.2,
    value: 130,
    description: 'Ciemna perła połyskująca zimnym światłem Wiru. Najcenniejsze trofeum wyspy.'
  }
];
