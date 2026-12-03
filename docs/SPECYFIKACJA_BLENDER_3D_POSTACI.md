# Specyfikacja modeli 3D w Blenderze — Główny Bohater oraz Wilk (Ostrze 2.5D)

Dokument określa kompletne wymagania artystyczne, anatomiczne, techniczne oraz animacyjne dla dwóch wzorcowych modeli 3D w Blenderze (**Główny Bohater** w 3 wariantach uzbrojenia oraz **Wilk / Szary Basior**), zaprojektowanych w 100% pod spójność wizualną i techniczną z projektem **Ostrze 2.5D**.

---

## 1. Czy pełne 3D w Blenderze to lepsze rozwiązanie dla postaci i animacji?

**Tak — pod względem jakości animacji i spójności obrotów jest to rozwiązanie bezkonkurencyjnie lepsze od animowania płaskich obrazków 2D (cut-out).**

W przypadku naszego silnika **PixiJS 2.5D** istnieją dwie ścieżki integracji modeli z Blendera. **Obie korzystają dokładnie z tych samych plików `.blend`, tego samego rigu i tych samych animacji**, dlatego poniższa specyfikacja jest w 100% przyszłościowa:

| Cecha | Ścieżka A: **3D → Pre-rendered 2.5D Sprite Sheets** *(REKOMENDOWANA)* | Ścieżka B: **Real-time 3D (glTF/GLB w WebGL)** |
| :--- | :--- | :--- |
| **Jak działa** | Model i animacje powstają w 100% w 3D w Blenderze, a skrypt kamery renderuje automatycznie **8 kierunków × klatki animacji** do arkuszy `.webp` + prawdziwe **Normal Mapy** | Model `.glb` renderowany na żywo (Three.js/WebGL) jako warstwa zsynchronizowana z kamerą PixiJS |
| **Jakość ruchu i obrotów** | Prawdziwe 360° (8 kierunków), prawdziwe zginanie kolan, skręt bioder, zamach broni, fizyka płaszcza i galop wilka — **zero artefaktów cięcia 2D** | Płynne 60 FPS + interpolacja między dowolnymi animacjami (blending) |
| **Spójność ze stylem Ostrza** | **100%** — filtr malarski w kompozytorze Blendera + nasz silnik PBR/normal map stapiają postać idealnie z ręcznie malowanym terenem i propami | Trudniejsza — wymaga osobnego shaderu *painterly* oraz skomplikowanego sortowania głębi (drzewa/ściany zasłaniające postać) |
| **Wydajność (Desktop + Mobile S24)** | **Maksymalna** — zerowy narzut CPU/GPU, błyskawiczne ładowanie | Wyższy narzut pamięci VRAM i baterii na mobile |
| **Przykłady z branży** | *Diablo II*, *Pillars of Eternity*, *Factorio*, *Hades* (postacie 3D wypalone do 2D) | *Wartales*, *Pathfinder: Wrath of the Righteous* |

> **Wniosek:** Modelowanie i animowanie w Blenderze z automatycznym wypalaniem **8-kierunkowych arkuszy klatek `.webp` + Normal Map** (Ścieżka A) daje **jakość animacji pełnego 3D przy zachowaniu 100% malarskiego uroku i wydajności obecnego silnika Ostrze 2.5D**, a jednocześnie pozostawia gotowe pliki `.glb`, jeśli kiedykolwiek zdecydujemy się na renderer real-time 3D.

---

## 2. Globalne standardy techniczne (wspólne dla obu modeli)

### 2.1. Skala, osie i punkt zakotwiczenia (*Origin*)
- **Wersja Blendera:** Blender `4.2 LTS` lub nowszy.
- **Jednostki:** metryczne (`Unit Scale = 1.0`, `1 BU = 1 metr`).
- **Orientacja modelu w Blenderze:** przód postaci skierowany w **`-Y`** (standard Blendera, eksportowany do glTF z `Y-Up` i `+Z` jako przód), góra to **`+Z`**.
- **Origin / Pivot (`0, 0, 0`):** dokładnie na płaszczyźnie ziemi (`Z = 0.0`), w geometrycznym środku ciężkości między stopami (bohater) lub między czterema łapami (wilk). Postać **nie może** lewitować ani zapadać się pod `Z = 0`.
- **Transformacje:** wszystkie obiekty przed rigowaniem muszą mieć zastosowane `Apply All Transforms` (`Scale = 1, 1, 1`, `Rotation = 0, 0, 0`).

