import dlgBrygida from '../../../origin/data/dialogues/brygida.json';
import dlgDostawaNotatnik from '../../../origin/data/dialogues/dostawa_notatnik_ucznia.json';
import dlgDostawaOdlamki from '../../../origin/data/dialogues/dostawa_odlamki_dla_zbieracza.json';
import dlgDostawaZwoj from '../../../origin/data/dialogues/dostawa_zwoj_dla_pustelnika.json';
import dlgHieronim from '../../../origin/data/dialogues/hieronim.json';
import dlgMenhir from '../../../origin/data/dialogues/menhir.json';
import dlgMoralSzept from '../../../origin/data/dialogues/moral_szept_ze_szkla.json';
import dlgOstrzeZNieba from '../../../origin/data/dialogues/ostrze_z_nieba.json';
import dlgPanelWraku from '../../../origin/data/dialogues/panel_wraku.json';
import dlgPelnomocnik from '../../../origin/data/dialogues/pelnomocnik.json';
import dlgStaryZolnierz from '../../../origin/data/dialogues/stary_zolnierz.json';
import dlgSzklo from '../../../origin/data/dialogues/szklo.json';
import dlgSzkloPamieta from '../../../origin/data/dialogues/szklo_pamieta.json';
import dlgTomasz from '../../../origin/data/dialogues/tomasz.json';
import dlgUlepszeniaBrygida from '../../../origin/data/dialogues/ulepszenia_brygida.json';
import dlgZaginionyZwiadowca from '../../../origin/data/dialogues/zaginiony_zwiadowca.json';
import dlgZnalSzklanyZagon from '../../../origin/data/dialogues/znal_szklany_zagon.json';
import type { DialogueFileDef, ItemDef, OriginGameData, QuestDef } from './originTypes';

/**
 * Lazy-loaded Act III (Gwiazdy / Obserwatorium) dialogue registry wrapping origin/data/dialogues/*.json.
 */
