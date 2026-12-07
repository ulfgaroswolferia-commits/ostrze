# Specyfikacja modeli 3D — Główny Bohater oraz Wilk (Ostrze 2.5D)

Wersja 2 (2026-12-02) — dostosowana do **proceduralnego potoku**: modele, rig, animacje i arkusze sprite'ów
generuje skrypt Pythona uruchamiany w Blenderze w tle, bez ręcznego modelowania, rzeźbienia i malowania.
Wersja pierwotna jest w historii gita (commit `6c3dbe6`); zmiany względem niej — sekcja 7.

> **Skala projektu:** gra amatorska (indie), nie wysokobudżetowa. Przy każdej decyzji wygrywa prostsze
> rozwiązanie, które daje czytelną postać w 68–88 px. Opisane niżej efekty są górną granicą, nie obowiązkiem.

---

## 1. Ścieżka integracji

Jeden skrypt z tych samych danych źródłowych daje oba wyniki:

| Wynik | Rola |
|---|---|
| **Arkusze sprite'ów `.webp` + normal mapy + metadane JSON** (8 kierunków × klatki) | **Główny** — to trafia do silnika PixiJS (`IsoSceneView`) |
| **`.glb` (glTF 2.0) z nazwanymi klipami** | Zapasowy — na wypadek renderera real-time 3D: siatka, rig i animacje z prostym materiałem w kolorze bazowym (bez wypalonych tekstur) |

Każda zmiana (proporcje, kolor, tempo animacji) to zmiana parametru i ponowne uruchomienie skryptu —
całość przebudowuje się automatycznie, łącznie z arkuszami.

---

## 2. Potok i standardy techniczne

### 2.1. Narzędzia i uruchamianie
- **Blender 5.3.0 portable**, uruchamiany w tle: `blender.exe --background --factory-startup --python build.py`.
- Wyłącznie Python wbudowany w Blendera (`bpy`, `bmesh`, numpy). Bez dodatków (Rigify, hair, cloth sim).
- Źródłem prawdy jest **kod + parametry**, nie plik `.blend`. Plik `.blend` jest wynikiem (do podglądu
  i ewentualnych ręcznych poprawek grafika), a nie wejściem.
- Każdy model ma plik parametrów (wymiary, proporcje, kolory, tempo animacji) — zmiany robi się tam.

### 2.2. Skala, osie i punkt zakotwiczenia
- Jednostki metryczne, `1 BU = 1 m`.
- Przód postaci w **`-Y`**, góra **`+Z`** (eksport glTF przelicza osie automatycznie).
- **Origin `(0, 0, 0)`** na ziemi (`Z = 0`), pod środkiem między stopami (bohater) / czterema łapami (wilk).
  W pozie spoczynkowej najniższy wierzchołek ma `Z = 0 ± 0,005 m`.
- Wszystkie transformacje zastosowane (`Scale = 1`, `Rotation = 0`) przed rigowaniem.

### 2.3. Kamera izometryczna 2:1
- Kamera **ortograficzna**, nachylona 30° nad horyzontem (`rotation_x = 60°`), co daje proporcję kafelka 2:1.
- **Skala kamery stała dla danego modelu**, wspólna dla wszystkich animacji i kierunków — postać nie może
  „pulsować” rozmiarem między klatkami. Liczona z obwiedni **wszystkich klipów i kierunków** tak, że
  postać zajmuje **~80% większego wymiaru** klatki (wysokość albo szerokość; wilk w bok jest szeroki,
  więc w pionie zajmie ok. 40–50% — silnik i tak skaluje do `targetHeightPx`). Klatka, w której cokolwiek
  wychodzi poza kadr, jest błędem testu (sekcja 6).
- **8 kierunków**: zamiast obracać kamerę, obracany jest obiekt postaci wokół `Z` co 45° w świecie.
  `k = 0` → postać patrzy **w prawo (E)**, dalej **zgodnie z ruchem wskazówek zegara** (`1` = SE,
  `2` = S/do widza, …, `6` = N/od widza). Przekątne w rzucie izometrycznym widać na ekranie pod kątem
  26,6°, nie 45° — to zamierzone (zgodne z siatką mapy 2:1).
