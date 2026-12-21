import type { ActorEntity } from '@ulf/rpg/gameLoop';

export interface AmbientBarkResult {
  npcId: string;
  text: string;
  reactive?: boolean;
}

export interface PairedAmbientExchangeResult {
  speakerAId: string;
  speakerBId: string;
  lineA: string;
  lineB: string;
  replyDelayMs: number;
}

export interface HeroBarkContext {
  wola?: number;
  dlug?: number;
  hpRatio?: number;
  hasBestiaryMastery?: boolean;
  ironWillIntact?: boolean;
}

export interface AmbientBarkParams {
  sceneId: string | null | undefined;
  playerX: number;
  playerY: number;
  npcs: readonly ActorEntity[];
  combatActive: boolean;
  modalOpen: boolean;
  timeOfDayId?: string | null;
  phenomenonId?: string | null;
  flags?: Readonly<Record<string, unknown>> | null;
  heroContext?: HeroBarkContext | null;
  maxDistance?: number;
  durationSeconds?: number;
  lastNpcId?: string | null;
  lastLine?: string | null;
  randomFn?: () => number;
}

const HUB_SCENES = new Set([
  'brzezina_dziedziniec',
  'wilczy_brod',
  'gluszec',
  'obserwatorium',
  'oboz_wronia',
  'ulfgrod',
  'przystan_jarnowo'
]);