export const CHAPTER3_DIALOGUES: Record<string, DialogueFileDef> = {
  hieronim: dlgHieronim as unknown as DialogueFileDef,
  brygida: dlgBrygida as unknown as DialogueFileDef,
  tomasz: dlgTomasz as unknown as DialogueFileDef,
  dostawa_notatnik_ucznia: dlgDostawaNotatnik as unknown as DialogueFileDef,
  ulepszenia_brygida: dlgUlepszeniaBrygida as unknown as DialogueFileDef,
  szklo: dlgSzklo as unknown as DialogueFileDef,
  dostawa_odlamki_dla_zbieracza: dlgDostawaOdlamki as unknown as DialogueFileDef,
  dostawa_zwoj_dla_pustelnika: dlgDostawaZwoj as unknown as DialogueFileDef,
  menhir: dlgMenhir as unknown as DialogueFileDef,
  panel_wraku: dlgPanelWraku as unknown as DialogueFileDef,
  zaginiony_zwiadowca: dlgZaginionyZwiadowca as unknown as DialogueFileDef,
  stary_zolnierz: dlgStaryZolnierz as unknown as DialogueFileDef,
  pelnomocnik: dlgPelnomocnik as unknown as DialogueFileDef,
  szklo_pamieta: dlgSzkloPamieta as unknown as DialogueFileDef,
  znal_szklany_zagon: dlgZnalSzklanyZagon as unknown as DialogueFileDef,
  moral_szept_ze_szkla: dlgMoralSzept as unknown as DialogueFileDef,
  ostrze_z_nieba: dlgOstrzeZNieba as unknown as DialogueFileDef,
  wartownik_obs: {
    id: 'wartownik_obs',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Wartownik przy Bramie Obserwatorium',
        text: '„Wzgórze wygląda spokojnie, ale po zmroku szkło zaczyna dzwonić. Maruderzy kręcą się pod Ostatnią Strażnicą, a w Szczelinie Odłamków nikt nie wyszedł cało bez pełnej gardy.”',
        options: [
          {
            id: 'tips',
            text: 'Jak walczyć ze szklanymi strażnikami?',
            requires: { notFlag: 'dlg_reward_wartownik_obs' },
            goto: 'tips'
          },
          { id: 'bye', text: 'Będę czujny. Bywaj.' }
        ]
      },
      tips: {
        speaker: 'Wartownik przy Bramie Obserwatorium',
        text: '„Dotknij aktywnego kryształu rezonansu przed starciem — fale przechodzą przez stal i dają ci przewagę w pierwszej turze. A jak wrócisz z łupem, zajrzyj do wędrownego alchemika przy murze.”',
        actions: [{ setFlag: 'dlg_reward_wartownik_obs' }, { giveXp: 15 }],
        options: [{ text: 'Zapamiętam. Dzięki.' }]
      }
    }
  },
  pomocnik_latarnia: {
    id: 'pomocnik_latarnia',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Pomocnik z Latarnią (i Kot Kometa)',
        text: 'Młody czeladnik dolewa oliwy do mosiężnej latarni, a u jego nóg mruczy czarny kot z białą plamą na czole. „To Kometa — zawsze siada przodem do Krateru, kiedy rdzeń się budzi. Jeśli szukasz notatek Hieronima, wejdź do Wieży Obserwacyjnej.”',
        options: [
          {
            id: 'pet',
            text: 'Pogłaszcz Kota Kometę',
            requires: { notFlag: 'dlg_reward_pomocnik_latarnia' },
            goto: 'pet'
          },
          { id: 'bye', text: 'Trzymaj ogień wysoko.' }
        ]
      },
      pet: {
        speaker: 'Pomocnik z Latarnią (i Kot Kometa)',
        text: 'Kometa mruczy głęboko i ociera się o twój but. Czujesz dziwny spokój wobec szumu Szklanych Wzgórz (+1 Wola).',
        actions: [{ setFlag: 'dlg_reward_pomocnik_latarnia' }, { addVar: { wola: 1 } }, { giveXp: 20 }],
        options: [{ text: 'Dobry kocur. Ruszam dalej.' }]
      }
    }
  },
  stara_kamieniarka: {
    id: 'stara_kamieniarka',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Stara Kamieniarka z Kręgu',
        text: 'Siwowłosa kobieta przesuwa dłonią po wyrytych runach menhiru. „Te kamienie stały tu, zanim spadła pierwsza gwiazda. Pod głównym głazem jest nisza — kto rozumie stare znaki, ten znajdzie pas runiczny.”',
        options: [
          {
            id: 'ask',
            text: 'Co pamiętają te kamienie?',
            requires: { notFlag: 'dlg_reward_stara_kamieniarka' },
            check: { skill: 'wiedza_tajemna', difficulty: 28, retry: false },
            success: 'lore',
            failure: 'simple'
          },
          { id: 'bye', text: 'Dziękuję za wskazówkę.' }
        ]
      },
      lore: {
        speaker: 'Stara Kamieniarka z Kręgu',
        text: '„Widzę, że słuchasz uważnie. Menhiry były kotwicą przeciw Wirowi — dawni ludzie stawiali je, by niebo nie rozdarło się do końca.”',
        actions: [{ setFlag: 'dlg_reward_stara_kamieniarka' }, { giveXp: 40 }, { addVar: { wola: 1 } }],
        options: [{ text: 'Zapiszę to w pamięci.' }]
      },
      simple: {
        speaker: 'Stara Kamieniarka z Kręgu',
        text: '„Kamień mówi tylko do tych, którzy mają cierpliwość. Zbadaj główny ołtarz i kapliczkę na północy.”',
        actions: [{ setFlag: 'dlg_reward_stara_kamieniarka' }, { giveXp: 15 }],
        options: [{ text: 'Zbadam krąg.' }]
      }
    }
  },
  zlomiarz_wrak: {
    id: 'zlomiarz_wrak',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Złomiarz spod Wraku',
        text: 'Przy wejściu do rozbitego kadłuba kuca człowiek z workiem miedzianych drutów. „Nie podchodź do panelu bez rozbrojenia strażników progu! A jak zajrzysz w północny luk, znajdziesz soczewkę, której sam nie umiałem otworzyć.”',
        options: [
          {
            id: 'trade_info',
            text: 'Masz jakieś zapasowe kawałki stali?',
            requires: { notFlag: 'dlg_reward_zlomiarz_wrak' },
            goto: 'give_scrap'
          },
          { id: 'bye', text: 'Uważaj na siebie.' }
        ]
      },
      give_scrap: {
        speaker: 'Złomiarz spod Wraku',
        text: '„Weź dwie sztabki złomu — w Obserwatorium Brygida przekuje ci z tego coś porządnego. Byleś oczyścił wrak z tych żelaznych widm.”',
        actions: [{ setFlag: 'dlg_reward_zlomiarz_wrak' }, { giveItem: { id: 'zlom_stalowy', qty: 2 } }, { giveXp: 20 }],
        options: [{ text: 'Dzięki, przyda się.' }]
      }
    }
  },
  niemowa_zapadlisko: {
    id: 'niemowa_zapadlisko',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Niemowa z Zapadliska',
        text: 'Człowiek w szarym płaszczu przykłada palec do ust i wskazuje najpierw na gęstą mgłę, potem na leżący przy pniu szkielet zwiadowcy. Na dłoni ma narysowany kredą znak kryształu.',
        options: [
          {
            id: 'nod',
            text: 'Skinąć głową i podać mu garść sucharów',
            requires: { notFlag: 'dlg_reward_niemowa_zapadlisko' },
            goto: 'gift'
          },
          { id: 'bye', text: 'Odejść w ciszy.' }
        ]
      },
      gift: {
        speaker: 'Niemowa z Zapadliska',
        text: 'Niemowa przyjmuje jedzenie, kłania się nisko i wciska ci w dłoń chłodny odłamek z krateru — najwyraźniej chciał cię ostrzec przed Szeptaczami.',
        actions: [{ setFlag: 'dlg_reward_niemowa_zapadlisko' }, { giveXp: 35 }, { giveMoney: 18 }, { addVar: { wola: 1 } }],
        options: [{ text: 'Ruszaj ostrożnie w mgłę.' }]
      }
    }
  },
  wartownik_straznica: {
    id: 'wartownik_straznica',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Wartownik na Murze Strażnicy',
        text: '„Maruderzy podeszli pod samą palisadę od wschodu! Stary Żołnierz nie chce zostawić wieży, ale jeśli ich przepędzisz, oddamy ci zapas srebra z kasy garnizonu. A w pęknięciu muru za basztą leży stary sygnet dowódcy.”',
        options: [{ id: 'ok', text: 'Zajmę się maruderami.' }]
      }
    }
  },
  astronom_gwidon: {
    id: 'astronom_gwidon',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Astronom Gwidon',
        text: 'Uczony z mosiężną lunetą siedzi na krawędzi skarpy nad rozbitą łodzią. „Niesamowite! Ten kadłub spadł pod kątem trzydziestu stopni prosto od strony Łysej Skały. Zajrzyj do włazu komory — tam wciąż biją zapisy lotu!”',
        options: [
          {
            id: 'discuss',
            text: 'Porównaj jego zapiski z obserwacjami Hieronima',
            requires: { notFlag: 'dlg_reward_astronom_gwidon' },
            check: { skill: 'wiedza_tajemna', difficulty: 30, retry: false },
            success: 'insight',
            failure: 'basic'
          },
          { id: 'bye', text: 'Zbadam wrak łodzi.' }
        ]
      },
      insight: {
        speaker: 'Astronom Gwidon',
        text: '„Genialne! Twoje wyliczenia łączą Krater z Wirem na wyspie Jarnowo. Weź te 30 groszy za pomoc badawczą — Hieronim musi to zobaczyć!”',
        actions: [{ setFlag: 'dlg_reward_astronom_gwidon' }, { giveMoney: 30 }, { giveXp: 45 }],
        options: [{ text: 'Powodzenia w badaniach, Gwidonie.' }]
      },
      basic: {
        speaker: 'Astronom Gwidon',
        text: '„Uważaj na strażników przy kadłubie — budzą się, gdy ktoś dotyka rdzenia.”',
        actions: [{ setFlag: 'dlg_reward_astronom_gwidon' }, { giveXp: 15 }],
        options: [{ text: 'Będę uważał.' }]
      }
    }
  },
  kustosz_jaromir: {
    id: 'kustosz_jaromir',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Kustosz Jaromir',
        text: 'W sieni przed salą rdzenia stoi stary kronikarz z zakrwawionym bandażem na skroni. „Pełnomocnik Rdzenia przejął główną komnatę. Zanim ruszysz na niego, dotknij kryształów rezonansu po bokach sali — i nie zapomnij po walce odczytać Archiwum na głównym rdzeniu.”',
        options: [
          {
            id: 'heal',
            text: 'Popraw mu opatrunek przed wejściem do sali',
            requires: { notFlag: 'dlg_reward_kustosz_jaromir' },
            check: { skill: 'medycyna', difficulty: 30, retry: false },
            success: 'healed',
            failure: 'bye_node'
          },
          { id: 'bye', text: 'Idę na Pełnomocnika.' }
        ]
      },
      healed: {
        speaker: 'Kustosz Jaromir',
        text: '„Dziękuję, wędrowcze. Weź tę fiolkę i pamiętaj: kiedy Pełnomocnik wejdzie w drugą fazę, garda i ogłuszenie ratują życie.”',
        actions: [{ setFlag: 'dlg_reward_kustosz_jaromir' }, { giveXp: 40 }, { giveMoney: 25 }, { addVar: { wola: 1 } }],
        options: [{ text: 'Zaraz z tym skończę.' }]
      },
      bye_node: {
        speaker: 'Kustosz Jaromir',
        text: '„Bądź ostrożny — rdzeń wzmacnia jego ciosy.”',
        actions: [{ setFlag: 'dlg_reward_kustosz_jaromir' }, { giveXp: 15 }],
        options: [{ text: 'Ruszam.' }]
      }
    }
  }
};