- Tryb prototypowy: 5 unikalnych kierunków (`E, SE, S, N, NE`), pozostałe odbija silnik — przełącznik
  w parametrach. Domyślnie pełne 8 (brak zamiany ręki z mieczem).

### 2.4. Wypalanie sprite'ów
- Render **EEVEE** wprost w **`256×256`** z antyaliasingiem, przezroczyste tło (`Film → Transparent`),
  **bez cienia na podłożu**, widok kolorów `Standard` (paleta HEX bez przekłamań). Bez dodatkowych filtrów.
- **Normal mapa**: z passu `Normal` tego samego renderu, przeliczona do przestrzeni kamery (X w prawo,
  Y w górę, Z do widza), zapisana jako dane `(n·0,5 + 0,5)` — płaska powierzchnia zwrócona do kamery =
  `(128, 128, 255)`; kanał alfa jak w kolorze.
- **Układ arkusza**: jeden arkusz na parę *model–animacja* (`wolf_ostrze__Walk_Prowl.webp`) + bliźniaczy
  `…__normal.webp`. Siatka maks. **16 kolumn** (limit tekstur WebGL 8192 px): każdy kierunek zajmuje
  `ceil(klatki/16)` wierszy.
- **Metadane** `…json` obok arkusza:
  ```json
  { "model": "wolf_ostrze", "clip": "Walk_Prowl", "fps": 24, "loop": true, "frames": 24,
    "frameW": 256, "frameH": 256, "columns": 16, "rowsPerDirection": 2,
    "directions": [0,1,2,3,4,5,6,7], "anchorX": 0.5, "anchorY": 0.7, "targetHeightPx": 68 }
  ```
  Klatka `i` kierunku o indeksie `d` na liście `directions`: wiersz `d·rowsPerDirection + i // columns`,
  kolumna `i % columns`. `anchorX/anchorY` liczone przez skrypt z rzutu punktu `(0, 0, 0)`.

### 2.5. Oświetlenie sceny wypalającej
- Słońce z przodu-lewej widza (35° w lewo od kierunku patrzenia kamery), elewacja 55° nad horyzontem,
  barwa `#F4F0E8`, bez kolorowych rim-lightów.
- Światło otoczenia z koloru świata `#8C8F94`, siła 0,45, zamiast pliku HDRI.
- Kamera i słońce są nieruchome, obracana jest postać — oświetlenie ekranowe jest takie samo we wszystkich
  kierunkach (spójne z resztą świata gry).

---

## 3. Styl wizualny — co jest osiągalne proceduralnie

**Kierunek:** mroczne słowiańskie dark-fantasy, realistyczne proporcje — **zero anime, zero chibi,
zero przesadzonych naramienników, zero plastiku**. Ale wykonanie to **stylizowany low-poly z malarskim
wykończeniem**, nie realistyczna rzeźba: przy wysokości 68–88 px na ekranie liczy się sylwetka, proporcje,
kontrast plam koloru i czytelność broni — nie mikrodetal.

### 3.0. Wzorce i stopień uproszczenia
Wzorce (malowane ilustracje 3/4 z przodu): `docs/src/game/assets/actors/` w repo `blender-auto`
(kopia z repo gry). **Obrazy są tylko wskazówką** klimatu, palety i charakteru postaci — nie wzorem do
odwzorowania. Modele 3D nie kopiują ich detalu, pozy ani proporcji 1:1. Tabela niżej to kierunek, nie
lista wymagań:

