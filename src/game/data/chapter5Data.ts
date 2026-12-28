import dlgBramaZWiru from '../../../origin/data/dialogues/brama_z_wiru.json';
import dlgBrygidaWyspa from '../../../origin/data/dialogues/brygida_wyspa.json';
import dlgCzarneSzklo from '../../../origin/data/dialogues/czarne_szklo.json';
import dlgDostawaGwozdzie from '../../../origin/data/dialogues/dostawa_gwozdzie_dla_stoczni.json';
import dlgHetman from '../../../origin/data/dialogues/hetman.json';
import dlgIstotaBezMaski from '../../../origin/data/dialogues/istota_bez_maski.json';
import dlgKapitanPrzystani from '../../../origin/data/dialogues/kapitan_przystani.json';
import dlgKowalWyspy from '../../../origin/data/dialogues/kowal_wyspy.json';
import dlgKowalIRusznice from '../../../origin/data/dialogues/rozstrzygniecie_kowal_i_rusznice.json';
import dlgLodzBezZalogi from '../../../origin/data/dialogues/rozstrzygniecie_lodz_bez_zalogi.json';
import dlgPrzejscieSmyka from '../../../origin/data/dialogues/rozstrzygniecie_przejscie_smyka.json';
import dlgRozpoznanieUrzadzenia from '../../../origin/data/dialogues/rozstrzygniecie_rozpoznanie_urzadzenia.json';
import dlgWiesciZLadu from '../../../origin/data/dialogues/rozstrzygniecie_wiesci_z_ladu.json';
import dlgStoczniowiec from '../../../origin/data/dialogues/stoczniowiec.json';
import type { DialogueFileDef, ItemDef, OriginGameData, QuestDef } from './originTypes';

/**
 * Lazy-loaded Act V (Jarnowo — Przystań Jarnowo) dialogue registry wrapping all 13 canonical origin dialogues.
 */
export const CHAPTER5_DIALOGUES: Record<string, DialogueFileDef> = {
  stoczniowiec: dlgStoczniowiec as unknown as DialogueFileDef,
  kapitan_przystani: dlgKapitanPrzystani as unknown as DialogueFileDef,
  rozstrzygniecie_rozpoznanie_urzadzenia: dlgRozpoznanieUrzadzenia as unknown as DialogueFileDef,
  rozstrzygniecie_wiesci_z_ladu: dlgWiesciZLadu as unknown as DialogueFileDef,
  dostawa_gwozdzie_dla_stoczni: dlgDostawaGwozdzie as unknown as DialogueFileDef,
  kowal_wyspy: dlgKowalWyspy as unknown as DialogueFileDef,
  brygida_wyspa: dlgBrygidaWyspa as unknown as DialogueFileDef,
  rozstrzygniecie_kowal_i_rusznice: dlgKowalIRusznice as unknown as DialogueFileDef,
  rozstrzygniecie_lodz_bez_zalogi: dlgLodzBezZalogi as unknown as DialogueFileDef,
  hetman: dlgHetman as unknown as DialogueFileDef,
  rozstrzygniecie_przejscie_smyka: dlgPrzejscieSmyka as unknown as DialogueFileDef,
  czarne_szklo: dlgCzarneSzklo as unknown as DialogueFileDef,
  brama_z_wiru: dlgBramaZWiru as unknown as DialogueFileDef,
  istota_bez_maski: dlgIstotaBezMaski as unknown as DialogueFileDef,
  marynarz_jar_wiesci: {
    id: 'marynarz_jar_wiesci',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Marynarz Floty Jarnowa',
        text: '„W nocy nad Łysą Skałą powietrze pęka jak szkło. Na Wrakach Floty rozpanoszył się Bosman Wraków ze swoją bandą — nikt nie odważy się tam podpłynąć po admiralską skrzynię.”',
        options: [{ id: 'ok', text: 'Sprawdzę Wraki Floty.' }]
      }
    }
  },
  rybak_jar_wiesci: {
    id: 'rybak_jar_wiesci',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Rybak z Jarnowa',
        text: '„Ryby odeszły od brzegu od kiedy w Domu z Czarnego Szkła obudził się Strażnik. Jeśli zajrzysz do magazynu przystani, na stole kreślarskim wciąż leżą rysunki obcego urządzenia wyłowionego z zatoki.”',
        options: [{ id: 'ok', text: 'Zajrzę do magazynu.' }]
      }
    }
  },
  wartownik_latarni_wiesci: {
    id: 'wartownik_latarni_wiesci',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Wartownik Latarni Morskiej',
        text: '„Z góry widać całą wyspę — od Kuźni Ragnara po samą Łysą Skałę. Pamiętaj, że twoje decyzje o prochu w Stoczni i piecach w Kuźniach przesądzą o końcu wojny, kiedy już przekroczysz Bramę Wiru.”',
        options: [{ id: 'ok', text: 'Zapamiętam to.' }]
      }
    }
  },
  kupiec_jar_wiesci: {
    id: 'kupiec_jar_wiesci',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Kupiec Żeglarski',
        text: '„Jeśli brakuje ci porządnego oręża albo stali na ulepszenia przed Łysą Skałą, zajrzyj do Kuźni Ragnara w głębi wyspy — otworzył tam własny skład najlepszego żelaza!”',
        options: [{ id: 'ok', text: 'Dzięki za cynk.' }]
      }
    }
  },
  gwardzista_hetmana: {
    id: 'gwardzista_hetmana',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Gwardzista Hetmana Skjeldomira',
        text: '„Hetman czeka przed głównym namiotem. Cała wyspa wstrzymała oddech — wieści z Ulfgrodu dotarły tu przed tobą.”',
        options: [{ id: 'ok', text: 'Idę do Hetmana.' }]
      }
    }
  },
  zwiadowca_lysa_skala: {
    id: 'zwiadowca_lysa_skala',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Zwiadowca Ekspedycji',
        text: '„Za tą granią jest już tylko Brama Wiru. Odpocznij przy ognisku, pomódl się przy kapliczce, sprawdź skrzynię ekspedycji i szczelinę pod skałą. Kiedy przekroczysz próg, nie ma odwrotu.”',
        options: [{ id: 'ok', text: 'Jestem prawie gotów.' }]
      }
    }
  }
};