const NPC_BARKS: Readonly<Record<string, readonly string[]>> = {
  // === PROLOGUE — BRZEZINA ===
  npc_radogost: [
    'Łokieć wyżej, adepcie — garda ratuje łeb!',
    'Cięcie idzie z biodra, nie z samego nadgarstka.',
    'Kto nie pilnuje oddechu, ten nie dożyje drugiej rundy.'
  ],
  npc_dobrogost: [
    'Olej na klingę i suche onuce — reszta to fanaberie.',
    'Zapasowe bandaże zawsze przy pasie, pamiętaj.',
    'Dobra stal nie wybacza rdzy.'
  ],
  npc_skarimir: [
    'Znowu ciągnie chłodem od traktu...',
    'Mistrz Gnieworad ma dziś wyjątkowo ponurą minę.',
    'Obyśmy nie musieli wyciągać żelaza przed zmierzchem.'
  ],
  npc_wojmir: [
    'Słyszałeś? Na przełęczy widziano cesarski patrol.',
    'Może po treningu uda się wyskoczyć na ciepłą polewkę.'
  ],
  npc_ragnoslawa: [
    'Cisza przed burzą nigdy nie wróży dobrze.',
    'Pilnuj pleców na trakcie — las ma teraz oczy.'
  ],

  // === ACT I — STRAŻNICA WILCZY BRÓD ===
  npc_kowal_zbych: [
    'Żelazo stygnie — kto ma wyszczerbione ostrze, niech podchodzi!',
    'Porządna klinga to pół wygranej na trakcie.',
    'Stuk, puk... i zaraz będzie jak nowa.'
  ],
  npc_szkarad: [
    'Proch musi być suchy, inaczej kula zostanie w lufie.',
    'Olej, lonty, garnek huku — wszystko na ciężkie czasy.'
  ],
  npc_wrzosek: [
    'Ciepła polewka i gęste piwo — prosto z kadzi!',
    'Plotki z całego pogórza, taniej niż za miedziaka.',
    'Zajrzyj do izby, zanim znów lunie.'
  ],
  npc_kramarz_brod: [
    'Świeże zioła, bandaże, suchary na drogę!',
    'Nie ruszaj na szlak z pustym pasem, wędrowcze.'
  ],
  npc_wartownik: [
    'Spokój przy bramie... przynajmniej na razie.',
    'Po zmroku lepiej nie zapuszczać się pod Stary Młyn.',
    'Oczy szeroko — zbóje z przełęczy nie śpią.'
  ],
  npc_ostromir: [
    'Wóz cały, ale bez eskorty przez przełęcz nie ruszę.',
    'Kupiecki chleb ciężki, gdy na traktach wilki i rabusie.'
  ],
  npc_zona_borka: [
    'Żeby tylko Borek wrócił przed nocą...',
    'Woda w studni dziś lodowata.'
  ],
  npc_wszebor: [
    'Każdy miecz w tej strażnicy jest na wagę złota.',
    'Zaglądaj na tablicę zleceń — roboty nie brakuje.'
  ],

  // === ACT II — OSADA GŁUSZEC ===
  npc_kowal_bogdan: [
    'Przynieś gwiezdne żelazo, a wykuję ci ostrze, co upiora przetnie.',
    'Dobra stal śpiewa pod młotem.',
    'Hartuję, ostrzę, wzmacniam pancerz — podejdź!'
  ],
  npc_karczmarz_kogut: [
    '„Pod Zdechłym Kogutem” zawsze ciepło, choć za oknem głusz!',
    'Kufel piwa na rozgrzewkę, wędrowcze?',
    'W Głuszcu każdy ma tajemnicę — najłatwiej ją usłyszeć przy szynkwasie.'
  ],
  npc_kramarz_gluszec: [
    'Towar zza przełęczy! Ostatnie zapasy przed jesienią!',
    'Odtrutki na bagienny jad — nie pożałujesz!'
  ],
  npc_zielarka_znachorka: [
    'Szara trzcina z bagien leczy gorączkę, ale topi nieostrożnych.',
    'Suszę bylicę i krwawnik... przydadzą się na rany.'
  ],
  npc_wartownik_gajowy: [
    'Kłusownicy rozpanoszyli się w borze jak u siebie.',
    'Na Wzgórzu Wartowniczym coś się szykuje — czuję to w kościach.'
  ],
  npc_kopacz_jerzy: [
    'Cmentarz w Głuszcu większy niż sama osada...',
    'Ziemia tu pamięta więcej, niż ludzie chcą przyznać.'
  ],
  npc_mlynarz_radosz: [
    'Długi trzeba spłacać, zanim spadnie pierwszy śnieg.',
    'Wiatr dziś kręci, jakby burza szła znad kopalni.'
  ],
  npc_zona_wdowa_jaga: [
    'Od kiedy spalili osadę za lasem, nikt tu nie śpi spokojnie.',
    'Uważaj na siebie na bagnach, młody.'
  ],
  npc_najemnik_kogut: [
    'Srebro płaci, stal odpowiada. Prosty układ.',
    'Cesarska obława nie żartuje — lepiej miej plan.'
  ],
  npc_soltys_gluszec: [
    'Spokój w osadzie najważniejszy — nie rób mi tu zamieszania.',
    'Kto pomaga Głuszcowi, ten zawsze znajdzie tu dach nad głową.'
  ],

  // === ACT III — OBSERWATORIUM NA SZKLANYM WZGÓRZU ===
  npc_hieronim: [
    'Gwiazdy nie milczą — to my zapomnieliśmy, jak słuchać.',
    'Każdy odłamek z Pola Szkła wciąż pamięta kształt dawnej stacji.',
    'Zajrzyj do notatek, nim ruszysz w stronę Krateru.'
  ],
  npc_brygida: [
    'Gwiezdny metal nie znosi pośpiechu — młot musi znać swój rytm.',
    'Przynieś odłamki rdzenia, a zahartuję ci ostrze jak nigdy dotąd.',
    'Ogień w kuźni nie gaśnie, nawet gdy nad wzgórzem wisi mgła.'
  ],
  npc_tomasz: [
    'Soczewki znów zaszły szronem... a przecież nie ma mrozu.',
    'Na Polu Szkła słychać rezonans nawet w bezwietrzny dzień.',
    'Jeśli ruszysz pod Ruiny Stacji, mogę iść z tobą.'
  ],
  npc_zbieracz_odlamkow: [
    'Uważaj na krawędzie odłamków — tną skórę i rękawice jak brzytwa.',
    'Dobry zysk za czysty kryształ, byle wrócić ze Szczeliny w jednym kawałku.'
  ],
  npc_uczen_hieronima: [
    'Gdzie ja podziałem mój notatnik z pomiarami z zeszłej nocy...',
    'Mistrz Hieronim każe spisywać każdy rozbłysk nad kraterem.'
  ],
  npc_wartownik_obs: [
    'Mgła znów podchodzi pod mur — trzymaj pochodnię wysoko.',
    'Na gościńcu widziano maruderów ciągnących od strony strażnicy.'
  ],
  npc_alchemik_gwiazdy: [
    'Eliksiry, odtrutki na szklany pył i sole rezonansowe — świeża partia!',
    'Kto idzie do Krateru bez mikstury, ten wraca na noszach.'
  ],
  npc_pomocnik_latarnia: [
    'Oliwa w latarniach pachnie dziś ozonem — zły znak przed nocą.',
    'Kot Kometa znowu uciekł na mur i wpatruje się w krater.'
  ],

  // === ACT IVa — OBÓZ NA WRONIEJ GÓRZE ===
  npc_kapitan_front: [
    'Trzymaj broń przy boku — nad Szarą nigdy nie wiadomo, kiedy padnie strzał.',
    'Na tablicy rozkazów czekają zlecenia z obu brzegów rzeki.',
    'Setnik Hauk nie cofnie się ani o krok, dopóki ma proch.'
  ],
  npc_medyczka_dobromila: [
    'Znowu brakuje czystych bandaży i wywaru z krwawnika...',
    'Nie zgrywaj bohatera — przyjdź po opatrunek, zanim stracisz pół krwi.',
    'Ta wojna zbiera żniwo z obu stron, bez różnicy na barwy.'
  ],
  npc_kantyna_gospodarz: [
    'Gorąca kasza ze skwarkami! Lepszego posiłku przed marszem nie znajdziesz.',
    'Żołnierz głodny to żołnierz martwy — usiądź na chwilę.'
  ],
  npc_kowal_polowy: [
    'Wyszczerbiona klinga w okopie to wyrok — dawaj, podkuję od ręki.',
    'Młot wali od świtu, a pikinierzy wciąż przynoszą pogięte napierśniki.'
  ],
  npc_wartownik_butow: [
    'Błoto na Wroniej Górze zżera podeszwy w trzy dni...',
    'Ktoś widział kuriera z nowymi butami dla naszej warty?'
  ],
  npc_furman_front: [
    'Cztery beczki prochu na jednym wozie — jedna iskra i po obozie.',
    'Most na Szarej skrzypi pod każdym kołem.'
  ],
  npc_kantynier_wedrowny: [
    'Towary spod lady! Suchy proch, oliwa i zapasowe lonty!',
    'Ceny frontowe, ale za to towar pewny jak stal.'
  ],
  npc_tomasz_front: [
    'Widzisz? Mówiłem, że jeszcze się spotkamy, kiedy zacznie się prawdziwa wojna.',
    'Uważaj na dym prochowy — w gęstej chmurze strzelcy ślepną.'
  ],
  npc_stary_zolnierz_front: [
    'Przeżyłem trzy wojny i wciąż nie wiem, po co im ten bród.',
    'Trzymaj gardę nisko przeciw pikinierom, a przeżyjesz.'
  ],

  // === ACT IVb — STOLICA ULFGRÓD ===
  npc_hjalmar: [
    'W mojej gospodzie nikt nie pyta o nazwisko — byle sakiewka brzęczała.',
    'Po zmroku w zaułkach krążą węszyciele. Prześpij się, jeśli alarm za wysoki.',
    'Ciepłe piwo z korzeniami — w sam raz na chłód znad rzeki.'
  ],
  npc_pisarz_stolica: [
    'Każdy dekret w tym mieście ma drugie dno i trzecią pieczęć.',
    'Archiwum pamięta imiona, o których pałac wolałby zapomnieć.'
  ],
  npc_smyk: [
    'Psst! Patrole zmieniają wartę po zmroku — wtedy najłatwiej przejść bokiem.',
    'W Ulfgrodzie ściany mają uszy, ale dachy i kanały należą do nas.',
    'Nie pchaj się na wprost koszar, gdy miasto stoi na baczność.'
  ],
  npc_urzednik_skarbu: [
    'Księgi podatkowe się nie zgadzają... ktoś wyciąga srebro z pałacowego skarbca.',
    'Ciszej — tu nawet brukarz może być na żołdzie węszycieli.'
  ],
  npc_straznik_smyka: [
    'Dokumenty do wglądu! Obcy w Ulfgrodzie nie chodzą po nocy bez przepustki.',
    'Kto rozmawia z ulicznikami, ten szybko trafia na listę koszar.'
  ],
  npc_kupiec_ulf_1: [
    'Towary ze Składu Pod Murem! Ostatnie dostawy przed blokadą rzeki!',
    'Dobra cena tylko dziś — jutro cesarski poborca podniesie cło.'
  ],
  npc_mieszczka_ulf_1: [
    'Słyszałeś? W Zaułku Szklarzy znów płoną piece po północy.',
    'Cesarz nie pokazuje się ludowi od tygodni... to nie wróży pokoju.'
  ],
  npc_straznik_ulf_1: [
    'Rozejść się! Żadnych zbiegowisk pod murami pałacu!',
    'Włącz skradanie [C], jeśli nie chcesz przyciągać uwagi patroli.'
  ],

  // === ACT V — PRZYSTAŃ JARNOWO ===
  npc_kapitan_przystani: [
    'Wiatr kręci znad Łysej Skały — nawet stare wilki morskie nie wypływają.',
    'Flota wraków straszy na rafach, a szabrownicy nie mają wstydu.',
    'Sprawdź tablicę zleceń, nim ruszysz w głąb wyspy.'
  ],
  npc_stoczniowiec_hub: [
    'Dobre dębowe wręgi i gęsta smoła — tylko to trzyma kadłub na falach.',
    'Bez gwoździ i prochu stocznia stanie w miejscu.'
  ],
  npc_brygida_wyspa: [
    'Aż tutaj przywiało nas za gwiezdnym żelazem... i dobrze — kuźnia gotowa!',
    'Przed Łysą Skałą sprawdź każdy nit w zbroi i każdą krawędź ostrza.'
  ],
  npc_smyk_jarnowo: [
    'Przeprawa łodzią była gorsza niż kanały Ulfgrodu, ale przynajmniej tu nie ma węszycieli.',
    'Na cmentarzu łodzi widziałem skrzynie z cesarskimi pieczęciami.'
  ],
  npc_marynarz_jar_1: [
    'W nocy nad Łysą Skałą widać fioletową łunę — ryby uciekły z całej zatoki.',
    'Kto wraca z Domu Czarnego Szkła, ten już nigdy nie śpi spokojnie.'
  ],
  npc_marynarz_jar_2: [
    'Hetman Skjeldomir szykuje flotyllę, ale bez prochu ze stoczni daleko nie popłyną.',
    'Ragnar w kuźniach kuje od świtu do nocy — słychać go aż na molo.'
  ],
  npc_wartownik_latarni: [
    'Ogień na latarni ledwo przebija tę słoną mgłę znad raf.',
    'Uważaj na wrakach — Bosman Wraków zebrał tam całą bandę szabrowników.'
  ],
  npc_kupiec_jar: [
    'Linie okrętowe, tran, suchary i stal z wyspiarskich kuźni — podchodź!',
    'Przed finałową wyprawą nie oszczędzaj na eliksirach.'
  ]
};