| Model | Zachować (sylwetka, plamy koloru, cechy rozpoznawcze) | Pominąć / uprościć |
|---|---|---|
| Wilk | niska, skradająca się poza z opuszczoną głową; ciemny czaprak na grzbiecie (z tyłu: ciemne smugi wzdłuż kręgosłupa i na łopatkach), jaśniejsza pierś, policzki, pysk i wnętrze uszu; bujna kryza na karku; gęsty, opuszczony ogon — ciemny wierzch i koniec, jasny spód; długie łapy z wyraźnym stawem skokowym, jaśniejsze od tułowia; spiczaste uszy; przy ataku obnażone kły | pojedyncze pasma sierści, rysunek oczu i nosa (tylko ciemne plamy), pazury i opuszki |
| Bohater (miecz) | ciemne, potargane włosy; długi ciemnozielono-grafitowy płaszcz z kapturem opadającym na ramiona; pikowany ciemny kaftan (wzór kratki jako faktura materiału, nie geometria); pas z pochwą przy lewym biodrze; ciemne spodnie; wysokie buty z wywiniętą cholewą; długi, jasny miecz w prawej ręce | rysy twarzy (tylko plamy cienia), szwy, klamry poza pasem, fałdy płaszcza (2–3 duże zamiast wielu) |
| Bohater (włócznia, łuk) | analogicznie wg `bohater_{wlocznia,luk}_{front,back}.webp` — ocenić przy etapie 3 | |

Wzorce tyłu: `bohater_*_back.webp`, `wilk_back.png` (porównanie z kierunkiem `N`).
Są też `pies_*` i `dzik_*` — na przyszłe modele (pies jako wariant proporcji wilka).

### 3.1. Zasada: detal w teksturze, nie w geometrii
**Geometria niesie tylko sylwetkę, tekstura niesie cały detal.** Element dostaje własną bryłę wyłącznie
wtedy, gdy zmienia obrys postaci albo porusza się niezależnie od ciała:

| Geometria (zmienia sylwetkę / rusza się osobno) | Tylko tekstura (namalowane na bryle ciała) |
|---|---|
| płaszcz i kaptur (płat na kościach `cloak_*`), wywinięte cholewy butów, broń, pochwa, kołczan, łuk, włosy jako bryła, uszy i ogon wilka, kryza wilka | pikowanie kaftana, szwy, granica tunika–spodnie, pas i klamra, sakwy przy pasie, karwasze, rzemyki butów, fałdy materiału, zabrudzenia, oczy, nos, rysy twarzy, smugi i pasma sierści, pazury |

- Ciało budowane z **„szkieletu brył”** (modyfikator Skin na grafie wierzchołków z promieniami w każdym
  punkcie) + wygładzenie (Subdivision 1–2). Ubranie przylegające (tunika, kaftan, spodnie) **to ta sama
  bryła co ciało** — różni się tylko teksturą i materiałem (osobne strefy materiałów na jednej siatce).
- Proporcje sterowane parametrami (długości kończyn, obwody, głębokość klatki).
- Detale tekstury **powiększone o 15–25%** względem realizmu (szerokość pasa, rozmiar pikowania, klamry),
  żeby nie zginęły w 88 px.

### 3.2. Tekstury i materiały — tu idzie większość pracy
- Wzory biegną zgodnie z ciałem dzięki współrzędnym obiektu: pas = poziomy pasek na wysokości talii,
  pikowanie = romby na tułowiu, sierść = pociągnięcia wzdłuż kierunku od głowy do ogona.
- Tekstura składana warstwami w shaderze (proceduralnie, parametry w pliku modelu):
  1. kolor bazowy strefy z palety (4.3, 5.3);
  2. **wzór materiału** — pikowanie, splot wełny, pasma sierści, słoje drewna;
  3. **namalowane elementy** — pas, klamry, sakwy, karwasze, rzemyki, szwy, ciemna maska oczu wilka,
     smugi czapraka (maski ze współrzędnych obiektu, kształty zdefiniowane w parametrach);
  4. **malarskie cieniowanie wpisane w kolor** — AO w zagłębieniach, pod pachami, pod brzuchem i kołnierzem,
     jaśniejsze krawędzie (edge wear), zabrudzenie ku dołowi, nieregularne „pociągnięcia pędzla” (szum
     kierunkowy), żeby całość nie wyglądała na plastik;
  5. **normal mapa z tej samej tekstury** — wypukłości pikowania, szwów i sierści (z masek, bez geometrii).
- Sprite'y renderowane są bezpośrednio z materiałów proceduralnych — **bez plików tekstur**.
  Maski stref liczone ze współrzędnych obiektu (wysokość, położenie wzdłuż ciała), więc UV nie jest potrzebne.