### 2.2. Kamera izometryczna zgodna z silnikiem Ostrza (projekcja 2:1)
Silnik `IsoSceneView` używa klasycznej izometrii diamentowej **2:1** (`64×32 px` na kafelek):
- **Typ kamery:** `Orthographic` (ortograficzna — zero zniekształceń perspektywicznych przy zmianie pozycji na mapie).
- **Kąt elewacji (nachylenie w osi X):** **`60°`** (`30°` nad horyzontem — dokładnie odpowiada proporcji 2:1: $\sin(30^\circ) = 0.5$).
- **8 kierunków obrotu (oś Z kamery / turntable co 45°):**
  - `0` (`E`, prawo-góra / 3/4 tył-prawo), `1` (`SE`, prawo), `2` (`S`, 3/4 przód-prawo — **ujęcie bazowe**), `3` (`SW`, przód), `4` (`W`, 3/4 przód-lewo), `5` (`NW`, lewo), `6` (`N`, 3/4 tył-lewo), `7` (`NE`, tył).
  - *Uwaga:* dla szybkiego prototypu wystarczą 4 unikalne ujęcia (`SE/S/N/NE` — odbijane lustrzanie w silniku) lub pełne 8 kierunków (eliminuje efekt „zamiany ręki z mieczem” przy odbiciu lustrzanym!).
- **Kadrowanie przy wypalaniu sprite'ów:**
  - Rozdzielczość pojedynczej klatki: **`256×256 px`** (wypalane z `512×512` z filtrowaniem downscale dla ostrych krawędzi).
  - Wysokość sylwetki w kadrze: **78–84% wysokości klatki** (z bezpiecznym marginesem na rozmach miecza/włóczni i skok wilka, bez przycinania stóp i końcówki broni).
  - Tło: **100% przezroczyste (`Film → Transparent = ON`)**, **BEZ cienia na podłożu** (cień kontaktowy i dynamiczny półcień generuje silnik gry).

### 2.3. Biblia stylu „Ostrze Painterly 3D” (jak uniknąć „plastikowego CGI”)
Modele 3D **muszą** wyglądać jak spójna część malarskiego świata *Ostrza* (referencje w repo: `src/game/assets/actors/bohater_miecz_front.webp`, `bohater_wlocznia_front.webp`, `bohater_luk_front.webp`, `wilk_front.webp`):
- **Styl wizualny:** mroczne słowiańskie dark-fantasy (*Wiedźmin 3* / *Wartales* / *Pillars of Eternity*). Realistyczne, surowe proporcje — **zero anime, zero chibi, zero przesadzonych naramienników Warcrafta, zero „plastikowego” połysku**.
- **Materiały PBR (tłumienie plastiku):**
  - Tkaniny (wełna, len, płaszcz): `Roughness 0.85–0.96`, `Metallic 0.0`, wyraźna mikrofaktura splotu i zabrudzenia u dołu.
  - Skóra (pasy, buty, przeszywanica): `Roughness 0.65–0.82`, przetarcia na krawędziach (*edge wear*).
  - Futro (wilk): `Roughness 0.78–0.90`, lekki `Sheen 0.25–0.35` dla miękkości krawędzi sierści.
  - Stal (ostrza, klamry, grot): matowa, lekko zaśniedziała stal — `Metallic 0.80–0.90`, `Roughness 0.36–0.52` (nie lustrzany chrom!).
- **Malarskie tekstury (*Hand-Painted PBR*):**
  - Albedo (Base Color) powinno zawierać delikatnie wmalowany **Ambient Occlusion** w fałdach, pod pachami, pod brzuchem i pod kołnierzem, aby sylwetka była super czytelna nawet z wysokości kamery izometrycznej (~70–90 px na ekranie).
  - Zalecane lekkie podbicie skali detali (szwy, klamry, paski, kępki futra) o ~15–20% względem hiperrealizmu, aby nie zginęły przy pomniejszeniu do `88 px` wysokości.
- **Oświetlenie sceny wypalającej (Neutral Overcast Slavic Light):**
  - Miękkie światło główne (*Sun/Area*) z góry i lekko z przodu-lewej (`Azimuth ~35°`, `Elevation ~55°`, barwa lekko chłodno-neutralna `#F4F0E8`), bez ostrych kolorowych rim-lightów.
  - Słabe światło wypełniające (HDRI pochmurnego nieba, `Strength 0.45`), aby cienie były głębokie, ale czytelne.
  - Opcjonalny delikatny pass w Blender Compositor: **Kuwahara (Anisotropic, Size 2–3 px)** na obrazie `512×512` przed zmniejszeniem do `256×256` — nadaje renderowi 3D subtelny efekt pociągnięć pędzla identyczny z naszymi propami!