const WEATHER_BARKS: Readonly<Record<string, readonly string[]>> = {
  night: [
    'Ciemno choć oko wykol — trzymaj się pochodni.',
    'Nocą na szlaku budzą się gorsze rzeczy niż wilki.'
  ],
  ulewa: [
    'Leje jak z cebra, błoto po same kostki!',
    'Przemoknąć do suchej nitki — oto cała nasza pogoda.'
  ],
  mgla_ciszy: [
    'Ta mgła tłumi nawet krzyk... nieswojo tu.',
    'W takiej mgle własnej dłoni nie widać.'
  ],
  burza_iskier: [
    'Iskry w powietrzu! Lepiej nie stawiać żelaza na sztorc.',
    'Niebo trzeszczy od gwiazd — schowaj proch pod płaszcz.'
  ],
  noc_bez_gwiazd: [
    'Ani jednej gwiazdy nad głową... upiory rosną w taką noc w siłę.',
    'Ciemność bez nieba — lepiej nie odchodzić od ognia.'
  ],
  wichura: [
    'Wichura mało dachu nie zerwie — trzymaj kapelusz i płaszcz!',
    'Przy takim wietrze strzała leci, gdzie sama chce.'
  ],
  przymrozek: [
    'Szron ścina trawę — palce grabieją na rękojeści.',
    'Zimno ciągnie od rzeki, aż para idzie z ust.'
  ],
  grad: [
    'Grad tłucze po dachach jak kamienie z procy!',
    'Pod dach, zanim ten lód nabije nam guzów!'
  ],
  zorza_gwiazd: [
    'Spójrz w górę... niebo pali się zielenią i fioletem jak nad kraterem.',
    'Starsi mówią, że zorza budzi dawne runy w kamieniach.'
  ],
  zloty_swit: [
    'Złoty świt nad doliną — na taki poranek warto było dożyć.',
    'Czyste niebo o świcie to dobra wróżba na drogę.'
  ]
};