- Wypalanie tekstur do plików (dla `.glb`) — dopiero gdy gra przejdzie na real-time 3D; teraz nie.
- Ocena materiałów na `preview/contact_sheet.png` — w 88 px pikowanie ma być wyczuwalne jako faktura,
  pas i pochwa czytelne jako plamy, czaprak wilka wyraźnie ciemniejszy od boków.
- Zakresy szorstkości/metaliczności bez zmian względem wersji pierwotnej:
  tkaniny `Roughness 0,85–0,96`; skóra `0,65–0,82`; futro `0,78–0,90` + `Sheen 0,25–0,35`;
  stal `Metallic 0,80–0,90`, `Roughness 0,36–0,52`.
### 3.3. Futro wilka
- Bez cząsteczek (Hair Particles) i bez kart z alfą. **Sierść to przede wszystkim tekstura** (pasma,
  smugi, jaśniejsze końcówki, kierunek od głowy do ogona) + normal mapa.
- Geometria tylko tam, gdzie futro tworzy obrys: kilka **ząbkowanych, nieprzezroczystych płatów** na
  kryzie karku, policzkach i ogonie — poszarpana krawędź sylwetki zamiast gładkiej bryły.

### 3.4. Płaszcz i elementy miękkie
- Bez symulacji tkaniny. Płaszcz to płat geometrii na łańcuchach kości `cloak_*`, którego ruch jest
  **proceduralnym opóźnieniem/falowaniem** zależnym od ruchu tułowia (wtórna animacja liczona w skrypcie).

---

## 4. Model 1: Główny Bohater (`hero_ostrze`)

### 4.1. Referencje i rola
- Wzorce: `docs/src/game/assets/actors/bohater_{miecz,wlocznia,luk}_{front,back}.webp`,
  portrety `docs/src/game/assets/portraits/hero_{miecz,wlocznia,luk}.webp` — stopień uproszczenia w 3.0.
- Na ekranie: `targetHeightPx = 88`, `anchorY` liczony przez skrypt (wersja pierwotna: `0,89`).

### 4.2. Proporcje i modułowość
- Wzrost **1,80 m**, ~7,5 głowy, smukła sylwetka wojownika (nie kulturysta).
- Jeden model bazowy (`Collection: Hero_Base`) + 3 przełączalne kolekcje (`Loadout_Sword`,
  `Loadout_Spear`, `Loadout_Bow`) — opisy strojów i broni bez zmian względem wersji pierwotnej:
  - **Miecznik:** płaszcz z wełny spięty zapinką, skórzany kaftan, karwasze; miecz 1,05 m.
  - **Włócznik:** przeszywanica w rdzawym brązie, pasy, naramienniki, bez płaszcza; włócznia 2,10 m z liściastym grotem.
  - **Łucznik:** oliwkowy płaszcz z kapturem, kurtka, kołczan z jasnymi lotkami na plecach; łuk 1,35 m + strzała.
- Dłonie uproszczone do bryły „rękawicy” z osobnym kciukiem (palce nie są animowane osobno).

### 4.3. Paleta (HEX) — bez zmian
Skóra `#C59B7B` (cień `#8A644B`); ciemna skóra/buty/pasy `#3A2B20`–`#523B2B`; płaszcz miecznika
`#2D302B`–`#43463F`; przeszywanica `#69422C`–`#85553A`; płaszcz zwiadowcy `#3C4834`–`#546248`;
stal `#8E959B` (cień `#4A5056`); drewno `#5B402A`.

### 4.4. Budżet geometrii
- **3 000 – 12 000 trójkątów** (baza + jeden loadout + broń). Topologia nie musi być quadowa — siatka nie
  będzie ręcznie edytowana; ważne, żeby deformowała się bez dziur w stawach.

### 4.5. Szkielet
- Rig **generowany skryptem**, własny (bez Rigify), nazwy kości jak w wersji pierwotnej:
  `root` → `pelvis` → `spine_01..03` → `neck_01` → `head`; `clavicle_L/R` → `upperarm` → `forearm` → `hand`
  (+ `thumb`, `fingers` — po jednej kości); `thigh_L/R` → `calf` → `foot` → `toe`;
  dodatkowe: `socket_hand_R`, `socket_hand_L`, `socket_back`, `cloak_{L,C,R}_01..03`, `bow_string`.