---

## 3. Specyfikacja Modelu 1: Główny Bohater (`hero_ostrze`)

### 3.1. Referencje w projekcie i rola
- **Referencje wizualne:**
  - `src/game/assets/actors/bohater_miecz_front.webp` / `bohater_miecz_back.webp`
  - `src/game/assets/actors/bohater_wlocznia_front.webp` / `bohater_wlocznia_back.webp`
  - `src/game/assets/actors/bohater_luk_front.webp` / `bohater_luk_back.webp`
  - Portrety olejne: `src/game/assets/portraits/hero_miecz.webp`, `hero_wlocznia.webp`, `hero_luk.webp`.
- **Docelowa wysokość na ekranie:** `targetHeightPx = 88 px`, `anchorY = 0.89`.

### 3.2. Proporcje, anatomia i modułowość (3 klasy broni na jednym rigu!)
Zamiast budować 3 osobne postacie, projektujemy **jeden spójny model bazowy + 3 przełączalne kolekcje ekwipunku** w tym samym pliku `.blend`:
- **Wzrost:** `1.80 m` (proporcje realistyczne: ~7.5 głowy, atletyczna, smukła sylwetka wojownika/wędrowca, nie kulturysta).
- **Wspólna baza (`Collection: Hero_Base`):**
  - Głowa (krótkie ciemne, lekko potargane włosy, surowa słowiańska twarz — czytelna z góry), szyja, dłonie (z osobnym kciukiem i zgrupowanymi palcami do pewnego chwytu broni), spodnie z grubego sukna, wysokie skórzane buty wiązane rzemykami, szeroki pas z sakwami i pochwą/kołczanem.
- **Wariant 1 — Miecznik (`Collection: Loadout_Sword`):**
  - Ciemny, podniszczony płaszcz podróżny z wełny (`#2E302C` / `#3B3831`) spięty żelazną zapinką, narzucony na ciemną skórzaną tunikę/kaftan (`#3E3127`), karwasze skórzane.
  - **Broń (`Weapon_Sword`):** słowiański miecz jednoręczny/półtoraręczny (`dł. całkowita 1.05 m`), prosty jelec z ciemnej stali, rękojeść owinięta brązową skórą, matowa stalowa głownia z wyraźnym zbroczem (lekko pogrubiona krawędź ostrza, by była wyraźna w skali 2.5D).
- **Wariant 2 — Włócznik (`Collection: Loadout_Spear`):**
  - Pikowana przeszywanica / lekka brygantyna w ciepłym rdzawym brązie (`#6B442E` / `#4E3222`) ze skórzanymi pasami i naramiennikami (bez długiego płaszcza, krótsza połka tuniki).
  - **Broń (`Weapon_Spear`):** jesionowa włócznia (`dł. całkowita 2.10 m`), liściasty stalowy grot ze skrzydełkami i rzemiennym oplotem pod grotem; trzymana oburącz w gotowości bojowej.
- **Wariant 3 — Łucznik / Zwiadowca (`Collection: Loadout_Bow`):**
  - Oliwkowo-mchowy płaszcz z kapturem (`#3F4A36` / `#2E3727`), lekka skórzana kurtka zwiadowcy, skórzany kołczan ze strzałami na plecach (jasne lotki dla czytelności sylwetki z tyłu!).
  - **Broń (`Weapon_Bow` + `Weapon_Arrow`):** refleksyjny łuk drewniany (`dł. 1.35 m`, ciemny cis/jesion `#5A3E28`) z widoczną, lekko pogrubioną cięciwą (z kością `bow_string` do naciągania!) i osobnym meshem strzały.

### 3.3. Paleta kolorów (HEX)
- Skóra twarzy i dłoni: `#C59B7B` (cień `#8A644B`)
- Ciemna skóra / buty / pasy: `#3A2B20` – `#523B2B`
- Płaszcz miecznika (grafit/torf): `#2D302B` – `#43463F`
- Przeszywanica włócznika (skóra/rdza): `#69422C` – `#85553A`
- Płaszcz zwiadowcy (mech/oliwka): `#3C4834` – `#546248`
- Stal matowa: `#8E959B` (cień `#4A5056`)
- Drewno broni: `#5B402A`

