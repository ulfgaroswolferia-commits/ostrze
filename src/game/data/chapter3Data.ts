import dlgBrygida from '../../../origin/data/dialogues/brygida.json';
import dlgDostawaNotatnik from '../../../origin/data/dialogues/dostawa_notatnik_ucznia.json';
import dlgDostawaOdlamki from '../../../origin/data/dialogues/dostawa_odlamki_dla_zbieracza.json';
import dlgDostawaZwoj from '../../../origin/data/dialogues/dostawa_zwoj_dla_pustelnika.json';
import dlgHieronim from '../../../origin/data/dialogues/hieronim.json';
import dlgMenhir from '../../../origin/data/dialogues/menhir.json';
import dlgMoralSzept from '../../../origin/data/dialogues/moral_szept_ze_szkla.json';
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
  moral_szept_ze_szkla: dlgMoralSzept as unknown as DialogueFileDef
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