/**
 * Act III exclusive equipment set pieces ("Rynsztunek Gwiezdnego Obserwatora")
 * and high-value sellable relics awarded in optional side-quest mini-locations.
 */
export const CHAPTER3_BONUS_ITEMS: readonly ItemDef[] = [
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
    slot: 'rekawice',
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
  }
];

export const CHAPTER3_SIDE_QUESTS: readonly QuestDef[] = [
  {
    id: 'zlecenie_szczelina_odlamkow',
    name: 'Szczelina Odłamków (Zlecenie poboczne)',
    location: 'szczelina_odlamkow',
    description:
      'W rozpadlinie pod Polem Szkła zagnieździli się szklani strażnicy. Oczyść szczelinę, by zdobyć doświadczenie, odłamki na sprzedaż oraz Rękawice ze Szklanego Splatu.',
    objectives: [
      {
        id: 'clear_szczelina',
        text: 'Pokonaj strażników w Szczelinie Odłamków i zabezpiecz skrytkę',
        at: 'szczelina_odlamkow'
      }
    ]
  },
  {
    id: 'zlecenie_krypta_astrolabium',
    name: 'Krypta Astrolabium (Zlecenie poboczne)',
    location: 'krypta_astrolabium',
    description:
      'Pod dawnym kręgiem obserwacyjnym ukryto komorę Bractwa Astrolabium. Pokonaj kustoszów i odzyskaj Hełm Bractwa Astrolabium oraz cenną soczewkę.',
    objectives: [
      {
        id: 'clear_krypta',
        text: 'Oczyść Kryptę Astrolabium i zdobądź relikty setu Obserwatora',
        at: 'krypta_astrolabium'
      }
    ]
  },
  {
    id: 'zlecenie_maruderzy_straznicy',
    name: 'Maruderzy pod Ostatnią Strażnicą (Zlecenie)',
    location: 'ostatnia_strazica',
    description:
      'Banda maruderów podeszła pod palisadę Ostatniej Strażnicy. Rozbij napastników, aby zabezpieczyć górską grań i odebrać żołd garnizonu.',
    objectives: [
      {
        id: 'clear_maruderzy_os',
        text: 'Pokonaj maruderów pod Ostatnią Strażnicą',
        at: 'ostatnia_strazica'
      }
    ]
  }
];

export function registerChapter3Data(data: OriginGameData): void {
  Object.assign(data.prologueDialogues, CHAPTER3_DIALOGUES);
  for (const item of CHAPTER3_BONUS_ITEMS) {
    if (!data.items.some((existing) => existing.id === item.id)) {
      data.items.push(item);
    }
  }
  for (const quest of CHAPTER3_SIDE_QUESTS) {
    if (!data.quests.some((existing) => existing.id === quest.id)) {
      data.quests.push(quest);
    }
  }
}
