import type { DialogueFileDef, OriginTravelEventDef } from './originTypes';

/**
 * 6 hand-crafted one-time (`once: true`) Slavic CRPG road encounters with skill checks
 * (Medycyna, Skradanie, Wiedza tajemna, Wymowa, Handel), moral choices (Wola/Dług),
 * and tangible rewards. Works seamlessly across Act I and Act II travel.
 */
export const ROAD_ENCOUNTER_DIALOGUES: Record<string, DialogueFileDef> = {
  road_dezerter: {
    id: 'road_dezerter',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Ranny Dezerter (Wartownik)',
        text: 'Pod zwaloną brzozą siedzi młody żołnierz w poszarpanym cesarskim płaszczu. Trzyma się za zakrwawiony bok. „Nie... nie dobijaj. Uciekłem z kolumny, gdy kazali palić wsie. Pomóż zatamować krew, a oddam ci ostatnie grosze i powiem, którędy krąży patrol.”',
        options: [
          {
            id: 'heal',
            text: 'Opatrz ranę i nastaw żebro',
            check: { skill: 'medycyna', difficulty: 35, retry: false },
            success: 'healed',
            failure: 'fail_heal'
          },
          {
            id: 'intel',
            text: 'Wypytaj go o ruchy cesarskiej obławy bez dotykania ran',
            check: { skill: 'wymowa', difficulty: 35, retry: false },
            success: 'intel',
            failure: 'refuse'
          },
          {
            id: 'rob',
            text: 'Zabierz mu sakiewkę i zostaw losowi.',
            goto: 'robbed',
            actions: [{ giveMoney: 22 }, { addVar: { dlug: 1 } }]
          },
          {
            id: 'leave',
            text: 'Omiń go szerokim łukiem.'
          }
        ]
      },
      healed: {
        speaker: 'Ranny Dezerter (Wartownik)',
        text: 'Żołnierz oddycha z ulgą, ściskając świeży opatrunek. „Masz pewne ręce, wędrowcze. Weź te 18 groszy — i uważaj na wzgórzach po zmroku, oficerowie stawiają tam łuczników.”',
        actions: [{ giveMoney: 18 }, { giveXp: 30 }, { addVar: { wola: 1 } }],
        options: [{ text: 'Ruszaj dalej w drogę.' }]
      },
      fail_heal: {
        speaker: 'Ranny Dezerter (Wartownik)',
        text: 'Rana okazuje się głębsza, niż wyglądała, ale udaje ci się przynajmniej ciasno ją obwiązać. Dezerter kiwa głową z wdzięcznością i chowa się w gęstwinie.',
        actions: [{ giveXp: 10 }],
        options: [{ text: 'Ruszaj dalej.' }]
      },
      intel: {
        speaker: 'Ranny Dezerter (Wartownik)',
        text: '„Każą palić stodoły i zagarniać konie...” — dezerter szepcze szczegóły tras patroli i wciska ci garść monet za milczenie.',
        actions: [{ giveXp: 25 }, { giveMoney: 12 }],
        options: [{ text: 'Zapamiętaj tę wiedzę i idź dalej.' }]
      },
      robbed: {
        speaker: 'Ranny Dezerter (Wartownik)',
        text: 'Chłopiec nawet nie próbuje się bronić. Odchodzisz z cięższą sakiewką i cięższym sumieniem.',
        options: [{ text: 'Idź dalej.' }]
      },
      refuse: {
        speaker: 'Ranny Dezerter (Wartownik)',
        text: 'Dezerter zaciska zęby i odwraca wzrok. „Nic ci nie powiem, jeśli mi nie pomożesz.”',
        options: [{ text: 'Zostaw go i ruszaj w drogę.' }]
      }
    }
  },

  road_przemytnicy: {
    id: 'road_przemytnicy',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Porzucony Wóz Przemytników',
        text: 'W błotnistym parowie przy trakcie dostrzegasz przewrócony wóz z zamalowanymi znakami. W krzakach obok słychać ciche głosy — dwóch przemytników szuka czegoś w ciemności, nie zauważając jeszcze twojej obecności.',
        options: [
          {
            id: 'steal',
            text: 'Zakradnij się do skrzyni pod plandeką i zgarnij zapasy',
            check: { skill: 'skradanie', difficulty: 35, retry: false },
            success: 'stolen',
            failure: 'spotted'
          },
          {
            id: 'trade',
            text: 'Wyjdź otwarcie i zaproponuj uczciwy wykup towaru',
            check: { skill: 'handel', difficulty: 30, retry: false },
            success: 'traded',
            failure: 'spotted'
          },
          {
            id: 'leave',
            text: 'Wycofaj się po cichu na główny trakt.'
          }
        ]
      },
      stolen: {
        speaker: 'Porzucony Wóz Przemytników',
        text: 'Bezszelestnie wyciągasz spod mokrej plandeki solidną Flaszę oleju i woreczek z monetami. Przemytnicy nawet nie drgnęli.',
        actions: [
          { giveItem: { id: 'flasza_oleju', qty: 1 } },
          { giveMoney: 15 },
          { giveXp: 30 }
        ],
        options: [{ text: 'Wróć na trakt.' }]
      },
      traded: {
        speaker: 'Porzucony Wóz Przemytników',
        text: 'Zaskoczeni przemytnicy wolą pozbyć się gorącego towaru niż ryzykować rozgłos. Zyskujesz Flaszę oleju i spokojny przejazd.',
        actions: [{ giveItem: { id: 'flasza_oleju', qty: 1 } }, { giveXp: 25 }],
        options: [{ text: 'Ruszaj dalej.' }]
      },
      spotted: {
        speaker: 'Porzucony Wóz Przemytników',
        text: 'Sucha gałąź trzaska pod butem! Przemytnicy zrywają się z krzykiem, zgarniają najcenniejsze pakunki i znikają w borze, zostawiając jedynie puste skrzynie.',
        options: [{ text: 'Ruszaj dalej w drogę.' }]
      }
    }
  },

  road_kamien_graniczny: {
    id: 'road_kamien_graniczny',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Pradawny Kamień Graniczny',
        text: 'Pośrodku polany stoi pochylony głaz pokryty zatarłymi słowiańskimi runami. Powietrze wokół niego pachnie ozonem i mokrym mchem — dawni wędrowcy składali tu dary przed wejściem w głusz.',
        options: [
          {
            id: 'decipher',
            text: 'Odczytaj zatarte runy ochronne',
            check: { skill: 'wiedza_tajemna', difficulty: 25, retry: false },
            success: 'deciphered',
            failure: 'unclear'
          },
          {
            id: 'offer',
            text: 'Zostaw 5 groszy w zagłębieniu kamienia na szczęście.',
            requires: { money: 5 },
            goto: 'offering',
            actions: [{ takeMoney: 5 }, { healFull: true }, { addVar: { wola: 1 } }]
          },
          {
            id: 'leave',
            text: 'Idź dalej, nie zaczepiając dawnych mocy.'
          }
        ]
      },
      deciphered: {
        speaker: 'Pradawny Kamień Graniczny',
        text: 'Znak mówi o słabości upiorów wobec ognia i gwiezdnego żelaza. U podstawy kamienia znajdujesz kępę leczniczych ziół, a chłód ustępuje z kości.',
        actions: [{ giveXp: 35 }, { giveItem: { id: 'ziola_lesne', qty: 2 } }],
        options: [{ text: 'Ruszaj dalej.' }]
      },
      unclear: {
        speaker: 'Pradawny Kamień Graniczny',
        text: 'Większość znaków zjadł mróz i czas, ale chwila wytchnienia przy głazie porządkuje myśli.',
        actions: [{ giveXp: 10 }],
        options: [{ text: 'Ruszaj dalej.' }]
      },
      offering: {
        speaker: 'Pradawny Kamień Graniczny',
        text: 'Moneta brzmi cicho o kamień. Czujesz przypływ sił, a rany i zmęczenie z wielogodzinnego marszu ustępują (pełne HP).',
        options: [{ text: 'Kontynuuj podróż.' }]
      }
    }
  },

  road_znachor_kram: {
    id: 'road_znachor_kram',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Wędrowny Zielarz',
        text: 'Na skraju drogi stary zielarz z koszem pełnym suszonych ziół poprawia pęknięty rzemień. „O! Zbrojna osoba! Pomóż zawiązać juki, albo dobijmy targu — mam świeżą odtrutkę i bandaż z lnianego płótna.”',
        options: [
          {
            id: 'bargain',
            text: 'Starguj cenę odtrutki i bandaża do 10 groszy',
            requires: { money: 10 },
            check: { skill: 'handel', difficulty: 30, retry: false },
            success: 'bargain_ok',
            failure: 'bargain_fail'
          },
          {
            id: 'identify',
            text: 'Pomóż mu rozpoznać rzadki korzeń w koszu',
            check: { skill: 'medycyna', difficulty: 30, retry: false },
            success: 'helped_herbalist',
            failure: 'bargain_fail'
          },
          {
            id: 'leave',
            text: 'Pożegnaj zielarza i idź dalej.'
          }
        ]
      },
      bargain_ok: {
        speaker: 'Wędrowny Zielarz',
        text: '„Twardy z ciebie kupiec, ale niech stracę!” — zielarz wręcza ci czysty bandaż i fiolkę odtrutki za zaledwie 10 groszy.',
        actions: [
          { takeMoney: 10 },
          { giveItem: { id: 'oklad_ziolowy', qty: 1 } },
          { giveItem: { id: 'odtrutka', qty: 1 } },
          { giveXp: 20 }
        ],
        options: [{ text: 'Podziękuj i ruszaj w drogę.' }]
      },
      helped_herbalist: {
        speaker: 'Wędrowny Zielarz',
        text: '„Rzeczywiście, to nie zwykły łopian, lecz korzeń żywokostu! Weź dwa porządne bandaże w podzięce, wędrowcze.”',
        actions: [{ giveItem: { id: 'oklad_ziolowy', qty: 2 } }, { giveXp: 25 }],
        options: [{ text: 'Ruszaj dalej.' }]
      },
      bargain_fail: {
        speaker: 'Wędrowny Zielarz',
        text: 'Staruszek kręci głową i zarzuca kosz na plecy. „Innym razem, panie. Zdrówka na szlaku!”',
        options: [{ text: 'Idź dalej.' }]
      }
    }
  },

  road_zasadzka_drzewo: {
    id: 'road_zasadzka_drzewo',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Szabrownicy przy Zwalonym Pniu',
        text: 'Przez trakt leży świeżo ścięta sosna — klasyczna zapora rabusiów. Zza wykrotu wygląda trzech obdartych szabrowników z drągami. „Myto za przejazd, paniczu! Dwadzieścia groszy, albo sprawdzimy, czy masz miękkie żebra!”',
        options: [
          {
            id: 'bluff',
            text: 'Przekonaj ich, że tuż za tobą jedzie zbrojny podjazd ze strażnicy',
            check: { skill: 'wymowa', difficulty: 38, retry: false },
            success: 'bluff_ok',
            failure: 'pay_or_push'
          },
          {
            id: 'sneak',
            text: 'Zejdź niepostrzeżenie w jar i omiń blokadę bokiem',
            check: { skill: 'skradanie', difficulty: 35, retry: false },
            success: 'sneak_ok',
            failure: 'pay_or_push'
          },
          {
            id: 'pay',
            text: 'Rzuć im 15 groszy, żeby nie tracić czasu i krwi.',
            requires: { money: 15 },
            goto: 'paid',
            actions: [{ takeMoney: 15 }]
          }
        ]
      },
      bluff_ok: {
        speaker: 'Szabrownicy przy Zwalonym Pniu',
        text: 'Szabrownicy wymieniają nerwowe spojrzenia, słysząc o konnym patrolu. Po chwili znikają w lesie, zostawiając wolną drogę.',
        actions: [{ giveXp: 35 }, { addVar: { wola: 1 } }],
        options: [{ text: 'Ruszaj dalej.' }]
      },
      sneak_ok: {
        speaker: 'Szabrownicy przy Zwalonym Pniu',
        text: 'Przekradasz się dnem zarośniętego jaru. Gdy szabrownicy wciąż wypatrują ofiary na trakcie, ty jesteś już daleko za zakrętem.',
        actions: [{ giveXp: 30 }],
        options: [{ text: 'Kontynuuj marsz.' }]
      },
      paid: {
        speaker: 'Szabrownicy przy Zwalonym Pniu',
        text: 'Herszt łapie monety w locie i macha ręką. „Mądra głowa. Przechodź.”',
        options: [{ text: 'Idź dalej.' }]
      },
      pay_or_push: {
        speaker: 'Szabrownicy przy Zwalonym Pniu',
        text: 'Nie nabierają się! Z krzykiem ruszają z drągami — udaje ci się przedrzeć przez zarośla, ale tracisz czas na okrężną ścieżkę.',
        actions: [{ time: 30 }],
        options: [{ text: 'Otrzep się i ruszaj dalej.' }]
      }
    }
  },

  road_kapliczka_wedrowcow: {
    id: 'road_kapliczka_wedrowcow',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Porzucona Kapliczka Wędrowców',
        text: 'Przy rozwidleniu leśnych ścieżek stoi drewniana kapliczka z wypalonym ogarkiem świecy. Pod daszkiem ktoś zostawił zawiniątko z suszonym chlebem i kartką zapisaną krzywym pismem.',
        options: [
          {
            id: 'study',
            text: 'Zbadaj symbole wyryte na daszku kapliczki',
            check: { skill: 'wiedza_tajemna', difficulty: 28, retry: false },
            success: 'blessed',
            failure: 'rest'
          },
          {
            id: 'rest',
            text: 'Odpocznij chwilę pod daszkiem i posil się chlebem.',
            goto: 'rest',
            actions: [{ healFull: true }]
          },
          {
            id: 'leave',
            text: 'Ruszaj dalej bez postoju.'
          }
        ]
      },
      blessed: {
        speaker: 'Porzucona Kapliczka Wędrowców',
        text: 'To dawny znak bezpieczeństwa Bractwa Szlaku. Chwila skupienia pod kapliczką przywraca siły i jasność umysłu.',
        actions: [{ giveXp: 30 }, { healFull: true }],
        options: [{ text: 'Ruszaj dalej w drogę.' }]
      },
      rest: {
        speaker: 'Porzucona Kapliczka Wędrowców',
        text: 'Krótki postój w osłoniętym miejscu pozwala złapać oddech przed dalszą drogą.',
        options: [{ text: 'Kontynuuj podróż.' }]
      }
    }
  },

  road_wedrowny_guslarz: {
    id: 'road_wedrowny_guslarz',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Wędrowny Guślarz',
        text: 'Na skraju polany stary guślarz w wilczej czapie miesza w miedzianym kociołku nad dymiącym żarem. „Czuję od ciebie stal i popiół, wędrowcze. Jeśli znasz dawne znaki albo masz parę groszy, odstąpię ci napar, który stawia na nogi nawet po nocnej zasadzce.”',
        options: [
          {
            id: 'lore',
            text: 'Porozmawiaj z nim o znakach gwiezdnego żelaza i właściwościach ziół',
            check: { skill: 'wiedza_tajemna', difficulty: 32, retry: false },
            success: 'lore_ok',
            failure: 'lore_fail'
          },
          {
            id: 'buy',
            text: 'Zapłać 10 groszy za butelkę mocnego naparu z korzeni.',
            requires: { money: 10 },
            goto: 'bought',
            actions: [
              { takeMoney: 10 },
              { giveItem: { id: 'napar_z_korzeni', qty: 1 } },
              { giveXp: 20 }
            ]
          },
          {
            id: 'leave',
            text: 'Pozdrów starca i idź dalej.'
          }
        ]
      },
      lore_ok: {
        speaker: 'Wędrowny Guślarz',
        text: 'Guślarz uśmiecha się bezzębnie i kiwa głową z uznaniem. „Rzadko spotyka się kogoś, kto odróżnia bylicę od wilczego łyka. Masz tu napar i garść suszu — przydadzą się na moczarach.”',
        actions: [
          { giveItem: { id: 'napar_z_korzeni', qty: 1 } },
          { giveItem: { id: 'ziola_lesne', qty: 2 } },
          { giveXp: 35 }
        ],
        options: [{ text: 'Podziękuj i ruszaj w drogę.' }]
      },
      lore_fail: {
        speaker: 'Wędrowny Guślarz',
        text: 'Starzec macha ręką z pobłażaniem. „Młodyś jeszcze, ale nie głupi — pamiętaj, że na upiory ogień i olej działają lepiej niż zwykłe żelazo.”',
        actions: [{ giveXp: 15 }],
        options: [{ text: 'Ruszaj dalej.' }]
      },
      bought: {
        speaker: 'Wędrowny Guślarz',
        text: 'Guślarz wręcza ci ciepłą jeszcze flaszkę, owiniętą w lnianą szmatkę. „Pij przed walką, a krzepa nie zawiedzie.”',
        options: [{ text: 'Schowaj napar i idź dalej.' }]
      }
    }
  },

  road_zawalony_most: {
    id: 'road_zawalony_most',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Zawalony Most na Strumieniu',
        text: 'Wiosenne roztopy podmyły drewnianą kładkę nad rwącym potokiem. Między spróchniałymi belkami błyszczy zaklinowana, podbita żelazem sakwa kupiecka — prąd jest jednak silny, a belki trzeszczą pod ciężarem.',
        options: [
          {
            id: 'rig',
            text: 'Zaprzyj się mocno i wyrwij zaklinowaną sakwę siłą ramion',
            check: { skill: 'wrecz', difficulty: 30, retry: false },
            success: 'recovered',
            failure: 'slipped'
          },
          {
            id: 'nimble',
            text: 'Przemknij lekko po omszałym pniu po sakwę',
            check: { skill: 'skradanie', difficulty: 32, retry: false },
            success: 'recovered',
            failure: 'slipped'
          },
          {
            id: 'detour',
            text: 'Nie ryzykuj — przejdź bród nieco wyżej w górę potoku.'
          }
        ]
      },
      recovered: {
        speaker: 'Zawalony Most na Strumieniu',
        text: 'Z pewnym chwytem wyciągasz zamokłą sakwę zanim belka ustępuje. W środku znajdujesz 24 grosze i nienaruszony opatrunek!',
        actions: [
          { giveMoney: 24 },
          { giveItem: { id: 'opatrunek', qty: 1 } },
          { giveXp: 30 }
        ],
        options: [{ text: 'Wróć na trakt.' }]
      },
      slipped: {
        speaker: 'Zawalony Most na Strumieniu',
        text: 'Mokra kora ucieka spod buta! Sakwa wpada w wartki nurt i znika w pianie, a ty ledwo wygramalasz się na brzeg z przemoczonym płaszczem.',
        actions: [{ giveXp: 10 }],
        options: [{ text: 'Otrzep się i ruszaj dalej.' }]
      }
    }
  },

  road_nocny_krzyk: {
    id: 'road_nocny_krzyk',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Krzyk z Moczaru',
        text: 'Z gęstej mgły nad trzęsawiskiem dobiega rozpaczliwe wołanie o pomoc — ktoś wpadł w topiel niedaleko starej grobli. Wokół drżą jednak błędne ogniki, a pod wodą może czaić się utopiec.',
        options: [
          {
            id: 'stealth_pull',
            text: 'Podkradnij się bezszelestnie po kępach trzciny i wyciągnij wędrowca',
            check: { skill: 'skradanie', difficulty: 34, retry: false },
            success: 'rescued',
            failure: 'rough_rescue'
          },
          {
            id: 'calm',
            text: 'Pokieruj go spokojnym głosem na twardy grunt grobli',
            check: { skill: 'wymowa', difficulty: 30, retry: false },
            success: 'rescued',
            failure: 'rough_rescue'
          },
          {
            id: 'ignore',
            text: 'Nie schodź z traktu — bagna nie wybaczają lekkomyślności.',
            goto: 'ignored',
            actions: [{ addVar: { dlug: 1 } }]
          }
        ]
      },
      rescued: {
        speaker: 'Ocalony Wędrowiec',
        text: 'Przemoczony cieśla z pobliskiej osady pada na kolana, chwytając oddech. „Życie mi ratujesz, panie! Weź te 20 groszy i flaszkę oleju, niosłem ją do kuźni.”',
        actions: [
          { giveMoney: 20 },
          { giveItem: { id: 'flasza_oleju', qty: 1 } },
          { giveXp: 35 },
          { addVar: { wola: 1 } }
        ],
        options: [{ text: 'Odprowadź go na trakt i idź dalej.' }]
      },
      rough_rescue: {
        speaker: 'Ocalony Wędrowiec',
        text: 'Z trudem wyciągasz go z błota, brodząc po kolana w lodowatej wodzie. Wędrowiec dziękuje ci drżącym głosem i oddaje skromną sakiewkę.',
        actions: [{ giveMoney: 10 }, { giveXp: 20 }, { addVar: { wola: 1 } }],
        options: [{ text: 'Ruszaj dalej, zanim mgła zgęstnieje.' }]
      },
      ignored: {
        speaker: 'Krzyk z Moczaru',
        text: 'Wołanie cichnie za plecami, zagłuszone szumem wiatru w trzcinach. Przyspieszasz kroku na twardym gościńcu.',
        options: [{ text: 'Idź dalej.' }]
      }
    }
  },

  road_kurhan_straznika: {
    id: 'road_kurhan_straznika',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Stary Kurhan Pogranicza',
        text: 'Przy rozwidleniu ścieżek wznosi się omszały kopiec ze złamaną włócznią wbitą w szczyt. W trawie u jego podnóża dostrzegasz ślady świeżego ognia i pozostawiony gliniany dzbanek z ziołami.',
        options: [
          {
            id: 'inspect',
            text: 'Zbadaj rytualne znaki i sprawdź, czy nie kryją daru dla obrońców szlaku',
            check: { skill: 'wiedza_tajemna', difficulty: 28, retry: false },
            success: 'found_cache',
            failure: 'just_respect'
          },
          {
            id: 'tribute',
            text: 'Pochyl głowę nad grobem dawnego strażnika i popraw złamany drzewiec.',
            goto: 'honored',
            actions: [{ healFull: true }, { giveXp: 20 }, { addVar: { wola: 1 } }]
          },
          {
            id: 'leave',
            text: 'Omiń kurhan w ciszy.'
          }
        ]
      },
      found_cache: {
        speaker: 'Stary Kurhan Pogranicza',
        text: 'Pod płaskim kamieniem ofiarnym kryje się stara skrytka zwiadowców — znajdujesz w niej 2 wiązki ziół i sakiewkę z 16 groszami.',
        actions: [
          { giveItem: { id: 'ziola_lesne', qty: 2 } },
          { giveMoney: 16 },
          { giveXp: 30 }
        ],
        options: [{ text: 'Zabierz zapasy i ruszaj dalej.' }]
      },
      just_respect: {
        speaker: 'Stary Kurhan Pogranicza',
        text: 'Znaki są zbyt starte przez deszcz, by je odczytać, ale chwila ciszy nad kopcem przynosi spokój.',
        actions: [{ giveXp: 10 }],
        options: [{ text: 'Ruszaj dalej.' }]
      },
      honored: {
        speaker: 'Stary Kurhan Pogranicza',
        text: 'Wiatr ucicha na moment, a z ramion spływa zmęczenie drogi. Czujesz, że stary szlak przyjął cię przychylnie.',
        options: [{ text: 'Kontynuuj podróż.' }]
      }
    }
  },

  road_karawana_nagroda: {
    id: 'road_karawana_nagroda',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Ocalony Kupiec (Karawana)',
        text: 'Kupiec wyczołguje się spod wozu, wciąż drżąc, lecz z wyraźną ulgą na twarzy. „Niech ci bogowie wynagrodzą, zbrojny! Gdyby nie ty, nie zostałoby po mnie nawet koło. Przyjmij 35 groszy i ten pakunek z zapasów — a jeśli chcesz, zajrzyj na mój wóz przed dalszą drogą!”',
        actions: [
          { giveMoney: 35 },
          { giveXp: 55 },
          { giveItem: { id: 'oklad_ziolowy', qty: 2 } },
          { addVar: { wola: 1 } }
        ],
        options: [
          { id: 'accept', text: 'Przyjmij wdzięczność i obejrzyj jego towary.' },
          {
            id: 'leave',
            text: '„Ruszaj bezpiecznie, kupcze.”',
            actions: [{ setFlag: 'road_shop_declined' }]
          }
        ]
      }
    }
  },

  road_kupiec_wedrowny: {
    id: 'road_kupiec_wedrowny',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Wędrowny Kramarz na Trakcie',
        text: 'Na poboczu gościńca stoi niski wóz obwieszony kociołkami, ziołami i rzemieniami. Kramarz unosi czapkę. „Dobra pora na handel, wędrowcze! Mam świeże opatrunki, olej i skupię każde trofeum z lasu po uczciwej cenie.”',
        options: [
          { id: 'trade', text: 'Pokaż, co masz na wozie.' },
          {
            id: 'rumor',
            text: 'Wypytaj o plotki z okolicznych traktów.',
            goto: 'rumor'
          },
          {
            id: 'leave',
            text: 'Nie tym razem, bywaj zdrów.',
            actions: [{ setFlag: 'road_shop_declined' }]
          }
        ]
      },
      rumor: {
        speaker: 'Wędrowny Kramarz na Trakcie',
        text: '„Gadają, że w dziczy coraz więcej wilków i żmij, a zbójcy czają się na pojedyncze wozy. Kto nosi porządny kompletny rynsztunek i parę opatrunków w pasie, ten wraca z traktu z pełną sakiewką.”',
        actions: [{ giveXp: 15 }],
        options: [{ text: 'Podziękuj za wieści i zajrzyj do kramu.' }]
      }
    }
  },

  road_handlarz_wedrowny: {
    id: 'road_handlarz_wedrowny',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Wędrowny Handlarz z Pogórza',
        text: 'Przy rozstajach siedzi domokrążca z ciężkim tobołem pachnącym suszonymi ziołami i wędzonką. „Opatrunki, napary i strzały prosto z gościńca! Zatrzymasz się na chwilę handlu?”',
        options: [
          { id: 'trade', text: 'Pokaż, co niesiesz w tobole.' },
          {
            id: 'leave',
            text: 'Nie teraz, śpieszno mi.',
            actions: [{ setFlag: 'road_shop_declined' }]
          }
        ]
      }
    }
  },

  road_kowal_wedrowny: {
    id: 'road_kowal_wedrowny',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Wędrowny Kowal z Wozem',
        text: 'Spod płóciennej budy bucha ciepło małego paleniska, a obok stoją stojaki z żołnierskim orężem i skórzniami. „Ostrze tępione na wilkach i zbójach? Mam porządne klingi i dobrą skórę — zajrzyj na wóz!”',
        options: [
          { id: 'trade', text: 'Obejrzyj oręż i pancerze na wozie.' },
          {
            id: 'leave',
            text: 'Mój rynsztunek jeszcze wytrzyma. Bywaj!',
            actions: [{ setFlag: 'road_shop_declined' }]
          }
        ]
      }
    }
  },

  road_handlarz_glusz: {
    id: 'road_handlarz_glusz',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Handlarz ze Szlaku Głuszu',
        text: 'Z mgły między olszynami wyłania się obładowany jukami handlarz w ciężkim płaszczu. „W Głuszu bez odtrutki, żelaznego hełmu i ostrej włóczni ani rusz. Chcesz uzupełnić zapasy przed bagnami?”',
        options: [
          { id: 'trade', text: 'Pokaż torby ze szlaku.' },
          {
            id: 'leave',
            text: 'Poradzę sobie bez zakupów. Ruszaj z bogami.',
            actions: [{ setFlag: 'road_shop_declined' }]
          }
        ]
      }
    }
  },

  road_gwiazdy_alchemik: {
    id: 'road_gwiazdy_alchemik',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Wędrowny Alchemik ze Szklanych Wzgórz',
        text: 'Między popielatymi głazami rozbito niewielki namiot pachnący siarką i ozonem. Alchemik z mosiężnymi goglami unosi fiolkę: „Pył z krateru zżera płuca, ale też dobrze płaci! Handlujesz czy chcesz zbadać świeży odłamek rezonansu?”',
        options: [
          {
            id: 'study',
            text: 'Zbadaj odłamek rezonansu z alchemikiem',
            check: { skill: 'wiedza_tajemna', difficulty: 35, retry: false },
            success: 'studied',
            failure: 'trade_only'
          },
          { id: 'trade', text: 'Pokaż towary z namiotu.' },
          {
            id: 'leave',
            text: 'Idź dalej w stronę wzgórz.',
            actions: [{ setFlag: 'road_shop_declined' }]
          }
        ]
      },
      studied: {
        speaker: 'Wędrowny Alchemik ze Szklanych Wzgórz',
        text: '„Znakomite oko!” — alchemik notuje twoje spostrzeżenia i wręcza ci odłamek oraz garść monet za pomoc w kalibracji.',
        actions: [{ giveXp: 45 }, { giveMoney: 28 }, { addVar: { wola: 1 } }],
        options: [{ text: 'Podziękuj i zajrzyj do kramu.' }]
      },
      trade_only: {
        speaker: 'Wędrowny Alchemik ze Szklanych Wzgórz',
        text: '„Kryształ gaśnie, nic straconego — zajrzyj lepiej do mojego namiotu po zapasy.”',
        actions: [{ giveXp: 15 }],
        options: [{ text: 'Przejrzyj towary.' }]
      }
    }
  },

  road_front_kantynier: {
    id: 'road_front_kantynier',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Wędrowny Kantynier Frontowy',
        text: 'Wóz wyładowany skrzyniami prochu, sucharów i opatrunków ugrzązł w błotnistej koleinie. Kantynier ociera pot z czoła: „Pomóż wypchnąć oś z błota, a dam ci zniżkę i podzielę się wieściami z obu brzegów Szarej!”',
        options: [
          {
            id: 'push',
            text: 'Pomóż wypchnąć wóz z błota (Siła)',
            check: { attribute: 'sila', difficulty: 50, retry: false },
            success: 'helped',
            failure: 'helped_minor'
          },
          { id: 'trade', text: 'Pokaż, co masz na wozie.' },
          {
            id: 'leave',
            text: 'Ruszaj dalej.',
            actions: [{ setFlag: 'road_shop_declined' }]
          }
        ]
      },
      helped: {
        speaker: 'Wędrowny Kantynier Frontowy',
        text: 'Wóz z chrzęstem wytacza się na twardy grunt. „Silne ramiona! Weź te 25 groszy i uważaj na beczki prochu przy okopach — jedna iskra robi zasłonę dymną na pół pola!”',
        actions: [{ giveMoney: 25 }, { giveXp: 40 }, { addVar: { wola: 1 } }],
        options: [{ text: 'Zajrzyj do towarów kantyniera.' }]
      },
      helped_minor: {
        speaker: 'Wędrowny Kantynier Frontowy',
        text: 'We dwóch z trudem podkładacie deski pod koła. Kantynier kiwa głową z wdzięcznością i otwiera skrzynie z towarem.',
        actions: [{ giveXp: 20 }],
        options: [{ text: 'Przejrzyj towary.' }]
      }
    }
  },

  road_stolica_informator: {
    id: 'road_stolica_informator',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Uliczny Szpieg w Płaszczu',
        text: 'W wąskim przejściu między kamienicami Ulfgrodu ktoś łapie cię za rękaw. „Psst! Cesarski patrol zamyka główną bramę. Jeśli masz głowę na karku albo parę groszy, pokażę ci przejście dachami i tajny skład szklarzy.”',
        options: [
          {
            id: 'persuade',
            text: 'Przekonaj go, że działacie po tej samej stronie',
            check: { skill: 'wymowa', difficulty: 40, retry: false },
            success: 'ally',
            failure: 'pay_or_go'
          },
          {
            id: 'stealth',
            text: 'Przemknij bokiem bez słowa (Skradanie)',
            check: { skill: 'skradanie', difficulty: 40, retry: false },
            success: 'sneak',
            failure: 'pay_or_go'
          },
          { id: 'leave', text: 'Strząśnij jego dłoń i idź dalej.' }
        ]
      },
      ally: {
        speaker: 'Uliczny Szpieg w Płaszczu',
        text: 'Informator uśmiecha się krzywo i wręcza ci zwitek z rozkładem wart. „Smyk miał rację, że warto ci zaufać. Weź to i uważaj na węszycieli w zaułkach.”',
        actions: [{ giveXp: 50 }, { giveMoney: 30 }, { addVar: { wola: 1 } }],
        options: [{ text: 'Podziękuj i ruszaj dalej.' }]
      },
      sneak: {
        speaker: 'Uliczny Szpieg w Płaszczu',
        text: 'Rozpływasz się w cieniu arkad, mijając patrol i zabierając porzuconą sakiewkę szpicla.',
        actions: [{ giveXp: 45 }, { giveMoney: 22 }],
        options: [{ text: 'Idź dalej zaułkiem.' }]
      },
      pay_or_go: {
        speaker: 'Uliczny Szpieg w Płaszczu',
        text: '„Jak nie, to nie — radź sobie sam z węszycielami.” Informator znika w bramie.',
        actions: [{ giveXp: 15 }],
        options: [{ text: 'Idź dalej.' }]
      }
    }
  },

  road_jarnowo_rozbitek: {
    id: 'road_jarnowo_rozbitek',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Ocalały Marynarz na Wybrzeżu',
        text: 'Przy wyrzuconej na brzeg szalupie siedzi przemoczony żeglarz z rozbitym czołem. „Sługi Wiru wyszły z mgły przy rafach... jeśli masz opatrunek albo mocne ramię, oddam ci mapę z zatopionym żołdem!”',
        options: [
          {
            id: 'heal',
            text: 'Opatrz żeglarza i rozpal mały ogień',
            check: { skill: 'medycyna', difficulty: 38, retry: false },
            success: 'saved',
            failure: 'saved_partial'
          },
          { id: 'leave', text: 'Zostaw mu suchary i ruszaj dalej.' }
        ]
      },
      saved: {
        speaker: 'Ocalały Marynarz na Wybrzeżu',
        text: 'Marynarz odzyskuje siły i wciska ci w dłoń skórzaną tubę z monetami i ostrzeżeniem o pułapkach na Łysej Skale.',
        actions: [{ giveMoney: 38 }, { giveXp: 55 }, { addVar: { wola: 1 } }],
        options: [{ text: 'Ruszaj dalej brzegiem.' }]
      },
      saved_partial: {
        speaker: 'Ocalały Marynarz na Wybrzeżu',
        text: 'Opatrunek trzyma, a marynarz dziękuje ci garścią srebra i pokazuje bezpieczną ścieżkę między skałami.',
        actions: [{ giveMoney: 20 }, { giveXp: 30 }],
        options: [{ text: 'Ruszaj dalej.' }]
      }
    }
  },

  // === AKT III (GWIAZDY) — ROZBUDOWANE SPOTKANIA FABULARNE ===
  road_gwiazdy_obelisk: {
    id: 'road_gwiazdy_obelisk',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Rezonujący Obelisk ze Szkła',
        text: 'Wśród szarego popiołu sterczy pęknięta kolumna z czarnego szkła, która cicho brzęczy jak struna. Na jej podstawie wyryto dawne ostrzeżenia astrologów z Obserwatorium, a u stóp leży nietknięty mieszek po poprzednim wędrowcu.',
        options: [
          {
            id: 'study',
            text: 'Zbadaj rytm drgań i odczytaj notatki astrologów',
            check: { skill: 'wiedza_tajemna', difficulty: 40, retry: false },
            success: 'studied',
            failure: 'fail_study'
          },
          {
            id: 'offer',
            text: 'Zostaw 8 groszy w rysie kamienia, by uciszyć rezonans.',
            requires: { money: 8 },
            goto: 'calmed',
            actions: [{ takeMoney: 8 }, { healFull: true }, { addVar: { wola: 1 } }]
          },
          {
            id: 'leave',
            text: 'Omiń obelisk, zanim szum wciągnie cię w zawroty głowy.'
          }
        ]
      },
      studied: {
        speaker: 'Rezonujący Obelisk ze Szkła',
        text: 'Rozpoznajesz częstotliwość gwiezdnego metalu! Dostrzegasz bezpieczny kąt podejścia, zgarniasz czysty pył rezonansowy i odzyskujesz jasność myśli.',
        actions: [{ giveXp: 55 }, { giveMoney: 26 }, { giveItem: { id: 'flasza_oleju', qty: 1 } }],
        options: [{ text: 'Ruszaj dalej w stronę wzgórz.' }]
      },
      fail_study: {
        speaker: 'Rezonujący Obelisk ze Szkła',
        text: 'Szkło zgrzyta ostro jak krzyk — wycofujesz się z dzwonieniem w uszach, ale zapamiętujesz kierunek najbezpieczniejszej ścieżki.',
        actions: [{ giveXp: 20 }],
        options: [{ text: 'Idź dalej.' }]
      },
      calmed: {
        speaker: 'Rezonujący Obelisk ze Szkła',
        text: 'Monety opadają w szczelinę, a drżenie słabnie. Chłodna fala spokoju zmywa zmęczenie i drobne rany (pełne HP).',
        options: [{ text: 'Kontynuuj marsz.' }]
      }
    }
  },

  road_gwiazdy_zbieracz: {
    id: 'road_gwiazdy_zbieracz',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Ranny Zbieracz Odłamków',
        text: 'Za osmalonym głazem klęczy młody zbieracz z rozciętą dłonią i przewróconym koszem kryształów. „Szkło przecięło rękawicę do kości... jeśli zatamujesz krew, podzielę się urobkiem i powiem, gdzie nie słychać Szeptaczy.”',
        options: [
          {
            id: 'heal',
            text: 'Oczyść ranę z pyłu szklanego i załóż ciasny opatrunek',
            check: { skill: 'medycyna', difficulty: 40, retry: false },
            success: 'healed',
            failure: 'fail_heal'
          },
          {
            id: 'talk',
            text: 'Wynegocjuj wskazówki o ścieżkach Szeptaczy w zamian za eskortę do traktu',
            check: { skill: 'wymowa', difficulty: 38, retry: false },
            success: 'talked',
            failure: 'refuse'
          },
          {
            id: 'take',
            text: 'Zgarnij najlepsze odłamki z przewróconego kosza i odejdź.',
            goto: 'robbed',
            actions: [{ giveMoney: 34 }, { addVar: { dlug: 1 } }]
          },
          { id: 'leave', text: 'Zostaw go własnemu losowi.' }
        ]
      },
      healed: {
        speaker: 'Ranny Zbieracz Odłamków',
        text: 'Zbieracz oddycha z ulgą. „Uratowałeś mi rękę, wędrowcze! Weź te monety i zapasowe zioła — trzymaj się z dala od wschodniej szczeliny po zmroku.”',
        actions: [{ giveMoney: 28 }, { giveXp: 50 }, { giveItem: { id: 'ziola_lesne', qty: 2 } }, { addVar: { wola: 1 } }],
        options: [{ text: 'Ruszaj dalej.' }]
      },
      fail_heal: {
        speaker: 'Ranny Zbieracz Odłamków',
        text: 'Udaje ci się zatrzymać krwawienie, choć rana wciąż pali. Zbieracz dziękuje skinieniem głowy i wręcza garść miedziaków.',
        actions: [{ giveMoney: 12 }, { giveXp: 22 }],
        options: [{ text: 'Ruszaj dalej.' }]
      },
      talked: {
        speaker: 'Ranny Zbieracz Odłamków',
        text: 'Zbieracz docenia twoją rozwagę i szkicuje na skrawku płótna bezpieczne przejście między kraterami.',
        actions: [{ giveXp: 42 }, { giveMoney: 18 }],
        options: [{ text: 'Zapamiętaj trasę i idź dalej.' }]
      },
      robbed: {
        speaker: 'Ranny Zbieracz Odłamków',
        text: 'Zbieracz nie ma siły cię zatrzymać. Odchodzisz z pełniejszą sakiewką i gorzkim spojrzeniem na plecach.',
        options: [{ text: 'Ruszaj w drogę.' }]
      },
      refuse: {
        speaker: 'Ranny Zbieracz Odłamków',
        text: '„Bez opatrunku i tak nigdzie nie dojdę...” — chłopak zaciska zęby i milknie.',
        options: [{ text: 'Idź dalej.' }]
      }
    }
  },

  // === AKT IVa (FRONT) — ROZBUDOWANE SPOTKANIA FABULARNE ===
  road_front_zwiadowca: {
    id: 'road_front_zwiadowca',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Ranny Zwiadowca z Ziemi Niczyjej',
        text: 'W okopie pełnym deszczówki leży ciężko ranny zwiadowca bez oznak na płaszczu. „Wszystko jedno, pod czyim sztandarem idziesz... mam w tubie list do rodziny i mapę minowanych brodów. Pomóż mi wstać, a oddam ci żołd.”',
        options: [
          {
            id: 'heal',
            text: 'Opatrz postrzał i pomóż mu dotrzeć do suchej skarpy',
            check: { skill: 'medycyna', difficulty: 42, retry: false },
            success: 'saved',
            failure: 'fail_heal'
          },
          {
            id: 'persuade',
            text: 'Przekonaj go, by zdradził położenie bezpiecznego brodu bez walki',
            check: { skill: 'wymowa', difficulty: 40, retry: false },
            success: 'intel',
            failure: 'refuse'
          },
          {
            id: 'loot',
            text: 'Zabierz sakiewkę z żołdem i nie oglądaj się za siebie.',
            goto: 'looted',
            actions: [{ giveMoney: 40 }, { addVar: { dlug: 1 } }]
          },
          { id: 'leave', text: 'Wycofaj się cicho w błoto.' }
        ]
      },
      saved: {
        speaker: 'Ranny Zwiadowca z Ziemi Niczyjej',
        text: '„Niech ci niebo wynagrodzi...” — zwiadowca wręcza ci sakiewkę i wskazuje bezpieczne przejście z dala od cesarskich pik.',
        actions: [{ giveMoney: 32 }, { giveXp: 58 }, { addVar: { wola: 1 } }],
        options: [{ text: 'Ruszaj dalej przez front.' }]
      },
      fail_heal: {
        speaker: 'Ranny Zwiadowca z Ziemi Niczyjej',
        text: 'Bandaż ledwo powstrzymuje krew, ale żołnierz odzyskuje oddech i dziękuje ci za człowieczeństwo.',
        actions: [{ giveXp: 25 }, { giveMoney: 14 }],
        options: [{ text: 'Ruszaj dalej.' }]
      },
      intel: {
        speaker: 'Ranny Zwiadowca z Ziemi Niczyjej',
        text: 'Zwiadowca kreśli w błocie układ posterunków i oddaje ci zapasowy opatrunek za obietnicę przekazania wieści.',
        actions: [{ giveXp: 46 }, { giveItem: { id: 'opatrunek', qty: 2 } }],
        options: [{ text: 'Idź dalej.' }]
      },
      looted: {
        speaker: 'Ranny Zwiadowca z Ziemi Niczyjej',
        text: 'Wojna nie zna litości — odchodzisz z cudzym żołdem w kieszeni.',
        options: [{ text: 'Ruszaj w drogę.' }]
      },
      refuse: {
        speaker: 'Ranny Zwiadowca z Ziemi Niczyjej',
        text: 'Zwiadowca odwraca głowę w stronę mgły i przestaje odpowiadać.',
        options: [{ text: 'Odejdź.' }]
      }
    }
  },

  road_front_woz_amunicyjny: {
    id: 'road_front_woz_amunicyjny',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Porzucony Wóz Amunicyjny',
        text: 'W koleinach spalonego traktu tkwi rozbity wóz taborowy. Na wzgórzu obok widać dym z ogniska maruderów, ale pod mokrą plandeką wozu wciąż błyszczą okute skrzynie z zapasami.',
        options: [
          {
            id: 'sneak',
            text: 'Podkradnij się bezszelestnie i wyciągnij najcenniejsze zapasy',
            check: { skill: 'skradanie', difficulty: 40, retry: false },
            success: 'snuck',
            failure: 'spotted'
          },
          {
            id: 'barter',
            text: 'Zwołaj maruderów z dystansu i zaproponuj szybką wymianę za wolny przejazd',
            check: { skill: 'handel', difficulty: 38, retry: false },
            success: 'bartered',
            failure: 'spotted'
          },
          { id: 'leave', text: 'Nie ryzykuj — omiń wóz łukiem.' }
        ]
      },
      snuck: {
        speaker: 'Porzucony Wóz Amunicyjny',
        text: 'Zwinne dłonie nie wydają ani jednego zgrzytu. Zgarniasz Flaszę oleju, solidny bandaż i zapomniany mieszek kwatermistrza!',
        actions: [
          { giveItem: { id: 'flasza_oleju', qty: 1 } },
          { giveItem: { id: 'opatrunek', qty: 1 } },
          { giveMoney: 26 },
          { giveXp: 54 }
        ],
        options: [{ text: 'Wróć na trakt.' }]
      },
      bartered: {
        speaker: 'Porzucony Wóz Amunicyjny',
        text: 'Maruderzy wolą pewny zysk bez rozlewu krwi — odstępują ci Flaszę oleju i bezpieczne przejście przez parów.',
        actions: [{ giveItem: { id: 'flasza_oleju', qty: 1 } }, { giveXp: 44 }],
        options: [{ text: 'Ruszaj dalej.' }]
      },
      spotted: {
        speaker: 'Porzucony Wóz Amunicyjny',
        text: 'Koło wozu trzeszczy pod ciężarem! Ze wzgórza padają krzyki — musisz szybko odskoczyć w zarośla z pustymi rękami.',
        options: [{ text: 'Wycofaj się na trakt.' }]
      }
    }
  },

  // === AKT IVb–IVc (STOLICA ULFGRÓD) — ROZBUDOWANE SPOTKANIA FABULARNE ===
  road_stolica_przemytnik: {
    id: 'road_stolica_przemytnik',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Nocny Przemytnik w Zaułku',
        text: 'W wąskim przejściu przy murach Ulfgrodu zakapturzony przemytnik otwiera skrzynkę z zagranicznym towarem. „Cicho! Patrol cesarski minął róg minutę temu. Chcesz dobić interesu, czy mam zniknąć w kanałach?”',
        options: [
          {
            id: 'trade',
            text: 'Wytarguj rzadki towar po cenie hurtowej',
            check: { skill: 'handel', difficulty: 40, retry: false },
            success: 'traded',
            failure: 'gone'
          },
          {
            id: 'pick',
            text: 'Wykorzystaj zamieszanie i podejrzyj jego mapę przejść kanałowych',
            check: { skill: 'skradanie', difficulty: 42, retry: false },
            success: 'mapped',
            failure: 'gone'
          },
          {
            id: 'warn',
            text: 'Ostrzeż go przed nadchodzącą zmianą warty bez żądania zapłaty.',
            goto: 'warned',
            actions: [{ giveXp: 40 }, { giveMoney: 16 }, { addVar: { wola: 1 } }]
          },
          { id: 'leave', text: 'Idź dalej swoją drogą.' }
        ]
      },
      traded: {
        speaker: 'Nocny Przemytnik w Zaułku',
        text: 'Przemytnik gwiżdże z uznaniem. „Znasz wartość towaru.” Odkupujesz za bezcen odtrutkę i flaszę dobrego oleju.',
        actions: [
          { giveItem: { id: 'odtrutka', qty: 1 } },
          { giveItem: { id: 'flasza_oleju', qty: 1 } },
          { giveXp: 52 }
        ],
        options: [{ text: 'Zniknij w tłumie.' }]
      },
      mapped: {
        speaker: 'Nocny Przemytnik w Zaułku',
        text: 'Bez jednego słowa zapamiętujesz oznaczenia włazów w Ulfgrodzie i zgarniasz upuszczony mieszek z monetami.',
        actions: [{ giveMoney: 30 }, { giveXp: 56 }],
        options: [{ text: 'Wróć na główną ulicę.' }]
      },
      warned: {
        speaker: 'Nocny Przemytnik w Zaułku',
        text: '„Dług za dług, wędrowcze!” — przemytnik rzuca ci kilkanaście srebrników i znika w ciemnej bramie przed nadejściem straży.',
        options: [{ text: 'Ruszaj dalej.' }]
      },
      gone: {
        speaker: 'Nocny Przemytnik w Zaułku',
        text: 'Przemytnik marszczy brwi, zatrzaskuje skrzynkę i w sekundę rozpływa się w bocznej alejce.',
        options: [{ text: 'Idź dalej.' }]
      }
    }
  },

  road_stolica_celnicy: {
    id: 'road_stolica_celnicy',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Cesarska Kontrola Celna',
        text: 'Na skrzyżowaniu dwóch dzielnic cesarscy celnicy w asyście halabardników zatrzymują przechodniów. „Dokumenty przewozowe albo opłata za broń w murach stolicy — 15 groszy, bez dyskusji!”',
        options: [
          {
            id: 'persuade',
            text: 'Powołaj się na przywilej wędrowców na służbie i zgaś ich zapał argumentami',
            check: { skill: 'wymowa', difficulty: 42, retry: false },
            success: 'talked_out',
            failure: 'must_pay'
          },
          {
            id: 'bribe',
            text: 'Wsuń pisarzowi 15 groszy w dłoń i przejdź bez zbędnych pytań.',
            requires: { money: 15 },
            goto: 'bribed',
            actions: [{ takeMoney: 15 }, { giveXp: 25 }, { addVar: { dlug: 1 } }]
          },
          {
            id: 'detour',
            text: 'Wycofaj się spokojnie i nadrób drogi bocznymi zaułkami.'
          }
        ]
      },
      talked_out: {
        speaker: 'Cesarska Kontrola Celna',
        text: 'Pisarz poprawia okulary i niechętnie macha ręką. „Przepuścić! Nie mamy czasu na spory prawne.” Przechodzisz dumnie z pełną sakiewką.',
        actions: [{ giveXp: 58 }, { addVar: { wola: 1 } }],
        options: [{ text: 'Ruszaj dalej przez Ulfgród.' }]
      },
      must_pay: {
        speaker: 'Cesarska Kontrola Celna',
        text: 'Celnicy nie dają się zwieść — musisz okrążyć całą dzielnicę bocznymi zaułkami, tracąc trochę czasu, ale zachowując sakiewkę.',
        actions: [{ giveXp: 15 }],
        options: [{ text: 'Idź okrężną drogą.' }]
      },
      bribed: {
        speaker: 'Cesarska Kontrola Celna',
        text: 'Monety znikają w rękawie celnika szybciej niż mrugnięcie oka. „Szerokiej drogi, obywatelu.”',
        options: [{ text: 'Przejdź dalej.' }]
      }
    }
  },

  // === AKT V (JARNOWO) — ROZBUDOWANE SPOTKANIA FABULARNE ===
  road_jarnowo_rafa_skarb: {
    id: 'road_jarnowo_rafa_skarb',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Wyrzucona Skrzynia z Rafy',
        text: 'Odpływ odsłonił między czarnymi głazami okutą skrzynię z godłem jarnowskiej floty. Na skarpie powyżej kręcą się już szabrownicy z hakami — za chwilę zejdą na brzeg.',
        options: [
          {
            id: 'sneak',
            text: 'Zejdź cicho po śliskich skałach i otwórz skrzynię przed szabrownikami',
            check: { skill: 'skradanie', difficulty: 42, retry: false },
            success: 'snuck',
            failure: 'too_late'
          },
          {
            id: 'return',
            text: 'Zabezpiecz skrzynię i przekaż jej położenie patrolowi z Przystani.',
            goto: 'returned',
            actions: [{ giveMoney: 30 }, { giveXp: 55 }, { addVar: { wola: 1 } }]
          },
          { id: 'leave', text: 'Zostaw rafę szabrownikom i trzymaj się suchego klifu.' }
        ]
      },
      snuck: {
        speaker: 'Wyrzucona Skrzynia z Rafy',
        text: 'Wyciągasz ze skrzyni sakiewkę srebra i nietkniętą flaszę oleju, zanim szabrownicy zorientują się, że ktoś był tu pierwszy!',
        actions: [{ giveMoney: 42 }, { giveItem: { id: 'flasza_oleju', qty: 1 } }, { giveXp: 60 }],
        options: [{ text: 'Wróć na ścieżkę klifową.' }]
      },
      returned: {
        speaker: 'Wyrzucona Skrzynia z Rafy',
        text: 'Żeglarze z Przystani dziękują za uczciwość — odzyskali księgi pokładowe i wypłacają ci należne znaleźne.',
        options: [{ text: 'Ruszaj dalej brzegiem.' }]
      },
      too_late: {
        speaker: 'Wyrzucona Skrzynia z Rafy',
        text: 'Kamień osuwa się pod butem — szabrownicy podnoszą alarm, więc wycofujesz się bezpiecznie na klif.',
        actions: [{ giveXp: 18 }],
        options: [{ text: 'Idź dalej.' }]
      }
    }
  },

  road_jarnowo_kapliczka_sztormu: {
    id: 'road_jarnowo_kapliczka_sztormu',
    start: 'intro',
    nodes: {
      intro: {
        speaker: 'Kapliczka Sztormu na Klifie',
        text: 'Nad przepaścią stoi słup z drewna wrakowego, owinięty liną okrętową i kośćmi mew. Jarnowscy żeglarze proszą tu morze o spokojny powrót, zanim ruszą w stronę Łysej Skały.',
        options: [
          {
            id: 'decipher',
            text: 'Odczytaj stare znaki nawigacyjne i runy ochronne wyryte w dębinie',
            check: { skill: 'wiedza_tajemna', difficulty: 44, retry: false },
            success: 'deciphered',
            failure: 'unclear'
          },
          {
            id: 'offer',
            text: 'Złóż 10 groszy w zagłębieniu słupa za bezpieczną przeprawę.',
            requires: { money: 10 },
            goto: 'blessed',
            actions: [{ takeMoney: 10 }, { healFull: true }, { addVar: { wola: 1 } }]
          },
          { id: 'leave', text: 'Pochyl głowę przed wiatrem i ruszaj dalej.' }
        ]
      },
      deciphered: {
        speaker: 'Kapliczka Sztormu na Klifie',
        text: 'Znaki ostrzegają przed pulsem Wiru i zdradzają ukrytą niszę z zapasową odtrutką oraz garścią starych monet.',
        actions: [{ giveXp: 62 }, { giveMoney: 24 }, { giveItem: { id: 'odtrutka', qty: 1 } }],
        options: [{ text: 'Ruszaj dalej klifem.' }]
      },
      unclear: {
        speaker: 'Kapliczka Sztormu na Klifie',
        text: 'Sól morska zatarła większość znaków, ale chwila ciszy nad falami uspokaja oddech.',
        actions: [{ giveXp: 22 }],
        options: [{ text: 'Ruszaj dalej.' }]
      },
      blessed: {
        speaker: 'Kapliczka Sztormu na Klifie',
        text: 'Wiatr na chwilę cichnie, a słona bryza przynosi dziwne ukojenie — rany przestają pulsować (pełne HP).',
        options: [{ text: 'Kontynuuj podróż.' }]
      }
    }
  }
};