interface ReactiveStoryBarkEntry {
  flag: string;
  npcIds?: readonly string[];
  lines: readonly string[];
}

const REACTIVE_STORY_BARKS: Readonly<Record<string, readonly ReactiveStoryBarkEntry[]>> = {
  wilczy_brod: [
    {
      flag: 'nora_wykonana',
      lines: [
        'Słyszałeś? Ktoś wybił watahę w Wilczej Norze — trakt wreszcie spokojniejszy!',
        'Basior nie żyje! Kupcy znów odważą się przejeżdżać przez bród.'
      ]
    },
    {
      flag: 'borek_znaleziony',
      npcIds: ['npc_zona_borka', 'npc_wrzosek', 'npc_wartownik', 'npc_wszebor'],
      lines: [
        'Borek żyje! Ludzie mówią, że wyciągnąłeś go z lasu w ostatniej chwili.',
        'Kamień z serca — żona Borka wreszcie przestała wypatrywać pod bramą.'
      ]
    },
    {
      flag: 'odlamek_zebrany',
      npcIds: ['npc_kowal_zbych', 'npc_szkarad', 'npc_wszebor'],
      lines: [
        'Ten odłamek znad młyna ma w sobie dziwny chłód... nie jak zwykła ruda.',
        'Mówią, że znalazłeś kawałek spadłej gwiazdy — kowal aż ręce zaciera.'
      ]
    }
  ],
  gluszec: [
    {
      flag: 'bogdan_gwiezdne_ostrze',
      npcIds: ['npc_kowal_bogdan', 'npc_karczmarz_kogut', 'npc_najemnik_kogut'],
      lines: [
        'Klinga z gwiezdnego żelaza! Cały Głuszec gada o tym, co wyszło spod młota Bogdana.',
        'Takie ostrze nie tylko tnie stal — ono śpiewa w powietrzu.'
      ]
    },
    {
      flag: 'gajowy_zamkniete',
      npcIds: ['npc_wartownik_gajowy', 'npc_soltys_gluszec', 'npc_mlynarz_radosz'],
      lines: [
        'Kłusownicy przepędzeni z boru — wreszcie można wyjść po chrust bez noża w zębach.',
        'Las odetchnął, odkąd pogoniłeś tę bandę ze szlaku.'
      ]
    },
    {
      flag: 'trzcina_oddana',
      npcIds: ['npc_zielarka_znachorka', 'npc_zona_wdowa_jaga', 'npc_karczmarz_kogut'],
      lines: [
        'Wywar z szarej trzciny postawił pół osady na nogi — dobra robota.',
        'Znachorka warzy leki od świtu, odkąd przyniosłeś zioła z bagien.'
      ]
    },
    {
      flag: 'akt2_koniec',
      lines: [
        'Cesarska obława rozbita! W Głuszcu znów można głośno mówić, co się myśli.',
        'W karczmie piją za twoje zdrowie — rozgoniłeś żołdaków aż za przełęcz!'
      ]
    }
  ],
  obserwatorium: [
    {
      flag: 'akt3b_koniec',
      lines: [
        'Pełnomocnik Rdzenia padł... nawet powietrze nad kraterem przestało drżeć.',
        'Słyszałeś tę ciszę od strony Ruin Stacji? Pierwszy raz od lat nikt nie słyszy szeptu.',
        'Hieronim zapisuje wszystko w kronice — dokonałeś czegoś, czego bali się uczeni.'
      ]
    }
  ],
  oboz_wronia: [
    {
      flag: 'akt4a_koniec',
      lines: [
        'Setnik Hauk pokonany! Przeprawa na Szarej otwarta, a obóz wreszcie może odetchnąć.',
        'Wieść o starciu z Haukiem obiegła już oba brzegi — nawet weterani kiwają głową z szacunkiem.',
        'Dobromiła ma dziś mniej rannych niż przez cały zeszły tydzień.'
      ]
    }
  ],
  ulfgrod: [
    {
      flag: 'wodociagi_oczyszczone',
      lines: [
        'Słyszałeś wieści spod kanałów? Ktoś zszedł do Starych Wodociągów i rozbił tamtejszą plagę...',
        'Strażnicy pod bramą szepczą, że w podziemiach Ulfgrodu wreszcie ucichły nocne szmery.',
        'Smyk twierdzi, że pół stolicy mówi już o kimś, kto nie boi się nawet cesarskich podziemi.'
      ]
    }
  ],
  przystan_jarnowo: [
    {
      flag: 'straznik_szkla_pokonany',
      lines: [
        'Strażnik Czarnego Szkła obalony! Droga na Łysą Skałę stoi otworem.',
        'Marynarze mówią, że czarna łuna nad wyspą przygasła po twojej walce w Domu Szkła.',
        'Przed samym Wirem nawet kapitan Wars nie żałuje najlepszej okowity za takie zwycięstwo.'
      ]
    }
  ]
};