### 3.4. Budżet geometrii i tekstury
- **Geometria:** `12 000 – 20 000` trójkątów (baza + jeden loadout + broń). Czysta topologia oparta na quadach (*edge loops* wokół barków, łokci, kolan, bioder i pasa).
- **UV i Tekstury:** 2 zestawy tekstur (`2048×2048`, PNG/WebP):
  - `T_Hero_BodyArmor` (BaseColor, Roughness, Metallic, Normal, AO)
  - `T_Hero_Weapons` (BaseColor, Roughness, Metallic, Normal)

### 3.5. Szkielet (Armature)
- Standardowy rig humanoidalny (`Rigify Human` lub `Mixamo-compatible` z czystą hierarchią deformującą `DEF-*` do eksportu GLB):
  - `root` (na `0, 0, 0`) → `pelvis` → `spine_01`, `spine_02`, `spine_03` → `neck_01` → `head`
  - Kończyny górne: `clavicle_L/R` → `upperarm` → `forearm` → `hand` + uproszczone kości palców (kciuk + 2 grupy palców)
  - Kończyny dolne: `thigh_L/R` → `calf` → `foot` → `toe` (z kontrolerami **IK stóp** i *pole targets* kolan)
  - **Kości dodatkowe:**
    - `socket_hand_R`, `socket_hand_L`, `socket_back` (do przypinania broni bez ręcznego przesuwania)
    - `cloak_L_01..03`, `cloak_C_01..03`, `cloak_R_01..03` (3 łańcuchy kości dla miękkiego falowania płaszcza w biegu i przy zamachu)
    - `bow_string` (kość cięciwy łuku)

### 3.6. Lista obowiązkowych animacji (klipy NLA, 24 FPS)
Wszystkie cykle muszą idealnie zapętlać się (ostatnia klatka = pierwsza klatka, bez przeskoku).

| Nazwa klipu (NLA) | Klatki (24 FPS) | Pętla | Opis ruchu (pod kamerę izometryczną 2.5D) |
| :--- | :---: | :---: | :--- |
| `Idle_Explore` | 48 (2.0 s) | Tak | Naturalny oddech klatki piersiowej, lekkie przenoszenie ciężaru ciała, delikatny ruch dłoni z bronią i subtelne kołysanie płaszcza |
| `Idle_Combat` | 36 (1.5 s) | Tak | Obniżony środek ciężkości, szeroka garda, broń uniesiona w gotowości, szybszy oddech |
| `Walk` | 24 (1.0 s) | Tak | Pewny, naturalny chód wędrowca z wyraźnym przeciwskrętem barków i bioder oraz pracą kolan |
| `Run` | 16 (0.67 s) | Tak | Dynamiczny bieg z pochyleniem tułowia ~12° w przód, wyraźnym wybiciem z palców i falowaniem płaszcza |
| `Stealth_Walk` | 28 (1.17 s) | Tak | Przyczajony, niski chód skradania (`[C]`), ciche stawianie stóp, pochylone barki |
| `Attack_Sword` | 20 (0.83 s) | Nie | 3 czytelne fazy: *Wind-up* (kl. 1–5, odwiedzenie miecza i skręt bioder) → *Strike* (kl. 6–12, szerokie cięcie po łuku z wypadem nogi) → *Follow-through & Return* (kl. 13–20) |
| `Attack_Spear` | 20 (0.83 s) | Nie | Cofnięcie włóczni oburącz (kl. 1–5) → dalekie, dynamiczne pchnięcie z wypadem (kl. 6–12) → powrót do gardy (kl. 13–20) |
| `Attack_Bow` | 24 (1.0 s) | Nie | Uniesienie łuku i naciągnięcie cięciwy do policzka (kl. 1–10) → moment napięcia i strzał z lekkim odrzutem barku (kl. 11–16) → opuszczenie (kl. 17–24) |
| `Guard_Block` | 16 (0.67 s) | Tak | Zastawa bronią w poprzek tułowia, ugięte kolana, stabilna pozycja obronna |
| `Dodge_Sidestep` | 14 (0.58 s) | Nie | Szybki unik/uskok z niskim zejściem na nogach i rotacją tułowia |
| `Hit_Recoil` | 12 (0.50 s) | Nie | Gwałtowne odrzucenie górnej części tułowia i głowy w tył (kl. 1–4) + szybki powrót równowagi (kl. 5–12) |
| `Death_Collapse` | 24 (1.0 s) | Nie | Ugięcie kolan, upadek na bok/plecy z bezwładnym rozłożeniem płaszcza i broni; kończy się płaską pozą leżącą na `Z = 0` |

