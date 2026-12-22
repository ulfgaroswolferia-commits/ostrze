import type { OriginGameData, OstrzeGameState } from '../data/originTypes';
import { evaluateAchievements } from './achievements';
import { clockOf } from './time';

export type CampaignEndingKind = 'swiety_spokoj' | 'cisza_po_wirze';

export interface EpilogueSlide {
  id: string;
  eyebrow: string;
  title: string;
  icon: string;
  paragraphs: string[];
  portraitId?: string;
}

export interface CampaignFinaleSummary {
  endingKind: CampaignEndingKind;
  endingTitle: string;
  slides: EpilogueSlide[];
  stats: {
    heroName: string;
    classLabel: string;
    level: number;
    xp: number;
    money: number;
    days: number;
    wola: number;
    dlug: number;
    visitedLocations: number;
    defeatedBosses: number;
    totalBosses: number;
    unlockedAchievements: number;
    totalAchievements: number;
  };
}

const CAMPAIGN_BOSS_FLAG_GROUPS: readonly (readonly string[])[] = [
  ['basior_pokonany', 'stary_trakt_wilki_pokonane', 'nora_wykonana'],
  ['herszt_pokonany', 'bor_maruderzy_pokonani'],
  ['bagna_utopce_pokonane'],
  ['wzgorze_oblawa_pokonana', 'oblawa_pokonana'],
  ['stara_kopalnia_oczyszczona'],
  ['akt3b_koniec'],
  ['akt4a_koniec'],
  ['niespiacy_pokonany'],
  ['straznik_szkla_pokonany'],
  ['istota_zginela']
];

function getStoryText(data: OriginGameData, id: string, fallback: string): string {
  const scene = data.story.scenes.find((s) => s.id === id);
  return typeof scene?.text === 'string' && scene.text.trim().length > 0 ? scene.text.trim() : fallback;
}

/**
 * Resolves the canonical Act VI Epilogue slide deck directly from campaign flags,
 * moral axes (`wola` vs `dlug`), and `origin/data/story.json` prose.
 */