interface PairedExchangeSpec {
  speakerAId: string;
  speakerBId: string;
  exchanges: ReadonlyArray<readonly [string, string]>;
}

const HUB_PAIRED_EXCHANGES: Readonly<Record<string, readonly PairedExchangeSpec[]>> = {
  brzezina_dziedziniec: [
    {
      speakerAId: 'npc_skarimir',
      speakerBId: 'npc_wojmir',
      exchanges: [
        ['Czujesz ten chłód od bramy, Wojmirze?', 'Czuję. I wcale mi się nie podoba przed zmierzchem.'],
        ['Radogost znowu da nam wycisk na placu.', 'Byle nie na pusty żołądek — polewka jeszcze ciepła.']
      ]
    },
    {
      speakerAId: 'npc_radogost',
      speakerBId: 'npc_dobrogost',
      exchanges: [
        ['Młodzi wciąż opuszczają gardę przy drugim cięciu.', 'To im przypomnij kijem, zanim zrobi to zbój na trakcie.']
      ]
    }
  ],
  wilczy_brod: [
    {
      speakerAId: 'npc_kowal_zbych',
      speakerBId: 'npc_szkarad',
      exchanges: [
        ['Twój proch znowu śmierdzi na cały dziedziniec, Szkaradzie!', 'Śmierdzi zwycięstwem, Zbychu — kula leci dalej niż młot!'],
        ['Podać ci kleszcze czy znowu dłubiesz przy zamku?', 'Zostaw, jeszcze iskra przeskoczy i polecimy pod dach!']
      ]
    },
    {
      speakerAId: 'npc_wrzosek',
      speakerBId: 'npc_wszebor',
      exchanges: [
        ['Komendancie, jak tam na trakcie — ciszej dziś?', 'Cisza przed wilkami, Wrzosku. Miej oko na przyjezdnych.']
      ]
    }
  ],
  gluszec: [
    {
      speakerAId: 'npc_kowal_bogdan',
      speakerBId: 'npc_karczmarz_kogut',
      exchanges: [
        ['Nalej ciemnego po robocie, bo w gardle sam popiół!', 'Kufel już czeka, Bogdanie — byleś młota na ławie nie zostawił.']
      ]
    },
    {
      speakerAId: 'npc_zielarka_znachorka',
      speakerBId: 'npc_zona_wdowa_jaga',
      exchanges: [
        ['Znowu mgła ciągnie od bagien, Jago.', 'Byle tylko utopce nie podeszły pod same opłotki...']
      ]
    }
  ],
  obserwatorium: [
    {
      speakerAId: 'npc_hieronim',
      speakerBId: 'npc_brygida',
      exchanges: [
        ['Odłamki znów drżą w kuźni, Brygido?', 'Aż szczypce brzęczą, Mistrzu — coś w Kraterze nie śpi.']
      ]
    },
    {
      speakerAId: 'npc_tomasz',
      speakerBId: 'npc_uczen_hieronima',
      exchanges: [
        ['Spisałeś dzisiejsze rozbłyski nad Polem Szkła?', 'Tak, ale połowy nie umiem nawet nazwać...']
      ]
    }
  ],
  oboz_wronia: [
    {
      speakerAId: 'npc_kapitan_front',
      speakerBId: 'npc_medyczka_dobromila',
      exchanges: [
        ['Jak z zapasem bandaży, Dobromiło?', 'Kurczy się szybciej niż wasz proch, kapitanie.']
      ]
    },
    {
      speakerAId: 'npc_kowal_polowy',
      speakerBId: 'npc_kantyna_gospodarz',
      exchanges: [
        ['Masz jeszcze ciepłą kaszę dla kowala?', 'Dla ciebie zawsze — bez ostrzy daleko nie zajdziemy.']
      ]
    }
  ],
  ulfgrod: [
    {
      speakerAId: 'npc_hjalmar',
      speakerBId: 'npc_smyk',
      exchanges: [
        ['Znowu patrole węszą pod karczmą, Smyku.', 'Spokojnie, Hjalmarze — znam trzy przejścia, o których nie mają pojęcia.']
      ]
    },
    {
      speakerAId: 'npc_pisarz_stolica',
      speakerBId: 'npc_urzednik_skarbu',
      exchanges: [
        ['Zgadzają ci się pieczęcie z tego tygodnia?', 'Ciszej... tu nawet mury mają uszy.']
      ]
    }
  ],
  przystan_jarnowo: [
    {
      speakerAId: 'npc_kapitan_przystani',
      speakerBId: 'npc_stoczniowiec_hub',
      exchanges: [
        ['Kiedy skończycie łatać burtę przy molo?', 'Jak tylko dotrą gwoździe i smoła, kapitanie Warsie.']
      ]
    },
    {
      speakerAId: 'npc_marynarz_jar_1',
      speakerBId: 'npc_marynarz_jar_2',
      exchanges: [
        ['Widziałeś wczoraj tę łunę nad Łysą Skałą?', 'Widziałem... i od razu sprawdziłem, czy kotwica dobrze trzyma.']
      ]
    }
  ]
};