---

## 4. Specyfikacja Modelu 2: Wilk / Szary Basior (`wolf_ostrze`)

### 4.1. Referencje w projekcie i rola
- **Referencje wizualne:**
  - `src/game/assets/actors/wilk_front.webp` / `src/game/assets/actors/wilk_back.webp`
- **Docelowa wysokość na ekranie:** `targetHeightPx = 68 px`, `anchorY = 0.86`.
- **Warianty kolorystyczne (bonus):** jeden model + 2 tekstury BaseColor dają za darmo **Wilka Szarego** i **Czarnego Basiora / Alfę** (a po drobnej zmianie proporcji pyska/uszu — bazę dla **Psa Pasterskiego**!).

### 4.2. Proporcje, anatomia i sierść
- **Wymiary:** wysokość w kłębie **`0.85 m`**, długość tułowia (od klatki do zadu) **`1.30 m`**, ogon **`0.45 m`**.
- **Sylwetka:** prawdziwa, drapieżna anatomia europejskiego wilka szarego — głęboka, wąska klatka piersiowa, wyraźnie podkasany brzuch, mocny kark z bujną kryzą futra, długie i sprężyste łapy z wyraźnym stawem skokowym (*hock*), puszysty, lekko opuszczony ogon, wydłużony pysk z widocznymi kłami przy otwieraniu paszczy, spiczaste uszy.
- **Technika futra (KLUCZOWE dla 2.5D i GLB):**
  - **NIE używać** ciężkiego systemu włosów cząsteczkowych (Blender Hair Particles), ponieważ nie eksportuje się do glTF i zlewa się w szum przy `256×256 px`.
  - **Użyć rzeźbionej bryły + warstwowych pasm/kart futra (*sculpted fur clumps + low-poly hair cards*)** szczególnie na: **kryzie karku, policzkach, tylnej krawędzi łap oraz na ogonie**. Daje to niesamowicie ostrą, drapieżną, malarską sylwetkę z kamery izometrycznej!

### 4.3. Paleta kolorów (HEX)
- Grzbiet i czaprak (ciemny popiel/grafit): `#3C3E3B` – `#4E4E49`
- Boki i kryza karku (szary brąz/srebro): `#6D6A62` – `#8B8579`
- Podbrzusze, pierś i spód pyska (brudna kość/jasny popiel): `#A69E90` – `#BFB7A7`
- Nos, obwódki oczu, pazury: `#1D1B1A`
- Oczy: przygaszony, dziki bursztyn `#C98A2E` (bez neonowego świecenia!)
- Wnętrze paszczy / język: zgaszony karmazyn `#6E2C2B`, kły `#D6CEBC`

### 4.4. Budżet geometrii i tekstury
- **Geometria:** `8 000 – 15 000` trójkątów (łącznie z kartami futra i wnętrzem paszczy).
- **UV i Tekstury:** 1 główny zestaw `2048×2048` (`T_Wolf_Fur`: BaseColor, Roughness, Normal, AO + opcjonalny kanał Alpha dla kart futra).

### 4.5. Szkielet czworonoga (Armature)
Hierarchia przystosowana do realistycznego galopu i gryzienia (`Rigify Wolf` lub własny czysty rig):
- **Kręgosłup i głowa:** `root` (`0, 0, 0`) → `pelvis` → `spine_01`, `spine_02`, `spine_03` (kluczowe do wyginania grzbietu w galopie!) → `neck_01`, `neck_02` → `head` → `jaw` (otwieranie paszczy!) + `ear_L`, `ear_R`.
- **Ogon:** `tail_01` → `tail_02` → `tail_03` → `tail_04` (płynne falowanie i balans w biegu).
- **Łapy przednie (`L/R`):** `scapula` (łopatka — bardzo ważna przy wyciąganiu łap w galopie!) → `upper_arm` → `forearm` → `wrist` → `paw_front` (IK na łapie).
- **Łapy tylne (`L/R`):** `thigh` → `shin` → `hock` (staw skokowy — musi wyraźnie zginać się i prostować przy wybiciu!) → `paw_hind` (IK na łapie).

### 4.6. Lista obowiązkowych animacji (klipy NLA, 24 FPS)