const EARLY_REGIONS_ONLY = { any: [{ region: 'pogorze' }, { region: 'glusz' }] };

export const ROAD_ENCOUNTER_TRAVEL_EVENTS: OriginTravelEventDef[] = [
  {
    id: 'ev_road_dezerter',
    kind: 'encounter',
    weight: 16,
    once: true,
    if: EARLY_REGIONS_ONLY,
    scenes: [{ id: 'sc_road_dezerter', type: 'dialogue', dialogue: 'road_dezerter' }]
  },
  {
    id: 'ev_road_przemytnicy',
    kind: 'encounter',
    weight: 16,
    once: true,
    if: EARLY_REGIONS_ONLY,
    scenes: [{ id: 'sc_road_przemytnicy', type: 'dialogue', dialogue: 'road_przemytnicy' }]
  },
  {
    id: 'ev_road_kamien_graniczny',
    kind: 'encounter',
    weight: 14,
    once: true,
    if: EARLY_REGIONS_ONLY,
    scenes: [{ id: 'sc_road_kamien_graniczny', type: 'dialogue', dialogue: 'road_kamien_graniczny' }]
  },
  {
    id: 'ev_road_znachor_kram',
    kind: 'encounter',
    weight: 14,
    once: true,
    if: EARLY_REGIONS_ONLY,
    scenes: [{ id: 'sc_road_znachor_kram', type: 'dialogue', dialogue: 'road_znachor_kram' }]
  },
  {
    id: 'ev_road_zasadzka_drzewo',
    kind: 'encounter',
    weight: 15,
    once: true,
    if: EARLY_REGIONS_ONLY,
    scenes: [{ id: 'sc_road_zasadzka_drzewo', type: 'dialogue', dialogue: 'road_zasadzka_drzewo' }]
  },
  {
    id: 'ev_road_kapliczka_wedrowcow',
    kind: 'encounter',
    weight: 14,
    once: true,
    if: EARLY_REGIONS_ONLY,
    scenes: [{ id: 'sc_road_kapliczka_wedrowcow', type: 'dialogue', dialogue: 'road_kapliczka_wedrowcow' }]
  },
  {
    id: 'ev_road_wedrowny_guslarz',
    kind: 'encounter',
    weight: 15,
    once: true,
    if: EARLY_REGIONS_ONLY,
    scenes: [{ id: 'sc_road_wedrowny_guslarz', type: 'dialogue', dialogue: 'road_wedrowny_guslarz' }]
  },
  {
    id: 'ev_road_zawalony_most',
    kind: 'encounter',
    weight: 14,
    once: true,
    if: EARLY_REGIONS_ONLY,
    scenes: [{ id: 'sc_road_zawalony_most', type: 'dialogue', dialogue: 'road_zawalony_most' }]
  },
  {
    id: 'ev_road_nocny_krzyk',
    kind: 'encounter',
    weight: 15,
    once: true,
    if: EARLY_REGIONS_ONLY,
    scenes: [{ id: 'sc_road_nocny_krzyk', type: 'dialogue', dialogue: 'road_nocny_krzyk' }]
  },
  {
    id: 'ev_road_kurhan_straznika',
    kind: 'encounter',
    weight: 14,
    once: true,
    if: EARLY_REGIONS_ONLY,
    scenes: [{ id: 'sc_road_kurhan_straznika', type: 'dialogue', dialogue: 'road_kurhan_straznika' }]
  },
  {
    id: 'ev_road_wataha_wilkow',
    kind: 'attack',
    weight: 18,
    if: EARLY_REGIONS_ONLY,
    scenes: [
      {
        id: 'sc_road_wataha_combat',
        type: 'combat',
        enemies: [{ id: 'wilk', count: 3 }]
      },
      {
        id: 'sc_road_wataha_win',
        type: 'narration',
        if: { flag: 'walka_wygrana' },
        text: 'Wataha rozprasza się w gąszczu. Z pola walki zbierasz cenne skóry i ruszasz dalej w drogę.'
      }
    ]
  },
  {
    id: 'ev_road_gniazdo_zmij',
    kind: 'attack',
    weight: 16,
    if: EARLY_REGIONS_ONLY,
    scenes: [
      {
        id: 'sc_road_zmije_combat',
        type: 'combat',
        enemies: [{ id: 'zmija_lesna', count: 3 }]
      },
      {
        id: 'sc_road_zmije_win',
        type: 'narration',
        if: { flag: 'walka_wygrana' },
        text: 'Żmijowisko cichnie. Między głazami znajdujesz kępę leczniczych ziół i ruszasz dalej.'
      }
    ]
  },
  {
    id: 'ev_road_bandyci_karawana',
    kind: 'attack',
    weight: 18,
    if: EARLY_REGIONS_ONLY,
    scenes: [
      {
        id: 'sc_road_karawana_combat',
        type: 'combat',
        enemies: [
          { id: 'bandyta', count: 2 },
          { id: 'rabus_lucznik', count: 1 }
        ]
      },
      {
        id: 'sc_road_karawana_reward',
        type: 'dialogue',
        if: { flag: 'walka_wygrana' },
        dialogue: 'road_karawana_nagroda'
      },
      {
        id: 'sc_road_karawana_shop',
        type: 'shop',
        if: { flag: 'walka_wygrana' },
        shop: 'kupiec_drogi'
      }
    ]
  },
  {
    id: 'ev_road_kupiec_wedrowny',
    kind: 'encounter',
    weight: 12,
    if: EARLY_REGIONS_ONLY,
    scenes: [
      { id: 'sc_road_kupiec_dlg', type: 'dialogue', dialogue: 'road_kupiec_wedrowny' },
      { id: 'sc_road_kupiec_shop', type: 'shop', shop: 'kupiec_drogi' }
    ]
  },
  {
    id: 'ev_road_handlarz_wedrowny',
    kind: 'encounter',
    weight: 12,
    if: { region: 'pogorze' },
    scenes: [
      { id: 'sc_road_handlarz_wedrowny_dlg', type: 'dialogue', dialogue: 'road_handlarz_wedrowny' },
      { id: 'sc_road_handlarz_wedrowny_shop', type: 'shop', shop: 'handlarz_wedrowny' }
    ]
  },
  {
    id: 'ev_road_kowal_wedrowny',
    kind: 'encounter',
    weight: 12,
    if: EARLY_REGIONS_ONLY,
    scenes: [
      { id: 'sc_road_kowal_wedrowny_dlg', type: 'dialogue', dialogue: 'road_kowal_wedrowny' },
      { id: 'sc_road_kowal_wedrowny_shop', type: 'shop', shop: 'wedrowny_pogorze' }
    ]
  },
  {
    id: 'ev_road_handlarz_glusz',
    kind: 'encounter',
    weight: 12,
    if: { region: 'glusz' },
    scenes: [
      { id: 'sc_road_handlarz_glusz_dlg', type: 'dialogue', dialogue: 'road_handlarz_glusz' },
      { id: 'sc_road_handlarz_glusz_shop', type: 'shop', shop: 'wedrowny_glusz' }
    ]
  },
  // === REGIONALNE SPOTKANIA AKTÓW III–V ===
  {
    id: 'ev_road_gwiazdy_alchemik',
    kind: 'encounter',
    weight: 10,
    if: { region: 'gwiazdy' },
    scenes: [
      { id: 'sc_road_gwiazdy_alchemik_dlg', type: 'dialogue', dialogue: 'road_gwiazdy_alchemik' },
      { id: 'sc_road_gwiazdy_alchemik_shop', type: 'shop', shop: 'wedrowny_gwiazdy' }
    ]
  },
  {
    id: 'ev_road_gwiazdy_patrol_szkla',
    kind: 'attack',
    weight: 10,
    if: { region: 'gwiazdy' },
    scenes: [
      {
        id: 'sc_road_gwiazdy_combat',
        type: 'combat',
        enemies: [{ id: 'straz_szklanna', count: 2 }]
      },
      {
        id: 'sc_road_gwiazdy_win',
        type: 'narration',
        if: { flag: 'walka_wygrana' },
        text: 'Rozbite sylwetki szklanych strażników opadają w popiół. Zbierasz odłamki i idziesz dalej.'
      }
    ]
  },
  {
    id: 'ev_road_front_kantynier',
    kind: 'encounter',
    weight: 10,
    if: { region: 'front' },
    scenes: [
      { id: 'sc_road_front_kantynier_dlg', type: 'dialogue', dialogue: 'road_front_kantynier' },
      { id: 'sc_road_front_kantynier_shop', type: 'shop', shop: 'wedrowny_front' }
    ]
  },
  {
    id: 'ev_road_front_potyczka',
    kind: 'attack',
    weight: 10,
    if: { region: 'front' },
    scenes: [
      {
        id: 'sc_road_front_combat',
        type: 'combat',
        enemies: [{ id: 'szabrownik', count: 2 }]
      },
      {
        id: 'sc_road_front_win',
        type: 'narration',
        if: { flag: 'walka_wygrana' },
        text: 'Szabrownicy pierzchają w błoto. Odzyskujesz zapasy z rozbitego wozu i ruszasz w dalszą drogę.'
      }
    ]
  },
  {
    id: 'ev_road_stolica_informator',
    kind: 'encounter',
    weight: 10,
    once: true,
    if: { region: 'stolica' },
    scenes: [{ id: 'sc_road_stolica_inf_dlg', type: 'dialogue', dialogue: 'road_stolica_informator' }]
  },
  {
    id: 'ev_road_stolica_zasadzka',
    kind: 'attack',
    weight: 10,
    if: { region: 'stolica' },
    scenes: [
      {
        id: 'sc_road_stolica_combat',
        type: 'combat',
        enemies: [
          { id: 'kieszonkowiec', count: 1 },
          { id: 'rzezimieszek_z_portu', count: 1 }
        ]
      },
      {
        id: 'sc_road_stolica_win',
        type: 'narration',
        if: { flag: 'walka_wygrana' },
        text: 'Uliczni opryszkowie uciekają w boczne podwórza, zostawiając porzucony łup.'
      }
    ]
  },
  {
    id: 'ev_road_jarnowo_rozbitek',
    kind: 'encounter',
    weight: 10,
    once: true,
    if: { region: 'jarnowo' },
    scenes: [{ id: 'sc_road_jarnowo_rozb_dlg', type: 'dialogue', dialogue: 'road_jarnowo_rozbitek' }]
  },
  {
    id: 'ev_road_jarnowo_szabrownicy',
    kind: 'attack',
    weight: 10,
    if: { region: 'jarnowo' },
    scenes: [
      {
        id: 'sc_road_jarnowo_combat',
        type: 'combat',
        enemies: [{ id: 'szabrownik_wrakow', count: 2 }]
      },
      {
        id: 'sc_road_jarnowo_win',
        type: 'narration',
        if: { flag: 'walka_wygrana' },
        text: 'Brzeg znów cichnie — zabierasz z wraku kilka przydatnych drobiazgów i ruszasz dalej.'
      }
    ]
  },
  // === 8 NOWYCH JEDNORAZOWYCH SPOTKAŃ FABULARNYCH AKTÓW III–V ===
  {
    id: 'ev_road_gwiazdy_obelisk',
    kind: 'encounter',
    weight: 15,
    once: true,
    if: { region: 'gwiazdy' },
    scenes: [{ id: 'sc_road_gwiazdy_obelisk', type: 'dialogue', dialogue: 'road_gwiazdy_obelisk' }]
  },
  {
    id: 'ev_road_gwiazdy_zbieracz',
    kind: 'encounter',
    weight: 15,
    once: true,
    if: { region: 'gwiazdy' },
    scenes: [{ id: 'sc_road_gwiazdy_zbieracz', type: 'dialogue', dialogue: 'road_gwiazdy_zbieracz' }]
  },
  {
    id: 'ev_road_front_zwiadowca',
    kind: 'encounter',
    weight: 15,
    once: true,
    if: { region: 'front' },
    scenes: [{ id: 'sc_road_front_zwiadowca', type: 'dialogue', dialogue: 'road_front_zwiadowca' }]
  },
  {
    id: 'ev_road_front_woz_amunicyjny',
    kind: 'encounter',
    weight: 15,
    once: true,
    if: { region: 'front' },
    scenes: [{ id: 'sc_road_front_woz_amunicyjny', type: 'dialogue', dialogue: 'road_front_woz_amunicyjny' }]
  },
  {
    id: 'ev_road_stolica_przemytnik',
    kind: 'encounter',
    weight: 15,
    once: true,
    if: { region: 'stolica' },
    scenes: [{ id: 'sc_road_stolica_przemytnik', type: 'dialogue', dialogue: 'road_stolica_przemytnik' }]
  },
  {
    id: 'ev_road_stolica_celnicy',
    kind: 'encounter',
    weight: 15,
    once: true,
    if: { region: 'stolica' },
    scenes: [{ id: 'sc_road_stolica_celnicy', type: 'dialogue', dialogue: 'road_stolica_celnicy' }]
  },
  {
    id: 'ev_road_jarnowo_rafa_skarb',
    kind: 'encounter',
    weight: 15,
    once: true,
    if: { region: 'jarnowo' },
    scenes: [{ id: 'sc_road_jarnowo_rafa_skarb', type: 'dialogue', dialogue: 'road_jarnowo_rafa_skarb' }]
  },
  {
    id: 'ev_road_jarnowo_kapliczka_sztormu',
    kind: 'encounter',
    weight: 15,
    once: true,
    if: { region: 'jarnowo' },
    scenes: [{ id: 'sc_road_jarnowo_kapliczka_sztormu', type: 'dialogue', dialogue: 'road_jarnowo_kapliczka_sztormu' }]
  }
];
