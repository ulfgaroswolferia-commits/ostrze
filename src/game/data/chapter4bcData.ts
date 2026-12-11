import dlgCesarz from '../../../origin/data/dialogues/cesarz.json';
import dlgDostawaChleb from '../../../origin/data/dialogues/dostawa_chleb_dla_grabarza.json';
import dlgHjalmar from '../../../origin/data/dialogues/hjalmar.json';
import dlgKwatermistrzKoszar from '../../../origin/data/dialogues/kwatermistrz_koszar.json';
import dlgPelnomocnik from '../../../origin/data/dialogues/pelnomocnik.json';
import dlgPisarz from '../../../origin/data/dialogues/pisarz.json';
import dlgPrzekupka from '../../../origin/data/dialogues/przekupka.json';
import dlgCmentarzBezNazwisk from '../../../origin/data/dialogues/rozstrzygniecie_cmentarz_bez_nazwisk.json';
import dlgDlugPrzekupki from '../../../origin/data/dialogues/rozstrzygniecie_dlug_przekupki.json';
import dlgKtoPaliWZaulku from '../../../origin/data/dialogues/rozstrzygniecie_kto_pali_w_zaulku.json';
import dlgListDlaMarszalka from '../../../origin/data/dialogues/rozstrzygniecie_list_dla_marszalka.json';
import dlgPrzemytZPortu from '../../../origin/data/dialogues/rozstrzygniecie_przemyt_z_portu.json';
import dlgSmykIKlucz from '../../../origin/data/dialogues/rozstrzygniecie_smyk_i_klucz.json';
import dlgWinoDlaKoszar from '../../../origin/data/dialogues/rozstrzygniecie_wino_dla_koszar.json';
import dlgZaginionySkarbnik from '../../../origin/data/dialogues/rozstrzygniecie_zaginiony_skarbnik.json';
import dlgSiostraDomuCiszy from '../../../origin/data/dialogues/siostra_domu_ciszy.json';
import dlgSmyk from '../../../origin/data/dialogues/smyk.json';
import dlgSzulerzy from '../../../origin/data/dialogues/szulerzy.json';
import type { DialogueFileDef, ItemDef, OriginGameData, QuestDef } from './originTypes';

/**
 * Lazy-loaded Act IVb (Stolica — Ulfgród) & IVc (Loch pod pałacem) dialogue registry.
 */
export const CHAPTER4BC_DIALOGUES: Record<string, DialogueFileDef> = {
  hjalmar: dlgHjalmar as unknown as DialogueFileDef,
  pisarz: dlgPisarz as unknown as DialogueFileDef,
  smyk: dlgSmyk as unknown as DialogueFileDef,
  rozstrzygniecie_przemyt_z_portu: dlgPrzemytZPortu as unknown as DialogueFileDef,
  przekupka: dlgPrzekupka as unknown as DialogueFileDef,
  szulerzy: dlgSzulerzy as unknown as DialogueFileDef,
  rozstrzygniecie_dlug_przekupki: dlgDlugPrzekupki as unknown as DialogueFileDef,
  rozstrzygniecie_kto_pali_w_zaulku: dlgKtoPaliWZaulku as unknown as DialogueFileDef,
  siostra_domu_ciszy: dlgSiostraDomuCiszy as unknown as DialogueFileDef,
  rozstrzygniecie_zaginiony_skarbnik: dlgZaginionySkarbnik as unknown as DialogueFileDef,
  rozstrzygniecie_list_dla_marszalka: dlgListDlaMarszalka as unknown as DialogueFileDef,
  kwatermistrz_koszar: dlgKwatermistrzKoszar as unknown as DialogueFileDef,
  rozstrzygniecie_wino_dla_koszar: dlgWinoDlaKoszar as unknown as DialogueFileDef,
  rozstrzygniecie_cmentarz_bez_nazwisk: dlgCmentarzBezNazwisk as unknown as DialogueFileDef,
  dostawa_chleb_dla_grabarza: dlgDostawaChleb as unknown as DialogueFileDef,
  cesarz: dlgCesarz as unknown as DialogueFileDef,
  rozstrzygniecie_smyk_i_klucz: dlgSmykIKlucz as unknown as DialogueFileDef,
  pelnomocnik: dlgPelnomocnik as unknown as DialogueFileDef
};

/**
 * Act IVb exclusive equipment set ("Rynsztunek Cienia Ulfgrodu") and sellable capital relics.
 */
export const CHAPTER4BC_BONUS_ITEMS: readonly ItemDef[] = [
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
    slot: 'rekawice',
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
  }
];

export const CHAPTER4BC_SIDE_QUESTS: readonly QuestDef[] = [
  {
    id: 'zlecenie_piwnice_szklarzy',
    name: 'Piwnice Szklarzy (Zlecenie poboczne)',
    location: 'piwnice_szklarzy',
    description:
      'Pod Zaułkiem Szklarzy rzezimieszki i cesarscy węszyciele przejęli skład. Oczyść piwnice, aby zdobyć XP, pieczęć skarbnika oraz Rękawice Mistrza Szklarzy.',
    objectives: [
      {
        id: 'clear_piwnice',
        text: 'Rozbij szajkę w Piwnicach Szklarzy i otwórz kufer mistrza',
        at: 'piwnice_szklarzy'
      }
    ]
  },
  {
    id: 'zlecenie_komora_sluz',
    name: 'Komora Śluz (Zlecenie poboczne)',
    location: 'komora_sluz',
    description:
      'W głębi starych wodociągów kryją się upiory schodów i przemytniczy skarbiec. Oczyść komorę po Płaszcz ze Starych Wodociągów i srebrny kielich.',
    objectives: [
      {
        id: 'clear_sluz',
        text: 'Oczyść Komorę Śluz i przejmij skarbiec przemytników',
        at: 'komora_sluz'
      }
    ]
  }
];

export function registerChapter4bcData(data: OriginGameData): void {
  Object.assign(data.prologueDialogues, CHAPTER4BC_DIALOGUES);
  for (const item of CHAPTER4BC_BONUS_ITEMS) {
    if (!data.items.some((existing) => existing.id === item.id)) {
      data.items.push(item);
    }
  }
  for (const quest of CHAPTER4BC_SIDE_QUESTS) {
    if (!data.quests.some((existing) => existing.id === quest.id)) {
      data.quests.push(quest);
    }
  }
}