- Wagi skóry: automatyczne (`ARMATURE_AUTO`) + poprawki skryptem w stawach.
- IK stóp używane wewnętrznie przy generowaniu ruchu; do `.glb` i sprite'ów eksportowany jest ruch
  **wypalony do kluczy na kościach deformujących** (glTF nie przenosi IK).

### 4.6. Animacje (24 FPS)

Animacje są **proceduralne**: każda to funkcja czasu (krzywe, fazy chodu, pozy kluczowe + interpolacja)
z parametrami (tempo, amplituda, pochylenie). Jakość docelowa: **czytelny ruch w 88 px**, nie kinowa.

| Klip | Klatki | Pętla | Etap | Uwagi do wykonania proceduralnego |
|---|:---:|:---:|:---:|---|
| `Idle_Explore` | 48 | Tak | 1 | oddech (skala klatki), przenoszenie ciężaru, kołysanie płaszcza |
| `Walk` | 24 | Tak | 1 | cykl chodu z fazą nóg, przeciwskręt barków i bioder |
| `Run` | 16 | Tak | 1 | jak `Walk` + pochylenie ~12°, faza lotu |
| `Attack_Sword` | 20 | Nie | 1 | 3 pozy kluczowe (wind-up 1–5, strike 6–12, return 13–20) |
| `Hit_Recoil` | 12 | Nie | 1 | odrzut tułowia/głowy 1–4, powrót 5–12 |
| `Death_Collapse` | 24 | Nie | 1 | ugięcie kolan, upadek na bok; kończy się pozą leżącą na `Z = 0` |
| `Idle_Combat` | 36 | Tak | 2 | niższy środek ciężkości, garda, szybszy oddech |
| `Stealth_Walk` | 28 | Tak | 2 | `Walk` z ugiętymi nogami, pochylonymi barkami, krótszym krokiem |
| `Guard_Block` | 16 | Tak | 2 | poza zastawy + oddech |
| `Dodge_Sidestep` | 14 | Nie | 2 | 3 pozy kluczowe |
| `Attack_Spear` | 20 | Nie | 3 | 3 pozy kluczowe, chwyt oburącz |
| `Attack_Bow` | 24 | Nie | 3 | 3 pozy kluczowe + kość `bow_string` |

- Cykle zapętlają się bez przeskoku: cykl N klatek ma okres N — arkusz zawiera klatki `0..N-1`, a klatka
  `N` (= `0`) jest tylko w akcji `.glb` (sprawdzane automatycznie). Dosłowne „ostatnia = pierwsza” w arkuszu
  dałoby zdublowaną klatkę i zacięcie.
- Cykle ruchu **w miejscu** — `root` nie przesuwa się.
- Klip pokazujący broń bierze broń z aktywnego loadoutu; arkusze wypalane osobno dla każdego loadoutu.

---

## 5. Model 2: Wilk (`wolf_ostrze`)

### 5.1. Referencje i rola
- Wzorce: `docs/src/game/assets/actors/wilk_front.webp`, `wilk_back.png`, uproszczenie wg 3.0.
- Na ekranie: `targetHeightPx = 68`, `anchorY` liczony przez skrypt (wersja pierwotna: `0,86`).
- Warianty kolorystyczne (Szary Wilk, Czarny Basior) = zestaw kolorów w parametrach, ten sam model.
  Pies pasterski — później, przez zmianę parametrów proporcji.

### 5.2. Proporcje — bez zmian
Wysokość w kłębie **0,85 m**, tułów **1,30 m**, ogon **0,45 m**; głęboka wąska klatka, podkasany brzuch,
mocny kark z kryzą, długie łapy z wyraźnym stawem skokowym, opuszczony ogon, wydłużony pysk, spiczaste uszy.
Futro — patrz 3.3.

### 5.3. Paleta (HEX) — bez zmian
Grzbiet `#3C3E3B`–`#4E4E49`; boki i kryza `#6D6A62`–`#8B8579`; podbrzusze, pierś, spód pyska
`#A69E90`–`#BFB7A7`; nos, obwódki oczu, pazury `#1D1B1A`; oczy `#C98A2E`; paszcza `#6E2C2B`, kły `#D6CEBC`.