function computeFacingToward(dx: number, dy: number): ActorEntity['direction'] {
  if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return 4;
  const ang = Math.atan2(dy, dx);
  const octant = Math.round((ang / (Math.PI * 2)) * 8);
  return (((octant + 2) % 8 + 8) % 8) as ActorEntity['direction'];
}

export function tryTriggerPairedAmbientExchange(params: {
  sceneId: string | null | undefined;
  playerX: number;
  playerY: number;
  npcs: readonly ActorEntity[];
  combatActive: boolean;
  modalOpen: boolean;
  maxDistance?: number;
  maxPairDistance?: number;
  durationSeconds?: number;
  replyDelayMs?: number;
  lastLine?: string | null;
  randomFn?: () => number;
}): PairedAmbientExchangeResult | null {
  const {
    sceneId,
    playerX,
    playerY,
    npcs,
    combatActive,
    modalOpen,
    maxDistance = 12,
    maxPairDistance = 7,
    durationSeconds = 3.6,
    replyDelayMs = 2600,
    lastLine = null,
    randomFn = Math.random
  } = params;

  if (combatActive || modalOpen || !sceneId || !HUB_SCENES.has(sceneId)) {
    return null;
  }

  const pairSpecs = HUB_PAIRED_EXCHANGES[sceneId];
  if (!pairSpecs || pairSpecs.length === 0) return null;

  const npcById = new Map<string, ActorEntity>();
  for (const n of npcs) {
    if (n.combat?.isHostile || (n.combat && !n.combat.isAlive)) continue;
    if (n.speechBubbleText) continue;
    npcById.set(n.id, n);
  }

  const validPairs: Array<{ a: ActorEntity; b: ActorEntity; exchanges: readonly (readonly [string, string])[] }> = [];
  for (const spec of pairSpecs) {
    const a = npcById.get(spec.speakerAId);
    const b = npcById.get(spec.speakerBId);
    if (!a || !b) continue;
    const pairDist = Math.hypot(a.tileX - b.tileX, a.tileY - b.tileY);
    if (pairDist > maxPairDistance) continue;
    const minPlayerDist = Math.min(
      Math.hypot(a.tileX - playerX, a.tileY - playerY),
      Math.hypot(b.tileX - playerX, b.tileY - playerY)
    );
    if (minPlayerDist > maxDistance) continue;
    validPairs.push({ a, b, exchanges: spec.exchanges });
  }

  if (validPairs.length === 0) return null;

  const chosen = validPairs[Math.floor(randomFn() * validPairs.length) % validPairs.length];
  const filteredExchanges =
    chosen.exchanges.length > 1 && lastLine
      ? chosen.exchanges.filter(([lineA]) => lineA !== lastLine)
      : chosen.exchanges;
  const [lineA, lineB] =
    filteredExchanges[Math.floor(randomFn() * filteredExchanges.length) % filteredExchanges.length];

  // Turn both NPCs to face each other and pause their micro-patrols for a natural chat
  chosen.a.path = [];
  chosen.b.path = [];
  chosen.a.direction = computeFacingToward(chosen.b.x - chosen.a.x, chosen.b.y - chosen.a.y);
  chosen.b.direction = computeFacingToward(chosen.a.x - chosen.b.x, chosen.a.y - chosen.b.y);

  chosen.a.speechBubbleText = lineA;
  chosen.a.speechBubbleTimer = durationSeconds;

  return {
    speakerAId: chosen.a.id,
    speakerBId: chosen.b.id,
    lineA,
    lineB,
    replyDelayMs
  };
}

