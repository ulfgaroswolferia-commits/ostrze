import type { ActorEntity } from '@ulf/rpg/gameLoop';

export interface AmbientBarkResult {
  npcId: string;
  text: string;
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
  npc_wartownik_buty: [
    'Błoto na Wroniej Górze zżera podeszwy w trzy dni...',
    'Ktoś widział kuriera z nowymi butami dla naszej warty?'
  ],
  npc_furman_wronia: [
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
    'Iskry w powietrzu! Lepiej nie stawiać żelaza na sztorc.'
  ]
};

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

  const lines = [...(NPC_BARKS[npc.id] ?? [])];
  if (phenomenonId && WEATHER_BARKS[phenomenonId]) {
    lines.push(...WEATHER_BARKS[phenomenonId]);
  } else if (timeOfDayId === 'noc' && WEATHER_BARKS.night) {
    lines.push(...WEATHER_BARKS.night);
  }

  const filteredLines =
    lines.length > 1 && lastLine ? lines.filter((line) => line !== lastLine) : lines;
  const text = filteredLines[Math.floor(randomFn() * filteredLines.length) % filteredLines.length];
  if (!text) return null;

  npc.speechBubbleText = text;
  npc.speechBubbleTimer = durationSeconds;
  return { npcId: npc.id, text };
}
