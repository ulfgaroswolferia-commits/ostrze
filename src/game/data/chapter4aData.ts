import dlgDostawaButy from '../../../origin/data/dialogues/dostawa_buty_dla_wartownika.json';
import dlgGniewosz from '../../../origin/data/dialogues/gniewosz.json';
import dlgGniewoszPo from '../../../origin/data/dialogues/gniewosz_po.json';
import dlgKantyna from '../../../origin/data/dialogues/kantyna.json';
import dlgKapitan from '../../../origin/data/dialogues/kapitan.json';
import dlgMedyczka from '../../../origin/data/dialogues/medyczka.json';
import dlgMulCesarz from '../../../origin/data/dialogues/mul_cesarz.json';
import dlgMulCesarzPo from '../../../origin/data/dialogues/mul_cesarz_po.json';
import dlgDwochDezerterow from '../../../origin/data/dialogues/rozstrzygniecie_dwoch_dezerterow.json';
import dlgFurmanZBeczkami from '../../../origin/data/dialogues/rozstrzygniecie_furman_z_beczkami.json';
import dlgMostBezStraznika from '../../../origin/data/dialogues/rozstrzygniecie_most_bez_straznika.json';
import dlgRannychSieNieLiczy from '../../../origin/data/dialogues/rozstrzygniecie_rannych_sie_nie_liczy.json';
import dlgStudniaPodSkjeldowem from '../../../origin/data/dialogues/rozstrzygniecie_studnia_pod_skjeldowem.json';
import dlgZoldDlaGarnizonu from '../../../origin/data/dialogues/rozstrzygniecie_zold_dla_garnizonu.json';
import dlgSetnikHauk from '../../../origin/data/dialogues/setnik_hauk.json';
import dlgSetnikHaukPo from '../../../origin/data/dialogues/setnik_hauk_po.json';
import dlgUlepszeniaPolowa from '../../../origin/data/dialogues/ulepszenia_polowa.json';
import dlgWozSzulera from '../../../origin/data/dialogues/woz_szulera.json';
import dlgWozSzuleraPo from '../../../origin/data/dialogues/woz_szulera_po.json';
import type { DialogueFileDef, ItemDef, OriginGameData, QuestDef } from './originTypes';

/**
 * Lazy-loaded Act IVa (Front / Obóz na Wroniej Górze) dialogue registry wrapping all 19 canonical origin dialogues.
 */
export const CHAPTER4A_DIALOGUES: Record<string, DialogueFileDef> = {
  kapitan: dlgKapitan as unknown as DialogueFileDef,
  kantyna: dlgKantyna as unknown as DialogueFileDef,
  medyczka: dlgMedyczka as unknown as DialogueFileDef,
  ulepszenia_polowa: dlgUlepszeniaPolowa as unknown as DialogueFileDef,
  rozstrzygniecie_most_bez_straznika: dlgMostBezStraznika as unknown as DialogueFileDef,
  rozstrzygniecie_furman_z_beczkami: dlgFurmanZBeczkami as unknown as DialogueFileDef,
  dostawa_buty_dla_wartownika: dlgDostawaButy as unknown as DialogueFileDef,
  rozstrzygniecie_rannych_sie_nie_liczy: dlgRannychSieNieLiczy as unknown as DialogueFileDef,
  woz_szulera: dlgWozSzulera as unknown as DialogueFileDef,
  woz_szulera_po: dlgWozSzuleraPo as unknown as DialogueFileDef,
  rozstrzygniecie_studnia_pod_skjeldowem: dlgStudniaPodSkjeldowem as unknown as DialogueFileDef,
  mul_cesarz: dlgMulCesarz as unknown as DialogueFileDef,
  mul_cesarz_po: dlgMulCesarzPo as unknown as DialogueFileDef,
  rozstrzygniecie_zold_dla_garnizonu: dlgZoldDlaGarnizonu as unknown as DialogueFileDef,
  rozstrzygniecie_dwoch_dezerterow: dlgDwochDezerterow as unknown as DialogueFileDef,
  setnik_hauk: dlgSetnikHauk as unknown as DialogueFileDef,
  setnik_hauk_po: dlgSetnikHaukPo as unknown as DialogueFileDef,
  gniewosz: dlgGniewosz as unknown as DialogueFileDef,
  gniewosz_po: dlgGniewoszPo as unknown as DialogueFileDef,
  tomasz_na_froncie: {
    id: 'tomasz_na_froncie',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Tomasz (Wędrowiec ze Szklanego Wzgórza)',
        text: '„A jednak dotarłeś nad Szarą! Hieronim kazał przekazać, że im bliżej frontu, tym więcej broni wykutej z gwiezdnych odłamków. Na Polu Bitwy wciąż leżą ranni obu stron, a w Ruinach Fortu okopał się stary kapitan garnizonu.”',
        options: [
          {
            id: 'supply',
            text: 'Masz jakieś wieści o Setniku Hauku?',
            requires: { notFlag: 'dlg_reward_tomasz_front' },
            goto: 'hauk'
          },
          { id: 'bye', text: 'Dobrze cię znów widzieć, Tomaszu.' }
        ]
      },
      hauk: {
        speaker: 'Tomasz (Wędrowiec ze Szklanego Wzgórza)',
        text: '„Hauk trzyma strzelców za barykadami. Odpal beczkę z prochem, zanim wyjdziesz na otwarty ogień — dym oślepi ich rusznice na dwie tury. Trzymaj te bandaże na drogę.”',
        actions: [{ setFlag: 'dlg_reward_tomasz_front' }, { giveXp: 35 }, { giveItem: { id: 'opatrunek', qty: 2 } }],
        options: [{ text: 'Dzięki, przydadzą się.' }]
      }
    }
  },
  stary_zolnierz_na_froncie: {
    id: 'stary_zolnierz_na_froncie',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Stary Żołnierz (Weteran ze Strażnicy)',
        text: '„Zeszedłem ze wzgórz, bo w tej dolinie pachnie końcem wojny. Jeśli pójdziesz do Skjeldowa, zajrzyj do studni i piwniczki pod pogorzeliskiem — ludzie zostawili tam leki, zanim uciekli przed maruderami.”',
        options: [
          {
            id: 'advice',
            text: 'Jak rozbić cesarski fort?',
            requires: { notFlag: 'dlg_reward_stary_zolnierz_front' },
            goto: 'fort'
          },
          { id: 'bye', text: 'Uważaj na siebie, weteranie.' }
        ]
      },
      fort: {
        speaker: 'Stary Żołnierz (Weteran ze Strażnicy)',
        text: '„Kapitan Fortu nie ustąpi bez walki. Najpierw wykończ kusznika, a gdy Kapitan wejdzie w gardę, złam ją ciężkim uderzeniem. Powodzenia!”',
        actions: [{ setFlag: 'dlg_reward_stary_zolnierz_front' }, { giveXp: 30 }, { addVar: { wola: 1 } }],
        options: [{ text: 'Zapamiętam.' }]
      }
    }
  },
  stary_dozorca: {
    id: 'stary_dozorca',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Stary Dozorca spod Wzgórza',
        text: 'Przygarbiony grabarz opiera się o łopatę. „Wieszają tu dezerterów z obu stron, a w nocy przylatują kruki i szabrownicy. Pod korzeniami starego dębu ktoś zakopał sygnet chorążego — jeśli przepędzisz rabusiów, zabierz go, nim wpadnie w złe ręce.”',
        options: [
          {
            id: 'respect',
            text: 'Pomóż mu zabezpieczyć prowizoryczne krzyże (+Wola)',
            requires: { notFlag: 'dlg_reward_stary_dozorca' },
            goto: 'helped'
          },
          { id: 'bye', text: 'Rozejrzę się po wzgórzu.' }
        ]
      },
      helped: {
        speaker: 'Stary Dozorca spod Wzgórza',
        text: 'Dozorca kiwa głową z wdzięcznością. „Mało tu już ludzi, którzy pamiętają o zmarłych. Niech cię stal nie zawiedzie nad rzeką.”',
        actions: [{ setFlag: 'dlg_reward_stary_dozorca' }, { addVar: { wola: 1 } }, { giveXp: 35 }],
        options: [{ text: 'Bywaj w pokoju.' }]
      }
    }
  }
};