### 5.4. Budżet geometrii
**2 000 – 10 000 trójkątów** (z kępkami futra i wnętrzem paszczy).

### 5.5. Szkielet — nazwy bez zmian, rig generowany skryptem
`root` → `pelvis` → `spine_01..03` → `neck_01`, `neck_02` → `head` → `jaw`, `ear_L`, `ear_R`;
`tail_01..04`; przód `scapula` → `upper_arm` → `forearm` → `wrist` → `paw_front` (L/R);
tył `thigh` → `shin` → `hock` → `paw_hind` (L/R).

### 5.6. Animacje (24 FPS)

| Klip | Klatki | Pętla | Etap | Uwagi do wykonania proceduralnego |
|---|:---:|:---:|:---:|---|
| `Idle_Alert` | 48 | Tak | 1 | oddech, wachlowanie ogonem, strzyżenie uszami, węszenie |
| `Walk_Prowl` | 24 | Tak | 1 | chód 4-taktowy (fazy łap 0 / 0,25 / 0,5 / 0,75), opuszczona głowa |
| `Run_Gallop` | 14 | Tak | 1 | galop: fazy łap, zgięcie/wyprost kręgosłupa, stabilizacja głowy, ogon z opóźnieniem — **najtrudniejszy klip; pierwsza wersja może wymagać kilku iteracji na podstawie podglądu** |
| `Attack_Bite_Pounce` | 20 | Nie | 1 | 3 pozy kluczowe + otwarcie `jaw`; skok **w miejscu** (patrz niżej) |
| `Hit_Recoil` | 12 | Nie | 1 | szarpnięcie, uniesienie przedniej łapy, powrót |
| `Death_Collapse` | 22 | Nie | 1 | ugięcie łap, przewrócenie na bok, kończy się na `Z = 0` |
| `Howl_Telegraph` | 30 | Nie | 2 | zadarcie pyska, otwarcie paszczy, wyprost klatki |

- Skok w `Attack_Bite_Pounce` przesuwa ciało do przodu i wraca w klipie; `root` pozostaje w miejscu,
  silnik nie przesuwa wilka w trakcie ataku. ⚠️ Do potwierdzenia, czy silnik woli przesunięcie w klipie
  czy po mapie (sekcja 8).

---

## 6. Pliki wynikowe i odbiór

### 6.1. Struktura
```text
assets-3d/
├── hero_ostrze/
│   ├── hero_ostrze.blend                       # wynik (podgląd), nie źródło
│   ├── hero_ostrze_{sword,spear,bow}.glb
│   ├── sprites/hero_ostrze_sword__Walk.webp     # + __normal.webp + .json, dla każdego loadoutu i klipu
│   └── preview/contact_sheet.png                # wszystkie klipy × kierunki w docelowej skali 88 px
└── wolf_ostrze/
    ├── wolf_ostrze.blend
    ├── wolf_ostrze.glb
    ├── sprites/wolf_ostrze__Run_Gallop.webp     # + __normal.webp + .json
    └── preview/contact_sheet.png                # w skali 68 px
```
Źródła (skrypty, parametry, testy) w repo `blender-auto`, wyniki w `assets-3d/` (do skopiowania do repo gry).

### 6.2. Odbiór automatyczny (testy w skrypcie)
- [ ] Wysokość bohatera `1,80 ± 0,03 m`, wilk w kłębie `0,85 ± 0,03 m`, długości broni wg 4.2.
- [ ] Poza spoczynkowa: min `Z = 0 ± 0,005`, `Scale = 1`, origin w `(0, 0, 0)`.
- [ ] Liczba trójkątów w budżecie (4.4, 5.4).
- [ ] Wszystkie wymagane kości istnieją z nazwami z 4.5 / 5.5.
- [ ] Cykle: poza w klatce N (tylko w `.glb`) = poza w klatce 0 (pozycje kości ±2 mm) — bez przeskoku w pętli.
- [ ] Cykle ruchu: `root` bez przesunięcia; stopy/łapy na ziemi nie ślizgają się w fazie podparcia
      (przesunięcie stopy w fazie podparcia odpowiada prędkości chodu, bez skoków).