| Nazwa klipu (NLA) | Klatki (24 FPS) | Pętla | Opis ruchu (pod kamerę izometryczną 2.5D) |
| :--- | :---: | :---: | :--- |
| `Idle_Alert` | 48 (2.0 s) | Tak | Wszystkie 4 łapy pewnie na ziemi; wyraźny oddech klatki, leniwe wachlowanie ogonem, lekkie strzyżenie uszami i subtelny ruch głową (węszenie) |
| `Walk_Prowl` | 24 (1.0 s) | Tak | Skradający się, drapieżny chód 4-taktowy z opuszczoną głową i barkami, płynna praca łopatek |
| `Run_Gallop` | 14 (0.58 s) | Tak | **Prawdziwy galop czworonoga:** pełne zgięcie i wyprost kręgosłupa, przednie łapy podwinięte w kolanach przy locie, mocne wybicie tylnych nóg ze stawu skokowego, **biologiczna stabilizacja głowy na poziomie celu**, falujący ogon |
| `Attack_Bite_Pounce` | 20 (0.83 s) | Nie | *Wind-up* (kl. 1–5: niskie przyczajenie na tylnych łapach, położone uszy) → *Strike* (kl. 6–12: skok w przód z szeroko rozwartą paszczą i wysuniętymi przednimi łapami) → *Follow-through* (kl. 13–20: lądowanie i powrót) |
| `Howl_Telegraph` | 30 (1.25 s) | Nie | Animacja telegrafu bossa/alfy: zadarcie pyska w górę, otwarcie paszczy, wyprost klatki piersiowej i napięcie mięśni |
| `Hit_Recoil` | 12 (0.50 s) | Nie | Szarpnięcie pyska i klatki w tył/bok z uniesieniem przedniej łapy i szybkim odzyskaniem równowagi |
| `Death_Collapse` | 22 (0.92 s) | Nie | Ugięcie łap, bezwładne przewrócenie się na bok z opadnięciem głowy i ogona na `Z = 0` |

---

## 5. Struktura dostarczanych plików i Checklista Odbioru (QA)

### 5.1. Oczekiwana paczka plików
```text
assets-3d/
├── hero_ostrze/
│   ├── hero_ostrze.blend          # Plik źródłowy z kolekcjami, rigiem, NLA i kamerą iso 2:1
│   ├── hero_ostrze_sword.glb      # Eksport glTF 2.0 (wariant Miecz)
│   ├── hero_ostrze_spear.glb      # Eksport glTF 2.0 (wariant Włócznia)
│   ├── hero_ostrze_bow.glb        # Eksport glTF 2.0 (wariant Łuk)
│   └── textures/                  # Tekstury PBR 2K (BaseColor, Roughness, Metallic, Normal, AO)
└── wolf_ostrze/
    ├── wolf_ostrze.blend          # Plik źródłowy z rigiem, NLA i kamerą iso 2:1
    ├── wolf_ostrze.glb            # Eksport glTF 2.0 (wszystkie akcje NLA)
    └── textures/                  # Tekstury PBR 2K (Szary Wilk + opcjonalny Czarny Basior)
```

### 5.2. Checklista odbioru (zanim zaakceptujemy model)
- [ ] **Skala i Origin:** Bohater ma `1.80 m`, Wilk `0.85 m` w kłębie, oba stoją stopami/łapami dokładnie na `Z = 0`, `Scale = (1, 1, 1)`.
- [ ] **Czytelność w skali 2.5D:** Testowy render z kamery ortograficznej `60°` zmniejszony do **`88 px` (bohater)** i **`68 px` (wilk)** ma wyraźną, drapieżną sylwetkę, czytelne kończyny, wyraźną broń i nie zlewa się w ciemną plamę.
- [ ] **Brak plastiku:** Materiały są matowe i malarskie (brak lustrzanych refleksów na skórze, tkaninie i futrze); kolorystyka pasuje obok `bohater_miecz_front.webp` i `wilk_front.webp`.
- [ ] **Czystość pętli:** `Idle`, `Walk`, `Run` / `Run_Gallop` zapętlają się w 100% płynnie (zero przeskoku między ostatnią a pierwszą klatką, brak ślizgania się stóp w miejscu poza cyklem *in-place*).
- [ ] **Animacje *In-Place*:** Wszystkie cykle ruchu (`Walk`, `Run`, `Run_Gallop`, `Stealth_Walk`) są animowane **w miejscu** (bez przesuwania kości `root` w przestrzeni — ruch po mapie realizuje silnik gry).
- [ ] **Czysty eksport GLB:** Plik `.glb` otwiera się bez błędów w przeglądarce (np. *glTF Viewer* / *Three.js Editor*) i zawiera wszystkie nazwane klipy animacji ze zgodnymi nazwami z tabel powyżej.