export function resolveCampaignEpilogue(
  state: OstrzeGameState,
  data: OriginGameData,
  overrideEnding?: CampaignEndingKind
): CampaignFinaleSummary {
  const wola = state.vars.wola ?? 0;
  const dlug = state.vars.dlug ?? 0;
  const endingKind: CampaignEndingKind =
    overrideEnding ??
    (state.flags.akt6_wybor_cisza || state.flags.istota_uciekla
      ? 'cisza_po_wirze'
      : state.flags.istota_zginela || wola >= dlug
        ? 'swiety_spokoj'
        : 'cisza_po_wirze');

  const slides: EpilogueSlide[] = [];

  // Slide 1: End of the War (Hetman, Powder Arsenal, Island Forges)
  const warParagraphs: string[] = [
    getStoryText(
      data,
      'akt6_wojna_wstep',
      'Rusznice przestają się odzywać po kolei, jak psy, kiedy wiatr zmienia kierunek. Do Przystani dociera wieść, że Istota nie podtrzymuje już wojny.'
    )
  ];
  if (state.flags.epilog_proch_u || state.flags.jarnowo_proch_ukryty) {
    warParagraphs.push(
      getStoryText(
        data,
        'akt6_wojna_proch_u',
        'Gdzieś w wydmach leżą cztery beczki prochu, o których wie tylko szyper i ty.'
      )
    );
  } else if (state.flags.epilog_proch_k || state.flags.jarnowo_proch_kapitan) {
    warParagraphs.push(
      getStoryText(
        data,
        'akt6_wojna_proch_k',
        'Arsenał Przystani wydaje ostatnie beczki bez entuzjazmu i bez pytań.'
      )
    );
  } else {
    warParagraphs.push(
      getStoryText(
        data,
        'akt6_wojna_proch_z',
        'W arsenale brakuje prochu na ostatnie salwy, więc ostatnie strzały są ciche.'
      )
    );
  }
  if (state.flags.epilog_kuznia_b || state.flags.jarnowo_kuznia_sabotaz) {
    warParagraphs.push(
      getStoryText(
        data,
        'akt6_wojna_kuznia_b',
        'Co dziesiąta rusznica z kuźni Ragnara rozerwała się w rękach strzelca.'
      )
    );
  } else {
    warParagraphs.push(
      getStoryText(
        data,
        'akt6_wojna_kuznia_s',
        'W kuźniach wyspiarzy milczą młoty. Ostatnie rusznice nigdy nie opuściły warsztatów.'
      )
    );
  }
  slides.push({
    id: 'slide_wojna',
    eyebrow: 'Epilog I · Koniec Wojny',
    title: 'Cisza nad rzeką Szarą i Przystanią Jarnowo',
    icon: '⚔️',
    paragraphs: warParagraphs
  });

  // Slide 2: Fate of the Emperor (from Act IVc Loch)
  const emperorId = state.flags.cesarz_bunt
    ? 'akt6_epilog_cesarz_bunt'
    : state.flags.cesarz_zamach
      ? 'akt6_epilog_cesarz_zamach'
      : 'akt6_epilog_cesarz_pekniecie';
  const emperorParagraphs: string[] = [
    getStoryText(
      data,
      emperorId,
      'O cesarzu mówi się w karczmach coraz rzadziej. Ci, którzy pamiętają noc w stolicy, nie dopowiadają końca.'
    )
  ];
  if (state.flags.wojna_ranni_wszyscy) {
    emperorParagraphs.push(
      getStoryText(
        data,
        'akt6_epilog_ranni',
        'Dobromiła wciąż zszywa jarnowskich i cesarskich pod jednym dachem i nikogo nie pyta o barwy.'
      )
    );
  }
  if (state.flags.wojna_most_zerwany) {
    emperorParagraphs.push(
      getStoryText(
        data,
        'akt6_epilog_most',
        'Zerwany most na Szarej odbudowano z desek po rozbitych łodziach — znów ciągną nim wozy kupieckie.'
      )
    );
  } else if (state.flags.przeprawa_oczyszczona) {
    emperorParagraphs.push(
      'Ocalony most na Szarej znów niesie wozy kupieckie — pierwszy raz od dwóch zim bez zbrojnej eskorty.'
    );
  }
  if (state.flags.wojna_studnia_zatruta) {
    emperorParagraphs.push(
      getStoryText(
        data,
        'akt6_epilog_studnia',
        'Studnia pod Skjeldowem pozostała zatruta, a w okolicy mówi się o niej szeptem.'
      )
    );
  } else if (state.flags.wojna_studnia_czysta || state.flags.studnia_oczyszczona) {
    emperorParagraphs.push(
      'Woda w studni pod Skjeldowem znów jest czysta, choć starzy wciąż rzucają na dno szczyptę soli na szczęście.'
    );
  }
  slides.push({
    id: 'slide_cesarz',
    eyebrow: 'Epilog II · Los Cesarstwa i Pogranicza',
    title: 'Echa z Ulfgrodu i rzeki Szarej',
    icon: '👑',
    paragraphs: emperorParagraphs
  });

  // Slide 3: Letters from Companions & Allies
  const letters: string[] = [
    getStoryText(
      data,
      'akt6_epilog_list_wedrowcy',
      'Z Głuszca przychodzi list podpisany kilkoma rękami. Karczma ma nowy dach, a przy ogniu wciąż czeka ława dla ciebie.'
    )
  ];
  if (state.flags.sojusz_dezerter) {
    letters.push(
      getStoryText(
        data,
        'akt6_epilog_list_tomasz',
        'Tomasz pisze krótko, równym pismem starego żołnierza: „Drogi znów są przejezdne. Gdybyś kiedyś wracał na Pogórze, pamiętaj, gdzie wisi mój płaszcz.”'
      )
    );
  }
  if (state.flags.sojusz_astrolog) {
    letters.push(
      getStoryText(
        data,
        'akt6_epilog_list_astrolog',
        'Hieronim pisze długo i niewyraźnie o tym, co udało mu się odczytać z odłamków. Brygida dopisuje na marginesie: „Nie czytaj jego listów od razu, bo nie skończysz do wiosny.”'
      )
    );
  }
  letters.push(
    getStoryText(
      data,
      'akt6_epilog_list_straznik',
      'Stary żołnierz z Ostatniej Strażnicy przysyła wiadomość w trzech słowach: „Strażnica stoi. Wróć.”'
    ),
    getStoryText(
      data,
      'akt6_epilog_list_smyk',
      'Smyk przysyła kartkę z jednym zdaniem napisanym lewą ręką: „Pałac zamknęli, ale ja znam inne drzwi.” Pod spodem narysował ślimaka.'
    )
  );
  slides.push({
    id: 'slide_listy',
    eyebrow: 'Epilog III · Listy ze Szlaku',
    title: 'Wieści od tych, którzy zostali za tobą',
    icon: '📜',
    portraitId: 'portret_hieronim',
    paragraphs: letters
  });

  // Slide 4: Star-Metal Weapon, Truth, Black Glass & Moral Axis (Wola / Dług)
  const weaponId = state.flags.bron_gwiazd_wykuta
    ? 'akt6_epilog_ostrze_w'
    : 'akt6_epilog_ostrze_z';
  const doorId = state.flags.istota_zginela ? 'akt6_pods_zginela' : 'akt6_pods_uciekla';
  const legacyParagraphs: string[] = [
    getStoryText(
      data,
      weaponId,
      'Broń z gwiezdnego metalu wisi nad kominkiem przydrożnej karczmy. Gdy ktoś pyta, co to jest, mówisz, że rodzinna pamiątka.'
    ),
    getStoryText(
      data,
      doorId,
      'Zamknąłeś drzwi, które ktoś zostawił otwarte, i nikt już przez nie nie przejdzie.'
    )
  ];
  if (state.flags.prawda_ujawniona || state.flags.hieronim_notatki || state.flags.akt3b_koniec) {
    legacyParagraphs.push(
      getStoryText(
        data,
        'akt6_epilog_prawda',
        'Prawda o tym, co spadło na Szklane Wzgórze, przetrwała w księgach Hieronima — nie jako baśń, lecz jako ostrzeżenie.'
      )
    );
  }
  if (state.flags.straznik_szkla_pokonany || state.flags.czarne_szklo_zbadane) {
    legacyParagraphs.push(
      getStoryText(
        data,
        'akt6_epilog_szklo',
        'Dom z Czarnego Szkła na Jarnowie milczy. Nawet fale omijają jego chłodne ściany.'
      )
    );
  }
  if (dlug > 0 || state.flags.akt6_koniec) {
    legacyParagraphs.push(
      getStoryText(
        data,
        'akt6_epilog_dlug',
        'Dług jest spłacony. Czasem sprawdzasz, czy to nie tylko słowo, ale nic już nie ciągnie cię za ramię.'
      )
    );
  }
  slides.push({
    id: 'slide_ostrze',
    eyebrow: 'Epilog IV · Ostrze, Prawda i Dług',
    title: 'Ciężar gwiezdnego metalu',
    icon: '✨',
    portraitId: 'portret_istota',
    paragraphs: legacyParagraphs
  });

  // Slide 5: Main Ending ("Święty spokój" vs "Cisza po wirze")
  const endingId =
    endingKind === 'swiety_spokoj' ? 'akt6_koniec_swiety_spokoj' : 'akt6_koniec_cisza_po_wirze';
  const endingTitle = endingKind === 'swiety_spokoj' ? 'Święty spokój' : 'Cisza po wirze';
  slides.push({
    id: 'slide_final',
    eyebrow: 'Zakończenie Kampanii · Ostrze Gwiazd',
    title: endingTitle,
    icon: endingKind === 'swiety_spokoj' ? '🍲' : '🌌',
    paragraphs: [
      getStoryText(
        data,
        'akt6_podsumowanie',
        'Wyplątałeś się z cudzej sprawy, której nie wybierałeś. Zostały po niej blizny, parę listów i cisza.'
      ),
      getStoryText(
        data,
        endingId,
        endingKind === 'swiety_spokoj'
          ? 'ŚWIĘTY SPOKÓJ — Przydrożna karczma, miska zupy, nikt nie pyta o imię.'
          : 'CISZA PO WIRZE — Przydrożna karczma, miska zupy, czasem spojrzenie w niebo bez strachu.'
      )
    ]
  });

  const ch = state.character;
  const { day } = clockOf(state.time.minutes);
  const achievements = evaluateAchievements(state, data);
  const unlockedAchievements = achievements.filter((a) => a.unlocked).length;
  const defeatedBosses = CAMPAIGN_BOSS_FLAG_GROUPS.filter((group) =>
    group.some((flag) => Boolean(state.flags[flag]))
  ).length;

  return {
    endingKind,
    endingTitle,
    slides,
    stats: {
      heroName: ch?.name ?? 'Adept',
      classLabel: ch?.classId === 'wlocznia' ? 'Włóczniczka' : 'Szermierz',
      level: ch?.level ?? 1,
      xp: ch?.xp ?? 0,
      money: ch?.money ?? 0,
      days: Math.max(1, day),
      wola,
      dlug,
      visitedLocations: state.world.knownPlaces.length,
      defeatedBosses,
      totalBosses: CAMPAIGN_BOSS_FLAG_GROUPS.length,
      unlockedAchievements,
      totalAchievements: achievements.length
    }
  };
}
