# Kompletna Specyfikacja Modeli 3D w Blenderze — Wszystkie Postacie, NPC, Bestie, Przeciwnicy i Bossowie (Ostrze 2.5D)

Dokument stanowi **kompletną biblię produkcyjną 3D (Blender 4.2 LTS+)** dla **wszystkich** aktorów występujących w grze **Ostrze** — od Prologu, przez Akt I (Wilczy Bród i Pogórze) i Akt II (Głuszec, Bagna, Kopalnia), aż po Akt III i Finał (Cesarstwo, Jarnowo, Rdzeń, Wir i Istota zza Gwiazd).

> **Powiązany dokument:** Wcześniejsza specyfikacja prototypowa dwóch modeli znajduje się w [SPECYFIKACJA_BLENDER_3D_POSTACI.md](file:///C:/Users/jgorski/Projekty/ostrze/docs/SPECYFIKACJA_BLENDER_3D_POSTACI.md). Niniejszy plik rozszerza ją na **100% obsady całej gry** i wprowadza **system wspólnych rigów bazowych**, który drastycznie przyspiesza produkcję.

---

## 1. Dlaczego pełne 3D w Blenderze to najlepsze rozwiązanie dla płynnych animacji?

**Tak — przejście na pełne modele 3D z Blendera jest zdecydowanie najlepszą decyzją pod względem jakości animacji, spójności wizualnej i skalowalności projektu.**

Obecnie silnik gry (PixiJS 8) używa pojedynczych grafik 2D (`_front.webp` / `_back.webp`) i syntetyzuje ruch metodą cięcia warstw 2D (*cut-out warping* w `painterlySpriteAnimator.ts`). Choć działa to jako rozwiązanie tymczasowe, ma twarde ograniczenia: brakuje prawdziwego skrętu bioder, naturalnego zginania łokci i kolan w 3D, płynnego falowania płaszczy, prawdziwego galopu czworonogów oraz pełnych 8 kierunków bez „przeskakiwania” broni między rękami przy odbiciu lustrzanym.

### Rekomendowany pipeline: **Full 3D w Blenderze → Wypalanie 8-kierunkowych Sprite Sheetów (Ścieżka A) + Archiwum `.glb` (Ścieżka B)**

| Cecha | Ścieżka A: **3D → Pre-rendered 2.5D Sprite Sheets** *(DOMYŚLNA DLA SILNIKA PIXIJS)* | Ścieżka B: **Real-time 3D (`.glb` w WebGL)** *(PRZYSZŁOŚCIOWA)* |
| :--- | :--- | :--- |
| **Źródło** | Pełne, zrigowane modele 3D w Blenderze (`.blend`) z klipami animacji NLA | Dokładnie te same modele 3D wyeksportowane jako `.glb` |
| **Jakość animacji** | **Prawdziwa płynność 3D** (12–24 FPS w arkuszach `.webp`), pełne 8 kierunków (360°), zero artefaktów 2D | 60 FPS + płynny blending między klipami |
| **Spójność malarska** | **100%** — filtr Kuwahara w kompozytorze Blendera + prawdziwe **Normal Mapy** wypalone z 3D idealnie stapiają postać z ręcznie malowanym terenem i propami | Wymaga osobnego shaderu *painterly* i złożonego sortowania głębi z 2D propami |
| **Wydajność** | Maksymalna na desktopie i telefonach, błyskawiczny start sceny | Wyższy narzut GPU/VRAM |
| **Wzór z branży** | *Diablo II*, *Pillars of Eternity*, *Factorio*, *Hades* | *Wartales*, *Pathfinder: Wrath of the Righteous* |

**Kluczowa zaleta:** Budując każdy model w pełnym 3D w Blenderze według tej specyfikacji, **jednocześnie** zyskujemy:
1. Gotowe, ultragładkie animacje 8-kierunkowe + mapy normalnych do obecnego silnika PixiJS 2.5D.
2. Kompletne, czyste pliki `.glb` gotowe na ewentualną przesiadkę na real-time 3D lub podgląd 3D w Karcie Postaci / Bestiariuszu.

---

## 2. Architektura Produkcji: System 8 Wspólnych Rigów Bazowych

Aby wyprodukować **ponad 55 unikalnych postaci, NPC, bestii i bossów** bez modelowania i animowania każdego szkieletu od zera, wszystkie modele w grze opierają się na **8 standardowych rigach bazowych**. Animacje (`Walk`, `Run`, `Idle`, `Attack`, `Hit`, `Death`) przygotowuje się **raz na rig bazowy**, a następnie retargetuje / kopiuje na wszystkie postacie korzystające z tego samego szkieletu (z drobnymi poprawkami na unikalną broń lub płaszcz).

| ID Rigu Bazowego | Typ anatomiczny | Przykłady użycia | Liczba modeli |
| :--- | :--- | :--- | :---: |
| **`RIG_Human_Male`** | Dorosły mężczyzna (`1.75–2.00 m`) | Bohater, NPC mężczyźni, Bandyci, Żołnierze Cesarstwa, Jarnowo, Kult Rdzenia, Herszt, Pełnomocnik | ~36 |
| **`RIG_Human_Female`** | Dorosła kobieta (`1.66–1.74 m`) | Ragnosława, Żona Borka, Zielarka / Halina, Wieśniaczka | 4 |
| **`RIG_Human_Child`** | Dziecko (`1.25 m`) | Córka Borka | 1 |
| **`RIG_Quadruped_Canine`** | Czworonóg psowaty (`0.75–1.00 m` w kłębie) | Wilk, Basior (Boss), Pies Burek | 3 |
| **`RIG_Quadruped_Boar`** | Masywny czworonóg racicowy (`0.90 m` w kłębie) | Dzik / Odyniec | 1 |
| **`RIG_Serpent`** | Wąż (łańcuch 14–18 kości kręgosłupa) | Żmija Leśna | 1 |
| **`RIG_Creature_Hunched`** | Zgarbiony humanoid / stwór (`0.85–2.00 m`) | Utopiec, Pradawny Topielec (Boss), Skrzat-Złośnik, Nieśpiący | 4 |
| **`RIG_Ethereal_Floating`** | Lewitująca zjawa / obca istota (`1.40–2.25 m`) | Błędnik, Upiór Zwiadowca/Schodów, Upiór Nocy (Boss), Sługa Wiru, Istota zza Gwiazd (Boss) | 5 |

---

## 3. Globalne Standardy Techniczne (Obowiązkowe dla WSZYSTKICH Modeli)

### 3.1. Środowisko, Skala, Osie i Origin
- **Wersja Blendera:** `Blender 4.2 LTS` lub nowszy.
- **Jednostki:** metryczne (`Unit Scale = 1.0`, `1 BU = 1 metr`).
- **Orientacja:** przód postaci w **`-Y`**, góra w **`+Z`**, prawa strona postaci w **`-X`**.
- **Origin / Pivot (`0, 0, 0`):** dokładnie na płaszczyźnie ziemi (`Z = 0.0`), między stopami/łapami (dla istot lewitujących: rzut środka masy na ziemię `Z = 0.0`, a sama bryła unosi się na wysokości `Z = 0.25–0.45 m`).
- **Czystość sceny:** wszystkie meshe przed rigowaniem muszą mieć `Apply All Transforms` (`Scale = 1, 1, 1`, `Rotation = 0, 0, 0`), zero n-gonów w strefach zgięć, czyste UV bez nakładania (poza symetrycznymi drobnymi elementami typu nity/paski).
- **Węzły broni (Sockets):** każdy rig humanoidalny posiada kości pomocnicze `socket_hand_R`, `socket_hand_L`, `socket_back`, `socket_hip_L`, co pozwala błyskawicznie wymieniać broń (miecz, topór, pałka, włócznia, łuk, kusza, rusznica, młot, bicz) bez przebudowywania rigu.

### 3.2. Kamera Izometryczna 2:1 (Zgodna z `IsoSceneView`)
Silnik Ostrza używa kafelków `TILE_WIDTH = 128 px`, `TILE_HEIGHT = 64 px` (projekcja diamentowa 2:1):
- **Typ kamery:** `Orthographic` (zero dystorsji perspektywicznej).
- **Kąt elewacji (oś X):** **`60°`** (`30°` nad horyzontem, $\sin(30^\circ) = 0.5$).
- **8 kierunków (turntable co 45° wokół osi Z):**
  - `0: E` (3/4 tył-prawo), `1: SE` (prawo), `2: S` (**3/4 przód-prawo — ujęcie wzorcowe**), `3: SW` (przód), `4: W` (3/4 przód-lewo), `5: NW` (lewo), `6: N` (3/4 tył-lewo), `7: NE` (tył).
- **Kadrowanie przy renderowaniu klatek:**
  - Render źródłowy: **`512×512 px`** (dla bossów z długą bronią: `512×512` lub `640×640`), docelowy downscale do **`256×256 px`** (WebP, jakość `0.88–0.90`).
  - Sylwetka w spoczynku zajmuje **72–82% wysokości kadru** (zostawiamy margines na zamachy długą bronią, wyskoki i płaszcze, żeby nic nie było ucięte na krawędzi klatki!).
  - **Tło:** `Film → Transparent = ON`, **BEZ cienia na podłożu** (cień kontaktowy i dynamiczne oświetlenie generuje silnik).
  - **Dodatkowy pass (opcjonalny, wysoce zalecany):** eksport **Normal Map** (World/View Space) w tym samym rozmiarze dla pełnej integracji z `deferredPipeline.ts`.

### 3.3. Biblia Stylu „Ostrze Painterly 3D” (Zero „Plastikowego CGI”)
- **Kierunek artystyczny:** mroczne, surowe słowiańskie dark-fantasy (*Wiedźmin 3* / *Wartales* / *Pillars of Eternity*). Realistyczne proporcje (~7.5 głowy dla dorosłego człowieka). **Zakazane:** proporcje chibi/anime, kreskówkowe grube kontury, przesadzone pancerze fantasy, czysty plastikowy połysk.
- **Materiały PBR:**
  - Tkaniny (len, wełna, płaszcze, bandaż): `Roughness 0.85–0.96`, `Metallic 0.0`, wyraźny splot i przybrudzenia błotem u dołu.
  - Skóra (buty, przeszywanica, paski): `Roughness 0.65–0.82`, jaśniejsze przetarcia na krawędziach (*edge wear*).
  - Futro i sierść: **rzeźbione kępki + low-poly karty futra (*hair cards*)** — NIE używać Blender Hair Particles! `Roughness 0.78–0.90`, `Sheen 0.25–0.35`.
  - Stal i żelazo: matowa, lekko zaśniedziała — `Metallic 0.80–0.90`, `Roughness 0.36–0.52`.
  - Miedź / mosiądz (Kult Rdzenia): patynowana — `Metallic 0.85`, `Roughness 0.38–0.55`.
  - Czarne szkło / obsydian (Istota i Przybysze Wiru): głęboki antracyt/czerń `#0F1218` z chłodnym odbiciem `Roughness 0.14–0.24`, `IOR 1.52`, delikatne wewnętrzne żyłkowanie cyjanowo-fioletowe (subtelne, nie neonowe!).
  - Istoty eteryczne (`blednik`, `upior`, `sluga_wiru`): **twarda, czytelna ciemna sylwetka** (kości, zbutwiałe szaty, ciemny rdzeń) z nasyconym światłem w środku — **zero rozmytych białych mgiełek na krawędziach**.
- **Czytelność izometryczna:** wmalowane delikatne **Ambient Occlusion** w teksturę `BaseColor` (fałdy, pod pachami, kołnierz, pas), detale (klamry, ostrza, szwy, pasy) powiększone o ~15% względem hiperrealizmu, by były czytelne przy wysokości `60–100 px` na ekranie.
- **Oświetlenie wypalające (`Neutral Overcast Slavic Light`):** miękki Sun/Area z góry-przodu-lewej (`Azimuth 35°`, `Elevation 55°`, `#F4F0E8`) + delikatne HDRI pochmurnego nieba (`Strength 0.45`). W kompozytorze opcjonalny pass **Kuwahara (Anisotropic, Size 2–3 px)** przed downscale'em do `256×256`.

---

## 4. Standardowe Zestawy Animacji (Klipy NLA, 24 FPS, In-Place)

Wszystkie cykle lokomocji (`Walk`, `Run`, `Stealth_Walk`, `Run_Gallop`, `Slither`, `Glide`) **MUSZĄ być animowane w miejscu (*in-place*)** — bez przesuwania kości `root` w przestrzeni — oraz idealnie zapętlać się (klatka końcowa = klatka początkowa).

### Zestaw `ANIM_HERO` (12 klipów — Główny Bohater)
| Klip NLA | Klatki (24 FPS) | Pętla | Opis |
| :--- | :---: | :---: | :--- |
| `Idle_Explore` | 48 | Tak | Spokojny oddech, przenoszenie ciężaru, delikatny ruch broni i płaszcza |
| `Idle_Combat` | 36 | Tak | Niska garda bojowa, broń w gotowości, szybszy oddech |
| `Walk` | 24 | Tak | Naturalny marsz z przeciwskrętem barków i bioder |
| `Run` | 16 | Tak | Dynamiczny bieg (pochylenie ~12°), mocne wybicie, falowanie płaszcza |
| `Stealth_Walk` | 28 | Tak | Niski, skradający się krok (`[C]`), ciche stawianie stóp |
| `Attack_Sword` | 20 | Nie | Wind-up (1–5) → szerokie cięcie po łuku z wypadem (6–12) → powrót (13–20) |
| `Attack_Spear` | 20 | Nie | Cofnięcie włóczni oburącz (1–5) → dalekie pchnięcie (6–12) → powrót (13–20) |
| `Attack_Bow` | 24 | Nie | Uniesienie i naciąg cięciwy (`bow_string`, 1–10) → strzał i odrzut (11–16) → powrót (17–24) |
| `Guard_Block` | 16 | Tak | Stabilna zastawa bronią w poprzek tułowia |
| `Dodge_Sidestep` | 14 | Nie | Szybki uskok w bok z obniżeniem sylwetki |
| `Hit_Recoil` | 12 | Nie | Szarpnięcie barków i głowy w tył + odzyskanie równowagi |
| `Death_Collapse` | 24 | Nie | Ugięcie kolan i upadek na bok/plecy, płaska poza na `Z = 0` |

### Zestaw `ANIM_NPC_CIVIL` (6 klipów — NPC Fabularni i Cywilni)
- `Idle_Stand` (48 kl., pętla) — naturalny oddech, drobny ruch głowy i dłoni z atrybutem (dzban, młot, sakwa, laska).
- `Talk_Gesture` (36 kl., pętla) — naturalna gestykulacja rozmowy do scen dialogowych.
- `Work_Ambient` (48 kl., pętla) — opcjonalna czynność na mapie (kucie, przeglądanie zwoju, opieranie się na lasce, wycieranie kufla).
- `Walk` (24 kl., pętla) — spokojny chód (patrole, chowanie się do schronienia przed deszczem/nocą).
- `Flee_Panic` (16 kl., pętla) — nerwowy bieg ucieczki.
- `Corpse_Pose` (1 kl. statyczna — wymagana dla Skarimira, Ragnosławy, Wojmira oraz opcjonalnie innych) — bezwładne ciało leżące na `Z = 0`.

### Zestaw `ANIM_HUMAN_MELEE` (9 klipów — Zbrojni, Bandyci, Żołnierze, Strażnicy)
- `Idle_Explore` (48 kl., pętla), `Idle_Combat` (36 kl., pętla), `Walk` (24 kl., pętla), `Run` (16 kl., pętla).
- `Attack_Primary` (20 kl., nie) — zamach bronią główną (miecz / topór / pałka / pika / młot / bicz).
- `Attack_Heavy_Telegraph` (28 kl., nie) — wyraźny, czytelny zamach specjalny (telegraf `⚠️` dla elity i bossów).
- `Guard_Block` (16 kl., pętla), `Hit_Recoil` (12 kl., nie), `Death_Collapse` (24 kl., nie).

### Zestaw `ANIM_HUMAN_RANGED` (8 klipów — Łucznicy, Kusznicy, Strzelcy z Rusznicą)
- `Idle_Combat` (36 kl., pętla), `Walk` (24 kl., pętla), `Run` (16 kl., pętla).
- `Attack_Ranged` (24 kl., nie) — naciąg łuku / wycelowanie kuszy / wystrzał z rusznicy z wyraźnym odrzutem kolby.
- `Attack_Melee_Fallback` (18 kl., nie) — szybkie pchnięcie nożem lub uderzenie kolbą w zwarciu.
- `Retreat_Hop` (14 kl., nie) — odskok w tył (kiter AI).
- `Hit_Recoil` (12 kl., nie), `Death_Collapse` (24 kl., nie).

### Zestaw `ANIM_BEAST_QUADRUPED` (7 klipów — Wilk, Basior, Pies, Dzik)
- `Idle_Alert` (48 kl., pętla) — 4 łapy na ziemi, oddech, wachlowanie ogonem, węszenie / strzyżenie uszami.
- `Walk_Prowl` (24 kl., pętla) — skradający się chód 4-taktowy.
- `Run_Gallop` (14 kl., pętla) — pełny galop / szarża ze zgięciem kręgosłupa, pracą stawów skokowych i stabilizacją głowy.
- `Attack_Bite_Charge` (20 kl., nie) — przyczajenie → skok z rozwartą paszczą / szarża kłami → lądowanie.
- `Telegraph_Howl` (30 kl., nie) — wycie (Wilk/Basior), szczekanie (Pies) lub grzebanie racicą przed szarżą (Dzik).
- `Hit_Recoil` (12 kl., nie), `Death_Collapse` (22 kl., nie).

### Zestaw `ANIM_SERPENT` (6 klipów — Żmija Leśna)
- `Idle_Coiled` (48 kl., pętla) — zwinięta w „S”, kołysanie podniesioną głową, wysuwanie języka.
- `Slither_Move` (20 kl., pętla) — płynna fala sinusoidalna wzdłuż całego ciała (14–18 kości).
- `Attack_Strike` (16 kl., nie) — cofnięcie szyi → błyskawiczny wyrzut paszczy w przód → powrót.
- `Hiss_Telegraph` (24 kl., nie) — rozłożenie szyi, syk z otwartą paszczą.
- `Hit_Recoil` (12 kl., nie), `Death_Collapse` (20 kl., nie) — bezwładne rozprostowanie i przewrócenie na bok.

### Zestaw `ANIM_ETHEREAL_BOSS` (9 klipów — Błędnik, Upiory, Sługa Wiru, Istota, Bossowie)
- `Hover_Idle` (48 kl., pętla) — powolne, niepokojące unoszenie i falowanie strzępów / płomienia.
- `Glide_Move` (24 kl., pętla) — płynne, bezszelestne sunięcie w przód z odchyleniem szat do tyłu.
- `Attack_Melee` (20 kl., nie) — zamach szponami / dotyk szkła / cios bronią.
- `Attack_Special_Cast` (26 kl., nie) — wyrzut iskier, wycie zmory, promień wiru, pękające szkło.
- `Telegraph_Aura` (30 kl., nie) — dramatyczne uniesienie ramion / rozbłysk rdzenia przed atakiem bossa.
- `Leap_Blink` (16 kl., nie) — gwałtowny doskok (dla Upiorów z flagą `leap: true`).
- `Hit_Recoil` (12 kl., nie), `Death_Dissipate` (28 kl., nie) — zapadnięcie się i rozpad sylwetki na ziemi.

---

## 5. Katalog Modeli 3D — Część I: Główny Bohater (1 rig, 3 warianty)

| ID modelu | Nazwa | Wzrost | `targetHeightPx` | Rig | Trójkąty | Animacje | Referencje w repo |
| :--- | :--- | :---: | :---: | :--- | :---: | :--- | :--- |
| **`hero_ostrze`** | **Główny Bohater (3 klasy)** | `1.80 m` | `88 px` (`anchorY: 0.89`) | `RIG_Human_Male` | `14k–20k` | `ANIM_HERO` | `actors/bohater_{miecz,wlocznia,luk}_*.webp`, `portraits/hero_*.webp` |

- **Modułowość w jednym pliku `hero_ostrze.blend`:**
  - `Hero_Base`: atletyczny, smukły adept Szkoły Ostrzy (~7.5 głowy), krótkie ciemne włosy, surowa twarz, ciemne sukienne spodnie, wysokie skórzane buty wiązane rzemykami, pas z sakwami.
  - `Loadout_Sword` (`bohater_miecz`): ciemny płaszcz podróżny z wełny (`#2E302C`), skórzany kaftan (`#3E3127`), karwasze, słowiański miecz półtoraręczny (`1.05 m`) + opcjonalny wariant ostrza **Gwiezdne Ostrze** (ciemna stal z subtelnym niebieskawym połyskiem na zbroczu).
  - `Loadout_Spear` (`bohater_wlocznia`): pikowana przeszywanica w rdzawym brązie (`#6B442E`), pasy naramienne, jesionowa włócznia (`2.10 m`) z liściastym grotem i oplotem.
  - `Loadout_Bow` (`bohater_luk`): oliwkowo-mchowy płaszcz z kapturem (`#3F4A36`), lekka kurtka zwiadowcy, kołczan ze strzałami na plecach (jasne lotki), refleksyjny łuk drewniany (`1.35 m`, kość `bow_string`) + strzała.
- **Kości dodatkowe:** 3 łańcuchy płaszcza (`cloak_L/C/R_01..03`), `bow_string`, `socket_hand_R/L`, `socket_back`.

---

## 6. Katalog Modeli 3D — Część II: Kluczowi NPC Fabularni (Tier 1 — 18 Unikalnych Modeli)

Wszystkie postacie Tier 1 posiadają gotowe **portrety olejne w `src/game/assets/portraits/`**, które stanowią **obowiązkową referencję twarzy, fryzury, brody, stroju i kolorystyki**.

### 6.1. Obsada Prologu (Brzezina i Uroczysko — 7 modeli)

| ID modelu | Postać | Wzrost | `targetHeightPx` | Rig | Trójkąty | Animacje | Referencja portretu |
| :--- | :--- | :---: | :---: | :--- | :---: | :--- | :--- |
| **`npc_gnieworad`** | **Mistrz Gnieworad** | `1.84 m` | `90 px` | `RIG_Human_Male` | `12k–16k` | `ANIM_NPC_CIVIL` + `ANIM_HUMAN_MELEE` | `portret_gnieworad.webp` |
| **`npc_radogost`** | **Instruktor Radogost** | `1.82 m` | `90 px` | `RIG_Human_Male` | `12k–16k` | `ANIM_HUMAN_MELEE` | `portret_instruktor.webp` |
| **`npc_dobrogost`** | **Kwatermistrz Dobrogost** | `1.76 m` | `86 px` | `RIG_Human_Male` | `10k–14k` | `ANIM_NPC_CIVIL` | `portret_kwatermistrz.webp` |
| **`npc_skarimir`** | **Adept Skarimir** | `1.82 m` | `88 px` | `RIG_Human_Male` | `12k–16k` | `ANIM_HUMAN_MELEE` + `Corpse_Pose` | `portret_skarimir.webp` |
| **`npc_ragnoslawa`** | **Adeptka Ragnosława** | `1.72 m` | `86 px` | `RIG_Human_Female` | `12k–16k` | `ANIM_HUMAN_MELEE` + `Corpse_Pose` | `portret_ragnoslawa.webp` |
| **`npc_wojmir`** | **Adept Wojmir Cienki** | `1.76 m` | `84 px` | `RIG_Human_Male` | `10k–14k` | `ANIM_NPC_CIVIL` + `Corpse_Pose` | `portret_wojmir.webp` |
| **`npc_kurier`** | **Cesarski Kurier** | `1.80 m` | `86 px` | `RIG_Human_Male` | `12k–15k` | `ANIM_NPC_CIVIL` | `portret_kurier.webp` |

**Wytyczne artystyczne (Prolog):**
- **`npc_gnieworad`:** starszy, surowy mistrz szermierki; siwa broda i włosy, długi ciemnografitowy płaszcz mistrza obszyty ciemnym futrem na barkach, bogato zdobiony pas, długi miecz w dłoni lub u boku.
- **`npc_radogost`:** krępy, żylasty fechmistrz w treningowej przeszywanicy, blizny, skórzane karwasze; uzbrojony w **drewniany miecz treningowy** (do sparingu w Prologu!) + opcjonalny topór.
- **`npc_dobrogost`:** przysadzisty kwatermistrz w grubym brązowym kubraku z fartuchem, pęk kluczy i księga/sakwy przy pasie.
- **`npc_skarimir`:** młody, barczysty adept z ciemnymi włosami; szkolna przeszywanica w barwach Brzeziny (ciemny brąz/grafit), miecz w dłoni w gotowości. **Wymaga pozy `Corpse_Pose`** (Pobojowisko).
- **`npc_ragnoslawa`:** zdecydowana, wysoka adeptka z włosami splecionymi w warkocz, skórzana zbroja ćwiekowana / pikowana, długa włócznia (`2.05 m`) w ręku. **Wymaga pozy `Corpse_Pose`**.
- **`npc_wojmir`:** szczupły, lekko przygarbiony adept-pisarczyk w prostej szarobrązowej tunice, przewieszona skórzana torba ze zwojami i kałamarzem u pasa. **Wymaga pozy `Corpse_Pose`**.
- **`npc_kurier`:** smukły jeździec/posłaniec w **wyraźnym, przybrudzonym karmazynowym płaszczu z kapturem (`#7A2022` / `#5C1618`)**, skórzana tuba na listy przez ramię, wysokie buty jeździeckie z ostrogami.

### 6.2. Obsada Aktu I i II (Wilczy Bród, Pogórze, Głuszec — 11 modeli)

| ID modelu | Postać | Wzrost | `targetHeightPx` | Rig | Trójkąty | Animacje | Referencja portretu |
| :--- | :--- | :---: | :---: | :--- | :---: | :--- | :--- |
| **`npc_wszebor`** | **Komendant Wszebor** | `1.84 m` | `88 px` | `RIG_Human_Male` | `12k–16k` | `ANIM_HUMAN_MELEE` | `portret_wszebor.webp` |
| **`npc_wrzosek`** | **Karczmarz Wrzosek** | `1.78 m` | `86 px` | `RIG_Human_Male` | `10k–14k` | `ANIM_NPC_CIVIL` | `portret_wrzosek.webp` |
| **`npc_kowal_zbych`** | **Kowal Zbych** *(+ Bogdan)* | `1.86 m` | `88 px` | `RIG_Human_Male` | `11k–15k` | `ANIM_NPC_CIVIL` | `portret_kowal.webp` |
| **`npc_szkarad`** | **Rusznikarz Szkarad** | `1.76 m` | `86 px` | `RIG_Human_Male` | `11k–15k` | `ANIM_NPC_CIVIL` | `portret_szkarad.webp` |
| **`npc_ostromir`** | **Kupiec Ostromir** | `1.78 m` | `86 px` | `RIG_Human_Male` | `11k–15k` | `ANIM_NPC_CIVIL` | `portret_ostromir.webp` |
| **`npc_zona_borka`** | **Żona Borka** | `1.66 m` | `82 px` | `RIG_Human_Female` | `10k–14k` | `ANIM_NPC_CIVIL` | `portret_zona_borka.webp` |
| **`npc_corka_borka`** | **Córka Borka** | `1.25 m` | `72 px` | `RIG_Human_Child` | `8k–12k` | `ANIM_NPC_CIVIL` | `portret_corka.webp` |
| **`npc_lesniczy`** | **Leśniczy** | `1.80 m` | `88 px` | `RIG_Human_Male` | `11k–15k` | `ANIM_HUMAN_RANGED` | `portret_lesniczy.webp` |
| **`npc_soltys_gluszec`** | **Sołtys (Starosta Głuszca)** | `1.78 m` | `86 px` | `RIG_Human_Male` | `10k–14k` | `ANIM_NPC_CIVIL` | *(baza: Ostromir/Wrzosek)* |
| **`npc_zielarka`** | **Znachorka Zielarka / Halina** | `1.66 m` | `82 px` | `RIG_Human_Female` | `10k–14k` | `ANIM_NPC_CIVIL` | *(baza: Kobieta Wieś)* |
| **`npc_pielgrzym`** | **Pielgrzym / Pustelnik** | `1.76 m` | `84 px` | `RIG_Human_Male` | `10k–14k` | `ANIM_NPC_CIVIL` | `portret_pielgrzym.webp` / `portret_wedrowiec.webp` |

**Wytyczne artystyczne (Akt I i II):**
- **`npc_wszebor`:** doświadczony dowódca strażnicy; kolczuga pod ciemną brygantyną, krótka peleryna oficerska (ciemny granat/popiel), miecz przy pasie lub w dłoni, surowa brodata twarz.
- **`npc_wrzosek`:** tęższy gospodarz karczmy; biała przybrudzona koszula lniana z podwiniętymi rękawami, ciemny skórzany fartuch karczmarski, gliniany dzban lub kufel w dłoni.
- **`npc_kowal_zbych`:** potężne bary i przedramiona, gruby skórzany fartuch kowalski z przypaleniami, ciężki młot kowalski w dłoni. *Wariant tekstury (inna broda/fartuch) obsługuje również **Kowala Bogdana** w Głuszcu!*
- **`npc_szkarad`:** chudy, osmalony mistrz prochu; gogle/osłona na czole lub skórzana czapka, pas z fiolkami saletry i lontami, krótka rusznica lub narzędzia rusznikarskie.
- **`npc_ostromir`:** zamożniejszy kupiec w długiej wełnianej opończy podbitej kożuchem (ciemna zieleń/ochra), futrzana czapka, gruba sakwa i zwój rachunków przy pasie.
- **`npc_zona_borka`:** prosta wiejska suknia z grubego lnu (przygaszony błękit/len `#6E746D`), chusta na głowie, ciemna zapaska/fartuch, wiklinowy kosz lub wiadro przy studni.
- **`npc_corka_borka`:** **unikalny rig dziecięcy (`1.25 m`)** — dziewczynka ok. 9–11 lat w prostej lnianej sukience i ciepłej wełnianej chustce na ramionach, warkocze, naturalna lekko nieśmiała poza.
- **`npc_lesniczy`:** brodaty łowca w zielono-brązowej sukmanie i futrzanej kamizelce, łuk myśliwski w dłoni, kołczan i nóż myśliwski przy pasie.
- **`npc_soltys_gluszec`:** starszy gospodarz w długim brązowym żupanie/kożuchu z pasem, z laską starościńską.
- **`npc_zielarka`:** kobieta w ciemnozielonym/torfowym płaszczu z kapturem, przy pasie pęki suszonych ziół i flakoniki, sękata laska w dłoni. *2 warianty kolorystyczne BaseColor:* Znachorka/Bagienna Zielarka (mroczny mech) i Siostra Halina z Kapliczki (jasny len/szarość).
- **`npc_pielgrzym`:** wynędzniały wędrowiec w podartym kapturze i długim płaszczu, wysoka sękata laska pielgrzymia (`1.90 m`), bukłak i różaniec/amulet. Obsługuje też Pustelnika na Rozstajach i Pustelnika Rudego.

---

## 7. Katalog Modeli 3D — Część III: Archetypy NPC Pobocznych (Tier 2 — 6 Modeli Modułowych)

Te 6 modeli korzysta z bazowych rigów `RIG_Human_Male` / `RIG_Human_Female` i (dzięki 2–3 wariantom tekstury `BaseColor` + przełączalnym rekwizytom) pokrywa **100% pozostałych cywilów i neutralnych strażników na wszystkich 21 mapach**.

| ID modelu | Pokrywane postacie w grze | Wzrost | `targetHeightPx` | Rig | Trójkąty | Animacje | Wygląd i rekwizyty |
| :--- | :--- | :---: | :---: | :--- | :---: | :--- | :--- |
| **`npc_wiesniak`** | Pasterz Borek, Młynarz Ostap, Młynarz Radosz, Kopacz Jerzy, Ranny Górnik, Stary Pasterz, Chwalisław | `1.76 m` | `84 px` | `RIG_Human_Male` | `9k–12k` | `ANIM_NPC_CIVIL` | Lniana koszula, wełniana kamizelka, proste buty/owijacze; warianty rekwizytów: kij pasterski / łopata / kilof / worek mąki |
| **`npc_drwal`** | Drwal z Lasu Rubieży, Pomocnik Gniewosz, Kłusownik Stach | `1.82 m` | `86 px` | `RIG_Human_Male` | `9k–12k` | `ANIM_NPC_CIVIL` | Szerokie bary, skórzana kamizela bez rękawów, ciężka siekiera drwala na ramieniu lub w ręku |
| **`npc_kobieta_wies`** | Żona Młynarza, Wdowa Jaga, Wieśniaczki | `1.66 m` | `82 px` | `RIG_Human_Female` | `9k–12k` | `ANIM_NPC_CIVIL` | Lniana spódnica, ciemny gorset, chusta na głowie (inna paleta niż Żona Borka: ciepła ochra / ciemny brąz / szarość) |
| **`npc_kramarz`** | Kramarz z Brodu, Kramarz Wędrowny, Furman Sieciech, Karczmarz z Koguta | `1.76 m` | `85 px` | `RIG_Human_Male` | `9k–12k` | `ANIM_NPC_CIVIL` | Podniszczony kaftan kupiecki, czapka sukienna, skórzana torba i sakwy |
| **`npc_straznik_garnizonu`** | Wartownik przy palisadzie, Wartownik Czcibor, Gajowy, Dozorca Wincenty, Najemnik z Koguta | `1.82 m` | `88 px` | `RIG_Human_Male` | `11k–14k` | `ANIM_HUMAN_MELEE` | Przeszywanica + kolczuga, prosty hełm/kapalin (przełączalny), włócznia lub miecz + mała tarcza |
| **`npc_zwiadowca_neutralny`** | Zwiadowca przy ognisku (`portret_zwiadowcy.webp`) | `1.80 m` | `86 px` | `RIG_Human_Male` | `11k–14k` | `ANIM_HUMAN_MELEE` | Szary płaszcz jeździecki z kapturem, skórzana zbroja, miecz przy boku |

---

## 8. Katalog Modeli 3D — Część IV: Bestie, Zwierzęta i Folklor Słowiański (9 Modeli)

Kierunek artystyczny: **surowy, mroczny, realistyczny folklor słowiański (*Wiedźmin 3*)** — zero bajkowości.

| ID modelu | Nazwa w grze | Wymiary (3D) | `targetHeightPx` | Rig | Trójkąty | Animacje | Referencje w repo |
| :--- | :--- | :---: | :---: | :--- | :---: | :--- | :--- |
| **`beast_wilk`** | **Wilk / Dziki Wilk** | wys. w kłębie `0.85 m`, dł. `1.30 m` | `68 px` (`anchorY: 0.86`) | `RIG_Quadruped_Canine` | `9k–14k` | `ANIM_BEAST_QUADRUPED` | `actors/wilk_front.webp`, `wilk_back.webp` |
| **`beast_pies`** | **Pies Burek / Ogar** | wys. w kłębie `0.78 m`, dł. `1.15 m` | `62 px` (`anchorY: 0.86`) | `RIG_Quadruped_Canine` | `9k–13k` | `ANIM_BEAST_QUADRUPED` | `actors/pies_front.webp`, `pies_back.webp` |
| **`beast_dzik`** | **Dzik / Odyniec** | wys. w kłębie `0.90 m`, dł. `1.45 m` | `66 px` (`anchorY: 0.87`) | `RIG_Quadruped_Boar` | `10k–14k` | `ANIM_BEAST_QUADRUPED` | `actors/dzik_front.webp`, `dzik_back.webp` |
| **`beast_zmija`** | **Żmija Leśna** | dł. całkowita `1.60 m` (zwinięta wys. `0.45 m`) | `54 px` (`anchorY: 0.85`) | `RIG_Serpent` | `6k–9k` | `ANIM_SERPENT` | *(nowy)* |
| **`monster_utopiec`** | **Utopiec / Topielec** | wys. zgarbiona `1.70 m` | `84 px` (`anchorY: 0.88`) | `RIG_Creature_Hunched` | `11k–15k` | `ANIM_HUMAN_MELEE` | *(nowy)* |
| **`monster_blednik`** | **Błędnik / Ognik Bagienny** | wys. `1.40 m` (lewituje) | `76 px` (`anchorY: 0.84`) | `RIG_Ethereal_Floating` | `6k–10k` | `ANIM_ETHEREAL_BOSS` | *(nowy)* |
| **`monster_skrzat`** | **Skrzat-Złośnik / Chochlik** | wys. `0.85 m` | `58 px` (`anchorY: 0.88`) | `RIG_Creature_Hunched` | `8k–12k` | `ANIM_HUMAN_MELEE` | *(nowy)* |
| **`monster_upior`** | **Upiór Zwiadowca / Upiór Schodów** | wys. `1.90 m` (lewituje) | `90 px` (`anchorY: 0.86`) | `RIG_Ethereal_Floating` | `10k–14k` | `ANIM_ETHEREAL_BOSS` | *(baza: Upiór Nocy)* |
| **`monster_niespiacy`** | **Nieśpiący** *(Akt III — Rdzeń)* | wys. zgarbiona `1.85 m` | `88 px` (`anchorY: 0.87`) | `RIG_Creature_Hunched` | `11k–15k` | `ANIM_HUMAN_MELEE` | *(nowy)* |

**Wytyczne szczegółowe dla bestii i potworów:**
- **`beast_wilk`:** szczegółowo opisany w [SPECYFIKACJA_BLENDER_3D_POSTACI.md](file:///C:/Users/jgorski/Projekty/ostrze/docs/SPECYFIKACJA_BLENDER_3D_POSTACI.md) — rzeźbione kępki futra + hair cards, paleta popiel/grafit/brudna kość, oczy bursztynowe `#C98A2E`.
- **`beast_pies`:** modyfikacja bazy wilka — masywniejsza, krótsza kufa, lekko opadające uszy, ciepła kudłata brązowo-płowa sierść (`#7A5838` / `#4E3622`), skórzana obroża z żelazną klamrą, przyjazna/czujna sylwetka.
- **`beast_dzik`:** ciężki, masywny przód, garbaty kark ze sztywną ciemną szczeciną (`#2E2620`), krótkie mocne nogi z racicami, wyraźne jasne szable (kły) wystające z pyska, zabłocone boki.
- **`beast_zmija`:** oliwkowo-czarne łuski (`#262B22`) z matowym miedziano-brązowym wzorem zygzakowatym na grzbiecie (`#7D5A36`), trójkątna głowa z wyraźnymi kłami jadowymi (widoczne w `Attack_Strike`), rozwidlony język.
- **`monster_utopiec`:** wychudzony, nabrzmiały wodą humanoid o zgarbionej sylwetce; śliska sinoszaro-bagienna skóra (`#4B5B56` / `#2E3A36`, `Roughness 0.32–0.45` — efekt mokrej skóry!), długie palce z błonami i pazurami, gnijące strzępy sieci i wodorostów na barkach, wyłupiaste mętne oczy.
- **`monster_blednik`:** **WAŻNE — czytelna ciemna sylwetka!** Pływający w powietrzu splot poczerniałych kości, korzeni i przegniłych strzępów (`#232624`) otaczający pulsujący, nasycony **cyjanowo-szmaragdowy płomień (`#2BE0C8`)** w centrum klatki/latarni. Brak rozmytej białej mgły na krawędziach.
- **`monster_skrzat`:** złośliwy, kudłaty słowiański biesek (`0.85 m`, NIE uroczy gnom!) — długie szpiczaste uszy, garbaty nos, skołtuniona ciemna sierść i łachmany z mchu, skórzany worek na plecach, w ręku kamień lub sękaty kij.
- **`monster_upior`:** zjawa w zbutwiałych, poszarpanych ciemnoszarych całunach (`#25292E`), szkieletowe długie dłonie ze szponami, zapadnięty kaptur bez twarzy z chłodnym cyjanowym blaskiem (`#4CC8E0`) w głębi. Animacje muszą wspierać `Leap_Blink` (doskok) oraz `Attack_Special_Cast` (Wycie).
- **`monster_niespiacy`:** przerażająca, wychudzona istota ludzko-upiorna z głębi Rdzenia; bladopopielata napięta skóra na kościach, szeroko otwarte nieruchome oczy z bladym refleksem, wydłużone pazury, strzępy szpitalnego/roboczego ubrania z miedzianymi klamrami.

---

## 9. Katalog Modeli 3D — Część V: Przeciwnicy Ludzcy i Frakcje (19 Modeli na `RIG_Human_Male`)

> **Zasada dla wariantów `-weteran` (`origin/data/enemies.json`):** Wszystkie 12 wariantów weterańskich (`*_weteran`) wykorzystują **ten sam model 3D i rig**, a różnią się osobnym materiałem `BaseColor_Veteran` (ciemniejsza/hartowana stal, czerwone lub złocone lamówki, uszkodzenia bitewne) oraz opcjonalną przełączalną kolekcją `Addon_Veteran` (np. przyłbica, naramiennik, peleryna).

### 9.1. Bandyci, Maruderzy i Szajki (4 modele)

| ID modelu | Pokrywane ID z `enemies.json` | Wzrost | `targetHeightPx` | Trójkąty | Animacje | Broń i wyróżniki sylwetki |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **`enemy_bandyta`** | `bandyta`, `maruder`, `szabrownik`, `rzezimieszek_z_portu`, `szabrownik_wrakow` | `1.80 m` | `86 px` | `10k–14k` | `ANIM_HUMAN_MELEE` | Poszarpana skórzana przeszywanica, chusta/kaptur, asymetryczny naramiennik; modułowe bronie: **pałka, topór, nóż, siekiera** |
| **`enemy_rabus`** | `rabus` (Zbir z Toporem / Maczugą) | `1.82 m` | `86 px` | `10k–14k` | `ANIM_HUMAN_MELEE` | Masywniejszy rabuś w **masce z grubego worka lub chusty na twarzy**, nabijana ćwiekami **maczuga** |
| **`enemy_lucznik_klusownik`** | `rabus_lucznik`, `klusownik` | `1.78 m` | `86 px` | `10k–14k` | `ANIM_HUMAN_RANGED` | Ciemnozielony/brązowy kaptur maskujący, futrzany kołnierz, **łuk myśliwski** + kołczan + nóż u pasa |
| **`enemy_kieszonkowiec`** | `kieszonkowiec` | `1.72 m` | `84 px` | `9k–12k` | `ANIM_HUMAN_MELEE` | Smukła, przyczajona sylwetka, ciasny kaptur, ciemny kaftan, krótki **nóż/sztylet** |

### 9.2. Cesarstwo i Garnizon Pogranicza — Akt II–III (6 modeli)

Spójna paleta frakcji: **ciemna stal, głęboki wyblakły karmazyn/bordo (`#6A2226`) i grafit (`#2E3238`)** — wyraźnie odróżniająca regularne wojsko od obdartych bandytów.

| ID modelu | Pokrywane ID z `enemies.json` | Wzrost | `targetHeightPx` | Trójkąty | Animacje | Broń i wyróżniki sylwetki |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **`enemy_zolnierz_pogranicza`** | `zolnierz_pogranicza`, `sierzant_pogranicza` | `1.82 m` | `88 px` | `12k–15k` | `ANIM_HUMAN_MELEE` | Kolczuga, tabard pogranicza, kapalin, **miecz i tarcza** (*Sierżant*: peleryna + grzebień na hełmie) |
| **`enemy_zwiadowca_cesarski`** | `zwiadowca_cesarski` (Obława Cesarska) | `1.80 m` | `87 px` | `11k–15k` | `ANIM_HUMAN_MELEE` / `RANGED` | Ciemny płaszcz cesarski z bordową lamówką, lekka brygantyna, **miecz** lub **łuk** |
| **`enemy_cesarski_pikinier`** | `cesarski_pikinier` (+ `_weteran`) | `1.84 m` | `90 px` | `12k–16k` | `ANIM_HUMAN_MELEE` | Stalowy kirys, hełm morion/kapalin, **bardzo długa pika (`2.60 m`)** trzymana oburącz |
| **`enemy_cesarski_kusznik`** | `cesarski_kusznik` (+ `_weteran`) | `1.80 m` | `86 px` | `12k–16k` | `ANIM_HUMAN_RANGED` | Przeszywanica z napierśnikiem, hełm otwarty, **ciężka kusza** + kołczan na bełty + krótki nóż |
| **`enemy_cesarski_weszyciel`** | `cesarski_weszyciel` (+ `_weteran`) | `1.78 m` | `86 px` | `11k–15k` | `ANIM_HUMAN_MELEE` | Długi ciemny płaszcz inkwizycyjny z wysokim kołnierzem, kapelusz z szerokim rondem lub maska, **zatruta igła/sztylet** |
| **`enemy_patrol_miejski`** | `patrol_miejski` (+ `_weteran`) | `1.84 m` | `88 px` | `11k–15k` | `ANIM_HUMAN_MELEE` | Kolczuga z herbem miejskim, okrągły hełm, **okuta pałka** + mała latarnia przy pasie |

### 9.3. Frakcja Jarnowa — Akt III (3 modele)

Paleta frakcji: **ciemna skóra, węgiel, mosiądz i rdza (`#4A3728` / `#7C5332`)** — estetyka przemysłowo-rusznikarska.

| ID modelu | Pokrywane ID z `enemies.json` | Wzrost | `targetHeightPx` | Trójkąty | Animacje | Broń i wyróżniki sylwetki |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **`enemy_jarnowski_strzelec`** | `jarnowski_strzelec` (+ `_weteran`) | `1.80 m` | `86 px` | `12k–16k` | `ANIM_HUMAN_RANGED` | Skórzany płaszcz, bandolier z ładunkami prochu, **rusznica / hakownica** (z animacją wystrzału i uderzenia kolbą!) |
| **`enemy_jarnowski_kowal`** | `jarnowski_kowal` (+ `_weteran`) | `1.90 m` | `90 px` | `12k–16k` | `ANIM_HUMAN_MELEE` | Potężna sylwetka, wzmocniony płytkami fartuch kowalski, stalowe rękawice, **dwuręczny młot bojowy** |
| **`enemy_jarnowski_zwiadowca`** | `jarnowski_zwiadowca` (+ `_weteran`) | `1.78 m` | `86 px` | `11k–14k` | `ANIM_HUMAN_MELEE` | Zakapturzony płaszcz w barwach sadzy i oliwki, narzędzia minerskie u pasa, **sztylet** |

### 9.4. Kult Rdzenia i Przybysze z Wiru — Akt III / Finał (6 modeli)

Estetyka **mrocznego, obcego technokultu i geometrii czarnego szkła** — silny kontrast wobec słowiańskiej wsi, ale nadal w przygaszonej, brudnej, realistycznej palecie Ostrza.

| ID modelu | Pokrywane ID z `enemies.json` | Wzrost | `targetHeightPx` | Rig | Trójkąty | Animacje | Broń i wyróżniki sylwetki |
| :--- | :--- | :---: | :---: | :--- | :---: | :--- | :--- |
| **`enemy_straznik_progu`** | `straznik_progu` (+ `_weteran`) | `1.92 m` | `92 px` | `RIG_Human_Male` | `13k–17k` | `ANIM_HUMAN_MELEE` | Wysoka, surowa zbroja ceremonialna z matowej ciemnej stali i miedzi, bezoka przyłbica, **Włócznia Progu** |
| **`enemy_szeptacz`** | `szeptacz` (+ `_weteran`) | `1.78 m` | `86 px` | `RIG_Human_Male` | `11k–14k` | `ANIM_HUMAN_MELEE` | Długie szare szaty archiwisty/kultysty, kaptur, mosiężna maska zakrywająca usta, **długa igła** |
| **`enemy_kustosz_kabli`** | `kustosz_kabli` (+ `_weteran`) | `1.84 m` | `88 px` | `RIG_Human_Male` | `13k–17k` | `ANIM_HUMAN_MELEE` | Ciężki płaszcz izolacyjny, zwoje miedzianych przewodów na plecach, **bicz z miedzianego kabla** (z iskrą na końcu) |
| **`enemy_straznik_wiru`** | `straznik_wiru` (+ `_weteran`) | `1.92 m` | `92 px` | `RIG_Human_Male` | `12k–16k` | `ANIM_HUMAN_MELEE` | Obcy, kanciasty pancerz z ciemnego metalu i czarnego szkła, asymetryczny hełm bez rysów, **lanca/pałka impulsowa** |
| **`enemy_sluga_wiru`** | `sluga_wiru` (+ `_weteran`) | `1.76 m` | `86 px` | `RIG_Ethereal_Floating` | `10k–14k` | `ANIM_ETHEREAL_BOSS` | Smukła, lewitująca, nieludzka postać w geometrycznych szatach z unoszącym się kryształem/soczewką (atak: *Promień*) |
| **`enemy_straz_szklanna`** | `straz_szklanna` (+ `_weteran`) | `1.95 m` | `92 px` | `RIG_Human_Male` | `12k–16k` | `ANIM_HUMAN_MELEE` | Monolityczna sylwetka wykuta z **fasetowanego czarnego obsydianowego szkła**, dzierżąca **ciężką szklaną maczugę** |

---

## 10. Katalog Modeli 3D — Część VI: BOSSOWIE i Elitarni Dowódcy (6 Modeli „Hero-Quality”)

Bossowie mają **powiększoną skalę sylwetki (`targetHeightPx: 76–100 px`)**, wyższy budżet detali (`16k–25k` trójkątów) oraz obowiązkową, bardzo wyraźną **animację telegrafu** (`Telegraph_*`), która ostrzega gracza w walce turowej przed potężnym ciosem.

| ID modelu | Nazwa Bossa | Akt / Lokacja | Wymiary 3D | `targetHeightPx` | Rig | Trójkąty | Animacje |
| :--- | :--- | :--- | :---: | :---: | :--- | :---: | :--- |
| **`boss_herszt_zbojcow`** | **Herszt Zbójców** *(Ataman / Dowódca Obławy)* | Akt I–II (Przełęcz, Ruiny, Obóz, Obława) | `1.96 m` | `94 px` | `RIG_Human_Male` | `16k–22k` | `ANIM_HUMAN_MELEE` |
| **`boss_basior`** | **Basior z Wąwozu / Starego Traktu** | Akt I–II (Wilcza Nora, Stary Trakt) | wys. w kłębie `1.00 m` | `76 px` | `RIG_Quadruped_Canine` | `14k–18k` | `ANIM_BEAST_QUADRUPED` |
| **`boss_pradawny_topielec`** | **Pradawny Topielec** | Akt II (Bagna Szarej Wody) | `2.00 m` | `94 px` | `RIG_Creature_Hunched` | `15k–20k` | `ANIM_HUMAN_MELEE` |
| **`boss_upior_nocy`** | **Upiór Nocy / Zmora z Kopalni** | Prolog + Akt II (Uroczysko, Kopalnia) | `2.15 m` (lewituje) | `98 px` | `RIG_Ethereal_Floating` | `16k–22k` | `ANIM_ETHEREAL_BOSS` |
| **`boss_pelnomocnik_rdzenia`** | **Pełnomocnik Rdzenia** (+ `_weteran`) | Akt III (Rdzeń) | `2.02 m` | `96 px` | `RIG_Human_Male` | `18k–24k` | `ANIM_HUMAN_MELEE` + Cast |
| **`boss_istota_szklanna`** | **Istota zza Spadających Gwiazd** (+ `_weteran`) | Prolog (cameo) + Akt III (Finał!) | `2.25 m` | `100 px` | `RIG_Ethereal_Floating` | `18k–25k` | `ANIM_ETHEREAL_BOSS` |

**Karty szczegółowe Bossów:**
1. **`boss_herszt_zbojcow`:** potężny, szeroki w barach watażka w ciężkim pancerzu lamelkowym i spiczastym szyszaku z kolczym czepcem; przez ramiona przerzucona gruba wilcza skóra, w rękach **wielki dwuręczny topór brodaty (`1.45 m`)** z wyszczerbionym ostrzem.
2. **`boss_basior`:** znacznie większy, starszy i bardziej przerażający alfa wilczej watahy — ciemnografitowe/czarne futro ze srebrzystą grzywą na karku, wyraźne blizny na pysku i boku, naderwane ucho, głębokie bursztynowe oczy.
3. **`boss_pradawny_topielec`:** zdeformowany, gigantyczny utopiec; grzbiet porośnięty kępami bagiennych wodorostów, muszli i wrośniętych szczątków (złamana strzała w barku, zardzewiały łańcuch na nadgarstku), ogromne łapy ze szponami.
4. **`boss_upior_nocy`:** majestatyczna, przerażająca słowiańska zmora — długa postrzępiona sylwetka z poczerniałych kości i strzępów ciemnego całunu, **korona z powykręcanych czarnych gałęzi/rogów**, zimny cyjanowy żar (`#3AD8F0`) bijący spomiędzy żeber i spod kaptura. Wyraźna animacja *Wycia* i *Doskoku*.
5. **`boss_pelnomocnik_rdzenia`:** niepokojąco wyprostowana, wysoka postać o idealnej symetrii; długi, ciężki płaszcz ceremonialny z ciemnego sukna i patynowanej miedzi, **gładka mosiężna maska bez emocji**, łańcuchy z pieczęciami i ciężkie berło/laska egzekucyjna. Ataki: *Klauzula zwłoki* (gest pieczęci), *Egzekucja* (potężny cios), *Wypowiedzenie umowy* (telegraf obszarowy).
6. **`boss_istota_szklanna`:** **referencja obowiązkowa: `src/game/assets/portraits/portret_istota.webp`**! Najwyższa, nieludzka, posągowa sylwetka (`2.25 m`). Gładka, pozbawiona rysów **twarz z czarnego lustrzanego szkła**, długie ciężkie szaty o architektonicznych, kanciastych fałdach, cienkie wydłużone dłonie, wokół barków lub nad dłonią unoszące się drobne odłamki czarnego szkła (z osobnymi kośćmi do animacji *Pękającego szkła* i *Zimnego wzroku*).

---

## 11. Plan Produkcji w 4 Fazach (Priorytety Dostarczania)

Aby gra zyskiwała płynne animacje 3D krok po kroku i była grywalna na każdym etapie, zalecamy dostarczanie modeli w **4 fazach**:

- **Faza 1 — Prolog (Vertical Slice, 11 modeli):**
  `hero_ostrze` (3 klasy), `beast_wilk`, `enemy_bandyta`, `boss_upior_nocy`, `boss_istota_szklanna`, `npc_gnieworad`, `npc_radogost`, `npc_dobrogost`, `npc_skarimir`, `npc_ragnoslawa`, `npc_wojmir`, `npc_kurier`.
  *(Efekt: cały Prolog w 100% na pełnych animacjach 3D + gotowe bazy `RIG_Human_Male`, `RIG_Human_Female`, `RIG_Quadruped_Canine`, `RIG_Ethereal_Floating`!)*
- **Faza 2 — Akt I: Wilczy Bród i Pogórze (19 modeli):**
  `beast_pies`, `beast_dzik`, `beast_zmija`, `boss_herszt_zbojcow`, `boss_basior`, `enemy_rabus`, `enemy_lucznik_klusownik`, `npc_wszebor`, `npc_wrzosek`, `npc_kowal_zbych`, `npc_szkarad`, `npc_ostromir`, `npc_zona_borka`, `npc_corka_borka`, `npc_lesniczy` + 5 archetypów cywilnych (`npc_wiesniak`, `npc_drwal`, `npc_kobieta_wies`, `npc_kramarz`, `npc_straznik_garnizonu`, `npc_zwiadowca_neutralny`).
- **Faza 3 — Akt II: Głuszec, Bagna, Kopalnia (9 modeli):**
  `monster_utopiec`, `boss_pradawny_topielec`, `monster_blednik`, `monster_skrzat`, `monster_upior`, `npc_soltys_gluszec`, `npc_zielarka`, `npc_pielgrzym`, `enemy_zwiadowca_cesarski`, `enemy_zolnierz_pogranicza`.
- **Faza 4 — Akt III i Finał: Cesarstwo, Jarnowo, Rdzeń, Wir (14 modeli):**
  `enemy_kieszonkowiec`, `enemy_cesarski_pikinier`, `enemy_cesarski_kusznik`, `enemy_cesarski_weszyciel`, `enemy_patrol_miejski`, `enemy_jarnowski_strzelec`, `enemy_jarnowski_kowal`, `enemy_jarnowski_zwiadowca`, `enemy_straznik_progu`, `enemy_szeptacz`, `enemy_kustosz_kabli`, `monster_niespiacy`, `boss_pelnomocnik_rdzenia`, `enemy_straznik_wiru`, `enemy_sluga_wiru`, `enemy_straz_szklanna`.

---

## 12. Struktura Paczki Plików i Checklista Odbioru (QA)

### 12.1. Struktura katalogów dostarczanych modeli
```text
assets-3d/
├── _rigs/                              # 8 wspólnych szkieletów bazowych + biblioteka akcji NLA
│   ├── RIG_Human_Male.blend
│   ├── RIG_Human_Female.blend
│   ├── RIG_Human_Child.blend
│   ├── RIG_Quadruped_Canine.blend
│   ├── RIG_Quadruped_Boar.blend
│   ├── RIG_Serpent.blend
│   ├── RIG_Creature_Hunched.blend
│   ├── RIG_Ethereal_Floating.blend
│   └── ISO_Render_Studio.blend         # Scena z kamerą ortograficzną 60°, 8 kątami i światłem Ostrza
├── hero/
│   └── hero_ostrze/
│       ├── hero_ostrze.blend
│       ├── hero_ostrze_{sword,spear,bow}.glb
│       └── textures/                   # PBR 2K (BaseColor, Roughness, Metallic, Normal, AO)
├── npcs/
│   └── <id_modelu>/                    # np. npc_gnieworad/, npc_kurier/, npc_corka_borka/
├── beasts/
│   └── <id_modelu>/                    # np. beast_wilk/, monster_utopiec/, monster_blednik/
├── enemies/
│   └── <id_modelu>/                    # np. enemy_bandyta/, enemy_cesarski_pikinier/
└── bosses/
    └── <id_modelu>/                    # np. boss_herszt_zbojcow/, boss_istota_szklanna/
```

### 12.2. Checklista Odbioru QA (dla każdego dostarczonego modelu)
- [ ] **Skala i Origin:** Wzrost/wymiary zgodne z tabelą, stopy/łapy dokładnie na `Z = 0.0`, `Apply All Transforms` (`Scale = 1, 1, 1`, `Rotation = 0, 0, 0`), przód w `-Y`.
- [ ] **Spójność z portretem i stylem Ostrza:** Kolorystyka, twarz i ubiór pasują do portretu w `src/game/assets/portraits/` (jeśli istnieje); brak plastikowego połysku, matowe PBR + delikatne wmalowane AO.
- [ ] **Test czytelności 2.5D:** Render z kamery ortograficznej `60°` zmniejszony do docelowego `targetHeightPx` (`54–100 px`) ma natychmiast rozpoznawalną sylwetkę, czytelną broń/atrybut i nie zlewa się w ciemną plamę.
- [ ] **Czystość animacji:** Wszystkie klipy z wymaganego zestawu NLA obecne i poprawnie nazwane; cykle ruchu są **w 100% *in-place*** i zapętlają się bez przeskoku; nic nie wychodzi poza kadr `256×256` podczas zamachu/skoku.
- [ ] **Eksport `.glb`:** Plik otwiera się bez błędów w przeglądarce (*Three.js Editor* / *glTF Viewer*), ma poprawne materiały, pojedynczą czystą hierarchię kości deformujących i wszystkie klipy animacji.