/**
 * Act V exclusive equipment set ("Rynsztunek Żeglarza z Jarnowa") and high-value island relics.
 */
export const CHAPTER5_BONUS_ITEMS: readonly ItemDef[] = [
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

export const CHAPTER5_SIDE_QUESTS: readonly QuestDef[] = [
  {
    id: 'zlecenie_jaskinia_szypra',
    name: 'Jaskinia Szypra (Zlecenie poboczne)',
    location: 'jaskinia_szypra',
    description:
      'W nadbrzeżnej grocie szabrownicy wraków przejęli skrytkę starego szypra. Oczyść grotę po XP, bursztynowy kompas i Buty Morskie z Jarnowa.',
    objectives: [
      {
        id: 'clear_jaskinia',
        text: 'Rozbij szabrowników w Jaskini Szypra i otwórz skrzynię',
        at: 'jaskinia_szypra'
      }
    ]
  },
  {
    id: 'zlecenie_rafy_wrakow',
    name: 'Rafy Wraków (Zlecenie poboczne)',
    location: 'rafy_wrakow',
    description:
      'Wśród rozbitych kadłubów na mieliźnie krążą słudzy Wiru. Pokonaj ich i zdobądź Pas Kapitana Floty oraz Czarną Perłę.',
    objectives: [
      {
        id: 'clear_rafy',
        text: 'Oczyść Rafy Wraków i przejmij kapitański kufer',
        at: 'rafy_wrakow'
      }
    ]
  },
  {
    id: 'zlecenie_bosman_wrakow',
    name: 'Król Szabrowników na Wrakach (Zlecenie)',
    location: 'wraki_floty',
    description:
      'Bosman Wraków zajął rozbitą flotyllę i blokuje szlak morski. Pokonaj go wśród Wraków Floty, aby odebrać wysoką nagrodę w Przystani.',
    objectives: [
      {
        id: 'clear_bosman',
        text: 'Pokonaj Bosmana Wraków na Wrakach Floty',
        at: 'wraki_floty'
      }
    ]
  }
];

function buildEnrichedHetmanDialogue(base: DialogueFileDef): DialogueFileDef {
  const namiot = base.nodes.namiot;
  if (!namiot || base.nodes.echo_cesarz_bunt) return base;
  const existingOptions = namiot.options ?? [];
  const bywajIdx = existingOptions.findIndex((o) => o.id === 'bywaj');
  const echoOptions = [
    {
      id: 'echo_cesarz_bunt',
      text: 'Z Ulfgrodu niosę wieść: dwór cesarski rozpadł się od środka.',
      goto: 'echo_cesarz_bunt',
      requires: { flag: 'cesarz_bunt' }
    },
    {
      id: 'echo_cesarz_zamach',
      text: 'Cesarz nie wyśle już żadnych rozkazów. Noc w stolicy zamknęła ten rozdział.',
      goto: 'echo_cesarz_zamach',
      requires: { flag: 'cesarz_zamach' }
    },
    {
      id: 'echo_cesarz_pekniecie',
      text: 'Pod pałacem cesarza pękła pieczęć — nawet stolica nie wie, komu służy.',
      goto: 'echo_cesarz_pekniecie',
      requires: { flag: 'cesarz_pekniecie' }
    }
  ];
  const mergedOptions =
    bywajIdx >= 0
      ? [
          ...existingOptions.slice(0, bywajIdx),
          ...echoOptions,
          ...existingOptions.slice(bywajIdx)
        ]
      : [...existingOptions, ...echoOptions];

  return {
    ...base,
    nodes: {
      ...base.nodes,
      namiot: {
        ...namiot,
        options: mergedOptions
      },
      echo_cesarz_bunt: {
        speaker: 'Hetman Skjeldomir',
        text: 'Skjeldomir przesuwa ołowianego żołnierzyka po mapie i stawia go poza granicą rzeki. „Bunt na dworze. Czyli ląd ma teraz własny pożar do gaszenia — dobrze, moi ludzie nie muszą umierać za cudzą koronę.”',
        actions: [{ setFlag: 'hetman_wie_o_cesarzu' }],
        options: [{ id: 'wroc', text: 'Wróćmy do spraw wyspy.', goto: 'namiot' }]
      },
      echo_cesarz_zamach: {
        speaker: 'Hetman Skjeldomir',
        text: 'Hetman patrzy na ciebie długo, zanim sięga po kielich z wodą. „Twarda ręka. Na wyspie szanujemy tych, co ucinają głowę wężowi zamiast bić w ogon — ale pamiętaj, że po pustym tronie zawsze idą sępy.”',
        actions: [{ setFlag: 'hetman_wie_o_cesarzu' }],
        options: [{ id: 'wroc', text: 'Wróćmy do spraw wyspy.', goto: 'namiot' }]
      },
      echo_cesarz_pekniecie: {
        speaker: 'Hetman Skjeldomir',
        text: '„Pęknięcie pod samym pałacem...” Skjeldomir marszczy brwi. „Więc to nie tylko nasza Łysa Skała. Jeśli nie zamkniesz tego na szczycie, za rok nie zostanie ani Jarnowo, ani Ulfgród.”',
        actions: [{ setFlag: 'hetman_wie_o_cesarzu' }],
        options: [{ id: 'wroc', text: 'Wróćmy do spraw wyspy.', goto: 'namiot' }]
      }
    }
  };
}

export function registerChapter5Data(data: OriginGameData): void {
  Object.assign(data.prologueDialogues, {
    ...CHAPTER5_DIALOGUES,
    hetman: buildEnrichedHetmanDialogue(CHAPTER5_DIALOGUES.hetman)
  });
  for (const item of CHAPTER5_BONUS_ITEMS) {
    if (!data.items.some((existing) => existing.id === item.id)) {
      data.items.push(item);
    }
  }
  for (const quest of CHAPTER5_SIDE_QUESTS) {
    if (!data.quests.some((existing) => existing.id === quest.id)) {
      data.quests.push(quest);
    }
  }
}