- [ ] `.glb` importuje się z powrotem bez błędów i zawiera klipy o nazwach z tabel 4.6 / 5.6.
- [ ] Arkusze: siatka wg 2.4 (klatki = liczba z tabel 4.6 / 5.6), tło przezroczyste, w żadnej klatce postać
      nie dotyka krawędzi kadru, JSON zgodny z arkuszem, kolory palety i płaska normalna zapisane wiernie.

### 6.3. Odbiór wizualny (człowiek)
- [ ] `contact_sheet.png` w skali docelowej: wyraźna sylwetka, czytelne kończyny i broń, postać nie zlewa
      się w ciemną plamę, klimat i kolory pasują do świata gry.
- [ ] Ruch wygląda naturalnie w podglądzie animowanym (`preview/podglad.html` — arkusze odtwarzane jak w grze,
      przełącznik kierunków).

---

## 7. Zmiany względem wersji pierwotnej (dla zespołu gry)

| Było | Jest | Powód |
|---|---|---|
| Rzeźba, quadowa topologia, ręcznie malowane tekstury 2K | Prosta bryła z parametrów + **materiały proceduralne** niosące detal (ubrania, sierść, twarz), bez plików tekstur | Gra indie, automatyczny potok bez grafika; detal w materiale jest tańszy, wystarcza w 68–88 px i nie psuje deformacji przy animacji |
| 12–20 tys. / 8–15 tys. trójkątów | 3–12 tys. / 2–10 tys. | Generowana bryła nie potrzebuje gęstej siatki; wyżej tylko jeśli podgląd pokaże kanciastość |
| Karty futra z alfą | Sierść w teksturze + kilka nieprzezroczystych ząbkowanych płatów na obrysie | Prostsze w generowaniu, ostre krawędzie w sprite'ach, bez problemów z sortowaniem alfy |
| Rigify / Mixamo | Własny rig z tymi samymi nazwami kości | Rigify wymaga ręcznej obsługi; nazwy kości zachowane |
| Fizyka płaszcza | Proceduralne falowanie na kościach `cloak_*` | Bez symulacji — deterministyczne i zapętlające się |
| Wszystkie animacje naraz | Etapy 1–3 | Najpierw potok + podstawowe klipy, ocena wizualna, dopiero potem reszta |
| Kamera obracana wokół postaci | Postać obracana, kamera i światło stałe | Oświetlenie spójne ze światem gry we wszystkich kierunkach |
| Numeracja kierunków niejednoznaczna | Jednoznaczna (2.3), do potwierdzenia | Pierwotna mieszała opis ekranowy z opisem „3/4 przód” |
| Brak formatu arkusza i metadanych | Arkusz per klip, JSON z kotwicą | Silnik musi wiedzieć, jak pociąć arkusz |
| Stała skala kadru niewymieniona | Stała `ortho_scale` na model | Inaczej rozmiar postaci skacze między klipami |
| Blender 4.2 LTS+ | Blender 5.3.0 portable | Wersja dostępna na stanowisku |

## 8. Pytania do zespołu gry (nie blokują pracy)

Budujemy na wartościach domyślnych z tej specyfikacji. Jeśli developer gry zgłosi inne potrzeby, poprawiamy
parametry i przebudowujemy modele — potok jest do tego przygotowany.

1. ~~Ścieżka do wzorców~~ — rozstrzygnięte (3.0), komplet przód/tył.
2. **Numeracja kierunków** 0–7: czy zgodna z 2.3? Jeśli nie — podać kierunek ekranowy dla `0` i zwrot.
3. **Normal mapy**: przestrzeń (widok kamery / ekran) i zwrot osi Y, jakiego oczekuje shader silnika.
4. **Format arkusza i JSON** (2.4): czy pasuje do loadera, czy jest inny oczekiwany (np. TexturePacker JSON-hash dla PixiJS)?
5. **Atak z przemieszczeniem** (skok wilka, wypad z mieczem): ruch w klipie czy po mapie przez silnik?