const HERO_STATE_BARKS = {
  wounded: [
    'Człowieku, ledwo stoisz na nogach! Opatrz rany, zanim wyjdziesz za bramę.',
    'Krwawisz — usiądź przy ogniu i przełknij coś ciepłego, nim padniesz.',
    'Z takimi ranami nie ruszaj na szlak. Zioła albo medyk, natychmiast.'
  ],
  highWola: [
    'Ludzie tu szepczą, że dotrzymujesz słowa. Rzadka rzecz w tych czasach.',
    'Dobrze widzieć kogoś, kto nie sprzedał honoru za garść miedziaków.',
    'Przy tobie człowiek jakoś spokojniej śpi — wiesz, po której stoisz stronie.'
  ],
  highDlug: [
    'Miej ręce na widoku, wędrowcze. Wiemy, jak załatwiasz sprawy na trakcie.',
    'Lepiej nie wchodzić ci w drogę... ale tu pilnujemy porządku.',
    'Z takim długiem na sumieniu nawet cień za tobą chodzi ostrożniej.'
  ],
  bestiaryMaster: [
    'Słyszałem, że znasz słabości bestii lepiej niż starzy łowcy z pogórza.',
    'Ponoć potwory z lasów i bagien same schodzą ci z drogi!',
    'Jak na szlaku znowu zawyją bestie, wiemy, kogo wołać.'
  ],
  ironWill: [
    'Mówią, że idziesz przez ten świat bez drugiego podejścia... masz nerwy ze stali.',
    'Żelazna wola, mówisz? Oby cię nigdy nie zawiodła.'
  ]
} as const;

const NOCTURNAL_HUB_BARKS: readonly string[] = [
  'Przy ogniu w nocy zawsze łatwiej o prawdę niż w samo południe.',
  'Kufel ciemnego grzeje kości, gdy za palisadą wyje nocny wiatr.',
  'Po zmroku lepiej stąpać cicho — cienie na gościńcu mają długie uszy.',
  'Strażnicy rozpalili pochodnie. Dopóki ogień trwa, osada jest bezpieczna.'
];