/**
 * Act IVa exclusive equipment set pieces ("Rynsztunek Weterana Frontu")
 * and valuable war trophies awarded in optional Front side-quest mini-locations.
 */
export const CHAPTER4A_BONUS_ITEMS: readonly ItemDef[] = [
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
    slot: 'zbroja',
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
  }
];

export const CHAPTER4A_SIDE_QUESTS: readonly QuestDef[] = [
  {
    id: 'zlecenie_okopy_saperow',
    name: 'Okopy Saperów (Zlecenie poboczne)',
    location: 'okopy_saperow',
    description:
      'Jarnowscy strzelcy zajęli stare okopy z zapasem prochu. Oczyść linię okopów, aby zdobyć XP, cenny proch i Płaszcz Saperów Frontu.',
    objectives: [
      {
        id: 'clear_okopy',
        text: 'Rozbij strzelców w Okopach Saperów i przejmij skrzynię saperską',
        at: 'okopy_saperow'
      }
    ]
  },
  {
    id: 'zlecenie_kurhan_chorazego',
    name: 'Kurhan Chorążego (Zlecenie poboczne)',
    location: 'kurhan_chorazego',
    description:
      'Szabrownicy plądrują mogiłę poległego chorążego. Przepędź ich i odzyskaj Napierśnik Chorążego oraz srebrny sygnet.',
    objectives: [
      {
        id: 'clear_kurhan',
        text: 'Oczyść Kurhan Chorążego i zabezpiecz relikwiarz pułkowy',
        at: 'kurhan_chorazego'
      }
    ]
  },
  {
    id: 'zlecenie_skjeldowo_maruderzy',
    name: 'Oczyszczenie Skjeldowa (Zlecenie frontowe)',
    location: 'spalona_wies',
    description:
      'Maruderzy wrócili na pogorzelisko Skjeldowa i odcinają dostęp do studni. Rozbij napastników i zabezpiecz wieś.',
    objectives: [
      {
        id: 'clear_skjeldowo',
        text: 'Pokonaj maruderów w spalonym Skjeldowie',
        at: 'spalona_wies'
      }
    ]
  }
];

export function registerChapter4aData(data: OriginGameData): void {
  Object.assign(data.prologueDialogues, CHAPTER4A_DIALOGUES);
  for (const item of CHAPTER4A_BONUS_ITEMS) {
    if (!data.items.some((existing) => existing.id === item.id)) {
      data.items.push(item);
    }
  }
  for (const quest of CHAPTER4A_SIDE_QUESTS) {
    if (!data.quests.some((existing) => existing.id === quest.id)) {
      data.quests.push(quest);
    }
  }
}