export function tryTriggerAmbientBark(params: AmbientBarkParams): AmbientBarkResult | null {
  const {
    sceneId,
    playerX,
    playerY,
    npcs,
    combatActive,
    modalOpen,
    timeOfDayId,
    phenomenonId,
    flags = null,
    heroContext = null,
    maxDistance = 11,
    durationSeconds = 4.2,
    lastNpcId = null,
    lastLine = null,
    randomFn = Math.random
  } = params;

  if (combatActive || modalOpen || !sceneId || !HUB_SCENES.has(sceneId)) {
    return null;
  }

  const candidates = npcs.filter((npc) => {
    if (npc.combat?.isHostile) return false;
    if (npc.combat && !npc.combat.isAlive) return false;
    // Never overwrite an active bark or a permanent quest marker bubble
    if (npc.speechBubbleText) return false;
    const pool = NPC_BARKS[npc.id];
    if (!pool || pool.length === 0) return false;
    const dist = Math.hypot(npc.tileX - playerX, npc.tileY - playerY);
    return dist <= maxDistance;
  });

  if (candidates.length === 0) return null;

  const preferred =
    candidates.length > 1 && lastNpcId
      ? candidates.filter((n) => n.id !== lastNpcId)
      : candidates;
  const pickPool = preferred.length > 0 ? preferred : candidates;
  const npc = pickPool[Math.floor(randomFn() * pickPool.length) % pickPool.length];

  // Priority 1: Reactive hero-state pool (wounds, Wola/Dług reputation, Bestiary Mastery, Iron Will)
  if (heroContext) {
    const heroLines: string[] = [];
    const wola = heroContext.wola ?? 0;
    const dlug = heroContext.dlug ?? 0;
    if (typeof heroContext.hpRatio === 'number' && heroContext.hpRatio > 0 && heroContext.hpRatio < 0.45) {
      heroLines.push(...HERO_STATE_BARKS.wounded);
    }
    if (wola >= 3 && wola > dlug) {
      heroLines.push(...HERO_STATE_BARKS.highWola);
    } else if (dlug >= 3 && dlug > wola) {
      heroLines.push(...HERO_STATE_BARKS.highDlug);
    }
    if (heroContext.hasBestiaryMastery) {
      heroLines.push(...HERO_STATE_BARKS.bestiaryMaster);
    }
    if (heroContext.ironWillIntact) {
      heroLines.push(...HERO_STATE_BARKS.ironWill);
    }
    if (heroLines.length > 0 && randomFn() < 0.42) {
      const filteredHero =
        heroLines.length > 1 && lastLine ? heroLines.filter((line) => line !== lastLine) : heroLines;
      const text =
        filteredHero[Math.floor(randomFn() * filteredHero.length) % filteredHero.length];
      if (text) {
        npc.speechBubbleText = text;
        npc.speechBubbleTimer = durationSeconds;
        return { npcId: npc.id, text, reactive: true };
      }
    }
  }

  // Priority 2: Reactive story pool (~45% chance) when major story/world flags are active in this hub
  if (flags) {
    const reactiveSpecs = REACTIVE_STORY_BARKS[sceneId] ?? [];
    const reactiveLines: string[] = [];
    for (const entry of reactiveSpecs) {
      if (!flags[entry.flag]) continue;
      if (entry.npcIds && !entry.npcIds.includes(npc.id)) continue;
      reactiveLines.push(...entry.lines);
    }
    if (reactiveLines.length > 0 && randomFn() < 0.45) {
      const filteredReactive =
        reactiveLines.length > 1 && lastLine
          ? reactiveLines.filter((line) => line !== lastLine)
          : reactiveLines;
      const text =
        filteredReactive[Math.floor(randomFn() * filteredReactive.length) % filteredReactive.length];
      if (text) {
        npc.speechBubbleText = text;
        npc.speechBubbleTimer = durationSeconds;
        return { npcId: npc.id, text, reactive: true };
      }
    }
  }

  const lines = [...(NPC_BARKS[npc.id] ?? [])];
  if (phenomenonId && WEATHER_BARKS[phenomenonId]) {
    lines.push(...WEATHER_BARKS[phenomenonId]);
  } else if (timeOfDayId === 'noc') {
    if (WEATHER_BARKS.night) lines.push(...WEATHER_BARKS.night);
    lines.push(...NOCTURNAL_HUB_BARKS);
  }

  const filteredLines =
    lines.length > 1 && lastLine ? lines.filter((line) => line !== lastLine) : lines;
  const text = filteredLines[Math.floor(randomFn() * filteredLines.length) % filteredLines.length];
  if (!text) return null;

  npc.speechBubbleText = text;
  npc.speechBubbleTimer = durationSeconds;
  return { npcId: npc.id, text, reactive: false };
}
