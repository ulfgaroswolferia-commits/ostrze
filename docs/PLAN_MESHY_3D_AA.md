# Plan Produkcji Modeli 3D Klasy AA (Meshy.ai Pro + Blender 5.3.0) — Projekt Ostrze

Dokument roboczy i mistrzowska specyfikacja pełnego przejścia wszystkich postaci, bestii, bossów, kluczowych NPC, żywej fauny (w tym kruków na płotach) oraz wybranych „Hero Props” na **modele 3D klasy AA** (styl: *Pillars of Eternity* / *Diablo II: Resurrected* / *Wiedźmin 3*), wypalane automatycznie do 8-kierunkowych sprite sheetów WebP z mapami normalnych (`__normal.webp`).

> **Status:** Potok techniczny (`scripts/meshy-character.mjs` + `tools/blender/import_meshy.py`), mechanika kruków i żywej fauny (`AmbientCrowSystem` + `AmbientFaunaSystem`), wszystkie koncepty 2D (Partie 1–7) oraz **Partie 1–5** (Bohaterowie & Zbrojownia, Żywa Fauna, 8 Bestii Podstawowych, 5 Unikalnych Bossów, 9 Kluczowych NPC Tier 1 & Istota) są **ukończone**. Następny krok: **Partia 6 (Archetypy Świata & Hero Props 3D)** i **Partia 7 (Różnorodność Świata)**.

---

## 0. Zatwierdzone Decyzje Architektoniczne (`/grill-me`)

1. **Podział na Tiery rozdzielczości i kompresji (`--tier S|A|B|C`, waga całej gry ~75–90 MB zamiast ~450 MB):**
   - **Tier S (`--tier S`):** Bohaterowie + 5 Bossów — `256×256 px`, pełne zestawy klipów (6–10), 8 kierunków, WebP `quality = 84` (albedo) / `82` (normal).
   - **Tier A (`--tier A`):** 8 Bestii + towarzysze walczący — `192×192 px`, 6 klipów bojowych, 8 kierunków, WebP `84/82`.
   - **Tier B (`--tier B`):** NPC cywilni (miasta/wsie) — `192×192 px`, **tylko 2 klipy** (`Idle_Explore` + `Walk`), 8 kierunków, WebP `84/82`.
   - **Tier C (`--tier C`):** Żywa fauna (kruk, szczur, kura, sarna) — `128×128 px`, 3 klipy, 8 kierunków, WebP `84/82`.
2. **Animacje — model hybrydowy:**
   - Darmowa, raz pobrana biblioteka mocapów **Mixamo (`.fbx` In-Place)** dla wszystkich humanoidów (**0 kredytów Meshy**).
   - Dla bestii i fauny: Meshy Animation API lub nasz dedykowany rig w Blenderze.
3. **Koncepty 2D wejściowe (bez wyjątków):**
   - Ścisłe pary `front.png` + `back.png` (A-pose, puste dłonie, `#FFFFFF`, referencja portretu z Etapu C) dla **każdego ze wszystkich ~40 modeli**, zatwierdzane okiem przed wysłaniem do Meshy.
4. **Twarda bramka Pilotażu (Partia 1):**
   - Najpierw dopieszczamy **Partię 1 (`hero_ostrze_sword`, `hero_ostrze_spear` + 4 bronie 3D)** aż potwierdzimy w `/demo/` „TO JEST AA” — dopiero wtedy ruszamy seryjnie Partie 2–6 (łącznie ~1500 kr. ≈ 1.5–2 mies. planu Pro).
5. **Profil wizualny AA (`Painted PBR` — styl *Pillars of Eternity* / *Diablo II: Resurrected*):**
   - Ostre detale 3D z 30k poly bez rozmywania twarzy (bez mocnego filtra Kuwahara), zmatowione tkaniny i skóra (`Roughness 0.54..0.96`), wpieczone `Ambient Occlusion` w fałdy, subtelny chłodny **rim light** (`_dodaj_rim_light`) i pełne normal mapy pod dynamiczne pochodnie/ogniska.

---

## 1. Standard Artystyczny AA (Wspólny dla całego projektu)

### 1.1. Zasady konceptów 2D pod `Multi-Image-to-3D`
Każdy model (poza obiektami nieorganicznymi) powstaje z **pary spójnych konceptów 2D**:
- `docs/assets-3d/concepts/<modelId>/front.png` (1024×1024, czysty przód, A-pose),
- `docs/assets-3d/concepts/<modelId>/back.png` (1024×1024, czysty tył tej samej postaci, generowany z `front.png` jako referencją).

**Złote zasady konceptu pod Meshy (obowiązkowe!):**
1. **Puste dłonie (ZERO broni w dłoniach!)** — broń generujemy osobno jako sztywny `.glb` i doklejamy w Blenderze do kości `mixamorig:RightHand` / `LeftHand`. Dzięki temu ostrza nigdy się nie wyginają, a jeden model może zmieniać broń.
2. **Czysta A-pose (ramiona ok. 35–45° od tułowia, nogi lekko rozstawione, stopy płasko na ziemi)** — gwarantuje czysty auto-rigging bez sklejania pach i ud.
3. **Proporcje „Heroic Isometric” (lekko masywniejsze niż 1:8)** — na ekranie postać ma ~88–96 px wysokości: głowa, dłonie, pasy, naramienniki i kontrasty kolorystyczne muszą być wyraźnie czytelne z daleka.
4. **Spójność z portretami olejnymi (Etap C)** — każdy bohater i NPC posiadający portret w `src/game/assets/portraits/*.webp` używa go jako obowiązkowej referencji twarzy, fryzury, pancerza i palety barw.
5. **Kroje ubrań przyjazne animacji** — płaszcze i tuniki kończą się przed kolanem lub mają rozcięcie z przodu/boku (brak długich, pełnych spódnic sklejających kolana przy biegu).
6. **Oświetlenie neutralne studyjne + czyste białe tło `#FFFFFF` + brak cienia na podłożu** — Meshy nie wpieka wtedy fałszywych czarnych cieni w teksturę albedo.
7. **Mroczny, przyziemny folklor słowiański** — znoszona wełna, olejowana skóra, patynowana stal, zaschnięte błoto na butach; zero neonowych kolorów, zero „plastikowej” stylistyki anime/mobile.

### 1.2. Parametry Meshy REST API v2 (`scripts/meshy-character.mjs`)
- **Model:** `POST /openapi/v2/multi-image-to-3d`
  - `pose_mode: "a-pose"` (dla humanoidów) / `""` (dla bestii i propów)
  - `should_remesh: true`, `target_polycount: 30000` (20000 dla małej fauny)
  - `should_texture: true`, `enable_pbr: true`, `target_formats: ["glb"]`
  - `texture_prompt`: matowe tkaniny/skóra, słowiański realizm, brak połysku plastiku.
- **Auto-Rigging:** `POST /openapi/v2/rigging`
  - `skeleton_template: "mixamo"` (humanoidy), `height_meters`: wg tabeli poniżej.
- **Cache:** `.cache/meshy/<modelId>/state.json` (chroni kredyty przy wielokrotnym dopieszczaniu w Blenderze).

### 1.3. Lookdev AA i Wypalanie w Blenderze (`tools/blender/import_meshy.py`)
- **Rozdzielczość klatki:** `256×256 px` (supersampling 2.5–3× względem docelowego `targetHeightPx`), 8 kierunków (`0..7`), `24 fps`.
- **Shader AA:**
  - `Roughness` remapowany na `0.54..0.96` dla tkanin i skóry (stal zachowuje ostry blik),
  - `Specular IOR Level = 0.28` (zero plastikowego połysku),
  - wpieczone `Ambient Occlusion` (`distance=0.32`, `Multiply 0.42`) dla głębi fałd jak w ręcznie malowanym 2D,
  - wypalana pełna normal mapa `__normal.webp` z 30k-poligonowej geometrii (dynamiczne oświetlenie pochodni/ognisk w silniku).
- **Kalibracja w grze (`src/game/assets/blender3dActors.ts`):**
  - zmierzenie `frameScale`, `anchorY`, `anchorYByDir[0..7]` oraz `walkTilesPerCycle` / `runTilesPerCycle`,
  - weryfikacja wizualna `contact_sheet.png`, `index.html` i na żywo w `/demo/`.

---

## 2. Szacunek Kredytów Meshy Pro

Średni koszt 1 kompletnego modelu przez Meshy API v2:
- `multi-image-to-3d` + tekstura PBR ≈ **30 kredytów**
- `rigging` (`mixamo`) ≈ **5 kredytów**
- ewentualne klipy z `animations` API ≈ **0–15 kredytów** (albo **0 kredytów** przy użyciu darmowej biblioteki mocapów Mixamo `.fbx` retargetowanych w Blenderze — **zalecane!**)
- **Łącznie: ~35 kredytów / postać** (~25–28 modeli na 1 miesiąc planu Pro 1000 kr., lub ~15–20 z buforem na poprawki/rerolle).

---

## 3. Plan i Kolejność Wdrażania (6 Partii)

Wdrażamy **partiami** — po każdej partii: weryfikacja w `/demo/`, kalibracja w `blender3dActors.ts`, testy (`tsc`, `vitest`, `test:browser`), build `/dist/` + `/demo/` i commit.

---

### PARTIA 1 — Pilotaż Bohaterów & Zbrojownia (Najwyższy priorytet: 100% czasu na ekranie)
*Szacowany koszt: ~150–180 kredytów (2 bohaterów + 4 bronie 3D + bufor na dopracowanie lookdevu).*

| # | `modelId` | Rola / Referencja portretu | Wys. (m) | `targetHeightPx` | Broń osobna | Koncept 2D | Model 3D |
|---|---|---|---|---|---|---|---|
| 1.1 | `hero_ostrze_sword` | Adept Szkoły Ostrzy (Miecz) · `hero_miecz.webp` | 1.78 | 90 | `weapon_sword_ostrze` | [x] | [x] |
| 1.2 | `hero_ostrze_spear` | Adept Włócznik · `hero_wlocznia.webp` | 1.78 | 88 | `weapon_spear_aiel` | [x] | [x] |
| 1.3 | `weapon_sword_ostrze` | Długi miecz Szkoły Ostrzy (stal + skórzana rękojeść) | 1.10 | — | prop dłoni | [x] | [x] |
| 1.4 | `weapon_spear_aiel` | Smukła włócznia bojowa z liściastym grotem i skórzanym oplotem | 2.15 | — | prop dłoni | [x] | [x] |
| 1.5 | `weapon_axe_slavic` | Słowiański topór bojowy (dla hersztów/bandytów/straży) | 0.95 | — | prop dłoni | [x] | [x] |
| 1.6 | `weapon_shield_round` | Drewniana tarcza okrągła okuta żelazem z umbem | 0.72 | — | prop lewej dłoni | [x] | [x] |

**Zestaw klipów (10 klipów, 8 kierunków, Mixamo In-Place):**
`Idle_Explore`, `Idle_Combat`, `Walk`, `Stealth_Walk`, `Run`, `Attack_<Broń>` (`_1`, `_2`, `_3`), `Hit_Recoil`, `Death_Collapse`.

---

### PARTIA 2 — Żywa Fauna Otoczenia (Klimat *Diablo II: Resurrected* — w tym Kruki na Płotach!)
*Szacowany koszt: ~140 kredytów (4 małe zwierzęta) + wdrożenie mechaniki płoszenia w silniku.*

| # | `modelId` | Opis & Rola w świecie | Wys. (m) | `targetHeightPx` | Klipy animacji | Koncept 2D | Model 3D |
|---|---|---|---|---|---|---|---|
| 2.1 | `kruk_ostrze` | **Kruk siedzący na płotach / słupkach / ruinach** (czarne upierzenie z granatowym połyskiem, ostry dziób) | 0.42 | 34 | `Idle_Perch` (rozglądanie, stroszenie), `Takeoff` (zryw skrzydeł), `Fly_Away` (lot w górę po łuku) | [x] | [x] |
| 2.2 | `szczur_lochy` | Szczur z Kopalni, Krypt i Piwnic | 0.25 | 24 | `Idle_Sniff`, `Scurry_Run` | [x] | [x] |
| 2.3 | `kura_wies` | Kura / kogut na podwórzach Brzeziny i Osady Głuszec | 0.38 | 30 | `Idle_Peck`, `Walk_Scratch`, `Scatter_Flap` | [x] | [x] |
| 2.4 | `jelonek_las` | Sarna / Jeleń na obrzeżach polan i Traktu | 1.15 | 66 | `Idle_Graze`, `Alert_HeadUp`, `Bound_Flee` | [x] | [x] |

#### Specyfikacja techniczna mechaniki „Kruki na płotach” (`AmbientCrowSystem` w `engine/`):
- **Rozmieszczanie:** automatyczne osadzanie 2–4 kruków na wybranych kafelkach z propami `wood_fence` (`plot_pleciony`), `graveyard_fence` (`plot_cmentarny`), `signpost` (`drogowskaz`) i `perched_crow` (`ruiny_kruk` — w tym zachowanie interaktywności kruka z Ruin Strażnicy!).
- **Stany kruków:**
  1. `PERCHED`: odtwarza `Idle_Perch` na szczycie płotu (`zOffset ≈ +26 px`), co 4–9 s losowo obraca głowę lub lekko prostuje skrzydła.
  2. `SPOOKED` (wyzwalacz: bohater zbliża się na dystans `<= 3.0` kafelka — lub szybciej przy biegu, później przy skradaniu `[C]`!):
     - uruchamia jednorazowy dźwięk krakania + łopotu skrzydeł (`ostrzeAudio.ts`),
     - spawnuje 2–3 ciemne cząsteczki opadających piór,
     - odtwarza klip `Takeoff` (10 klatek @ 24 fps) i przechodzi w `FLYING`.
  3. `FLYING`: odtwarza zapętlony `Fly_Away`, wznosząc się po łuku w kierunku przeciwnym do bohatera (`zOffset` rośnie wykładniczo, skalowanie lekko rośnie w perspektywie), aż wyleci poza kadr i płynnie wygasi alfę.
- Ten sam lekki system ambientowej fauny obsłuży uciekające szczury w lochach, rozbiegające się kury na wsi i płoszone sarny w lesie.

---

### PARTIA 3 — Wszystkie 8 Bestii i Potworów Podstawowych
*Szacowany koszt: ~280 kredytów (8 modeli × ~35 kr.).*

| # | `modelId` | Klucz w `painterlyActors.ts` | Opis słowiański (zero bajkowości — styl *Wiedźmin 3*) | Wys. (m) | `targetHeightPx` | Rig | Koncept 2D | Model 3D |
|---|---|---|---|---|---|---|---|---|
| 3.1 | `wilk_aa` | `wilk` | Szary leśny wilk, gęsta skołtuniona sierść, blizny na pysku | 0.85 | 68 | quadruped | [x] | [x] |
| 3.2 | `pies_aa` | `pies` | Pies pasterski / ogar myśliwski (skórzana obroża z ćwiekami) | 0.78 | 62 | quadruped | [x] | [x] |
| 3.3 | `dzik_aa` | `dzik` | Masywny odyniec z zakrzywionymi szablami i błotem na szczecinie | 0.90 | 66 | quadruped | [x] | [x] |
| 3.4 | `zmija_aa` | `zmija` | Gruba żmija leśna o zygzakowatej łusce, uniesiony przód do ataku | 0.55 | 54 | spine chain | [x] | [x] |
| 3.5 | `skrzat_aa` | `skrzat` | Złośliwy kudłaty biesek domowy/leśny, szpiczaste uszy, łachmany | 1.05 | 58 | mixamo (short) | [x] | [x] |
| 3.6 | `utopiec_aa` | `utopiec` | Oślizgły, sinobłękitny topielec bagienny z płetwami grzbietowymi i pazurami | 1.68 | 84 | mixamo | [x] | [x] |
| 3.7 | `blednik_aa` | `blednik` | Widmowy ognik bagienny: ciemny rdzeń z kości, korzeni i porwanych szmat + bursztynowo-cyjanowa poświata | 1.55 | 76 | hover rig | [x] | [x] |
| 3.8 | `upior_aa` | `upior` | Upiór Nocy: postrzępiony ciemny całun, kościane dłonie, pusta kapturowa czaszka, zimna poświata | 1.85 | 90 | mixamo + float | [x] | [x] |

**Zestaw klipów bestii (6 klipów, 8 kierunków):**
`Idle_Alert`, `Walk_Prowl`, `Run_Gallop`, `Attack_Primary`, `Hit_Recoil`, `Death_Collapse`.

---

### PARTIA 4 — 5 Unikalnych BOSSów Fabularnych (Skala +15–25%, monumentalne sylwetki)
*Szacowany koszt: ~175 kredytów (5 modeli).*

| # | `modelId` | Boss w mapach (`chapter1Maps.ts` / `chapter2Maps.ts`) | Unikalny design AA | Wys. (m) | `targetHeightPx` | Koncept 2D | Model 3D |
|---|---|---|---|---|---|---|---|
| 4.1 | `boss_basior` | **Basior z Wąwozu** (Akt I) | Ogromny, czarny alfa-wilk z białą grzywą blizn i złamaną strzałą w barku | 1.10 | 82 | [x] | [x] |
| 4.2 | `boss_herszt` | **Herszt Zbójców** (Ruiny Strażnicy / Bór) | Potężny wojownik: ciężki szyszak z kolczugą, lamelka, poszarpany karmazynowy płaszcz, topór + tarcza | 1.92 | 98 | [x] | [x] |
| 4.3 | `boss_pradawny_topielec` | **Pradawny Topielec** (Bagna Szarej Wody) | Zgarbiony bagienny kolos porośnięty wodorostami, żebrami i rozbitym łańcuchem | 2.05 | 102 | [x] | [x] |
| 4.4 | `boss_dowodca_oblawy` | **Herszt Dowódca Obławy** (Oficer Cesarskiej Obławy) | Bogato zdobiony szyszak z końskim włosiem, ciężki pancerz lamelkowy, długa peleryna oficerska | 1.95 | 100 | [x] | [x] |
| 4.5 | `boss_zmora_kopalni` | **Zmora z Kopalni** (Kopalnia Gwiezdnego Żelaza) | Lewitujący koszmar: korona z czarnych odłamków gwiezdnego metalu, rozerwany całun, długie szpony | 2.10 | 106 | [x] | [x] |

---

### PARTIA 5 — Kluczowi NPC Fabularni Tier 1 & Istota (9 modeli, 100% spójni z portretami Etapu C)
*Szacowany koszt: ~315 kredytów (9 modeli; klipy bazowe współdzielone z Partii 1: `Idle_Explore`, `Walk`, opcjonalnie `Idle_Combat`/`Attack` dla towarzyszy!).*

| # | `modelId` | Postać | Referencja portretu | Atrybut / Broń w Blenderze | Wys. (m) | `targetHeightPx` | Koncept 2D | Model 3D |
|---|---|---|---|---|---|---|---|---|
| 5.1 | `istota_aa` | **Istota zza Gwiazd** | `portret_istota.webp` | Posągowa, nieludzka poza, twarz z czarnego szkła, starożytne szaty | 1.98 | 96 | [x] | [x] |
| 5.2 | `wojowniczka_aa` | **Ragnosława** (Adeptka) | `portret_ragnoslawa.webp` | `weapon_spear_aiel` | 1.74 | 86 | [x] | [x] |
| 5.3 | `mistrz_szkoly_aa` | **Mistrz Gnieworad / Radogost** | `portret_gnieworad.webp` | `weapon_sword_ostrze` (starszy mistrz, płaszcz z futrem) | 1.84 | 90 | [x] | [x] |
| 5.4 | `skarimir_aa` | **Skarimir** (Adept · Miecz) | `portret_skarimir.webp` | `weapon_sword_ostrze` | 1.80 | 88 | [x] | [x] |
| 5.5 | `wojmir_aa` | **Wojmir** (Adept · Pisarczyk) | `portret_wojmir.webp` | Zwój / torba skryby | 1.72 | 84 | [x] | [x] |
| 5.6 | `kurier_aa` | **Kurier w Czerwonym Płaszczu** | `portret_kurier.webp` | Charakterystyczny karmazynowy płaszcz z kapturem + tuba na listy | 1.76 | 86 | [x] | [x] |
| 5.7 | `kowal_aa` | **Kowal Zbych** | `portret_kowal.webp` | Ciężki skórzany fartuch + `weapon_hammer_smith` | 1.82 | 88 | [x] | [x] |
| 5.8 | `karczmarz_aa` | **Karczmarz Wrzosek** | `portret_wrzosek.webp` | Krępa sylwetka, fartuch karczmarza, pas z kluczami | 1.74 | 86 | [x] | [x] |
| 5.9 | `corka_borka_aa` | **Córka Borka** | `portret_corka.webp` | Młoda dziewczyna, lniana sukienka, chusta, koszyk | 1.48 | 72 | [x] | [x] |

---

### PARTIA 6 — Archetypy Świata & Hero Props 3D (Domknięcie 100% gry)
*Szacowany koszt w Meshy: ~330 kredytów (6 archetypów NPC = 210 kr. + 4 Hero Props = 120 kr.).*
> **UWAGA — Zaległość Meshy (reset puli: 8.01.2027, 20:41 PL):** Wszystkie 6 archetypów z Partii 6A oznaczono `[~]` — są obecnie wypalone i aktywne w grze jako **tymczasowe recolorowane warianty 3D z Blendera** (0 kredytów, własna broń 3D i paleta), aby pokryć 100% NPC w 3D AA. Po odnowieniu kredytów Meshy należy wygenerować dla nich właściwe modele z gotowych konceptów 2D.

**6A. Archetypy NPC (6 modeli — pokrywają wszystkich pozostałych mieszkańców i wrogów):**
| # | `modelId` | Pokrywa | Referencja portretu | Warianty broni w Blenderze | Koncept 2D | Model 3D |
|---|---|---|---|---|---|---|
| 6.1 | `straznik_aa` | Komendant Wszebor, Strażnicy, Wartownicy | `portret_wszebor.webp` | włócznia (`weapon_spear_aiel`) | [x] | [~] *(tymcz. recolor)* |
| 6.2 | `bandyta_aa` | Bandyci, Maruderzy, Kłusownicy, Łucznicy | — (ciemna przeszywanica, kaptur/chusta) | topór (`weapon_axe_slavic`) | [x] | [~] *(tymcz. recolor)* |
| 6.3 | `kupiec_aa` | Kupiec Ostromir, Kwatermistrz, Rusznikarz | `portret_ostromir.webp` | bogaty kaftan, sakwy | [x] | [~] *(tymcz. recolor)* |
| 6.4 | `kobieta_wies_aa` | Żona Borka, Zielarka, Wieśniaczki | `portret_zona_borka.webp` | chusta, lniany strój | [x] | [~] *(tymcz. recolor)* |
| 6.5 | `wiesniak_aa` | Osadnicy, Górnicy, Drwale, Pielgrzymi | `portret_pielgrzym.webp` | gruba koszula, kamizelka | [x] | [~] *(tymcz. recolor)* |
| 6.6 | `zwiadowca_aa` | Zwiadowcy, Leśniczy, Gajowy, Wędrowcy | `portret_zwiadowcy.webp` | miecz (`weapon_sword_ostrze`), zielony płaszcz | [x] | [~] *(tymcz. recolor)* |

**6B. Wybrane „Hero Props 3D” (obiekty zasługujące na rzeźbę 3D + normal mapy reagujące na pochodnie):**
| # | `modelId` | Gdzie w grze | Dlaczego warto w 3D | Koncept 2D | Model 3D |
|---|---|---|---|---|---|
| 6.7 | `prop_oltarz_runiczny` | Ołtarze Gwiezdnego Żelaza / Kapliczki | Centralny obiekt fabularny; rzeźbiony słowiański idol + normal mapa daje magiczną głębię pod pochodniami | [x] | [ ] |
| 6.8 | `prop_brama_szlaku` | Trakt, Bród, wejścia do lokacji | Monumentalny słup/brama graniczna w 4 kierunkach | [x] | [ ] |
| 6.9 | `prop_manekin_treningowy` | Dziedziniec Szkoły Ostrzy | Z prostą animacją kołysania po uderzeniu! | [x] | [ ] |
| 6.10 | `prop_woz_kupiecki` | Huby (Bród, Głuszec, Trakt) | Duży, wieloplanowy obiekt centralny (koła, beczki, plandeka) — w 3D wygląda bez porównania lepiej niż płaski prop | [x] | [ ] |

---

### PARTIA 7 — Różnorodność Świata & Brakujący Portretowi NPC (Zero „klonów” w hubach i zasadzkach)
*Szacowany koszt: **410 kredytów** (10 postaci × 35 kr. = 350 kr. + 2 bronie × 30 kr. = 60 kr.; po wypaleniu uzupełnione darmowym recolorowaniem w Blenderze dla wariantów kolorystycznych).*

| # | `modelId` | Rola / Pokrywa | Referencja portretu | Koncept 2D | Model 3D |
|---|---|---|---|---|---|
| 7.1 | `radogost_aa` | Instruktor Radogost (Brzezina — osobny od Gnieworada) | `portret_instruktor.webp` | [x] | [ ] |
| 7.2 | `szkarad_aa` | Rusznikarz Szkarad (Wilczy Bród — osobny od Ostromira) | `portret_szkarad.webp` | [x] | [ ] |
| 7.3 | `dobrogost_aa` | Kwatermistrz Dobrogost (Brzezina) | `portret_kwatermistrz.webp` | [x] | [ ] |
| 7.4 | `wiesniak_mlody_aa` | Młody parobek / pomocnik Gniewosz / młodzi osadnicy | — | [x] | [ ] |
| 7.5 | `gornik_drwal_aa` | Górnicy, kopacze, drwale, młynarze (Ostap, Radosz, Jerzy) | — | [x] | [ ] |
| 7.6 | `kramarz_aa` | Kramarz z Brodu, Kramarz Wędrowny, Furman Sieciech | — | [x] | [ ] |
| 7.7 | `zielarka_aa` | Siostra Halina, Bagienna Zielarka, Znachorka | — | [x] | [ ] |
| 7.8 | `bandyta_lucznik_aa` | Kłusownicy Łucznicy / Zbójcy Łucznicy (5 osobnych wrogów) | — | [x] | [ ] |
| 7.9 | `soltys_aa` | Sołtys (Starosta Osady Głuszec) | — | [x] | [ ] |
| 7.10 | `maruder_ciezki_aa` | Ciężcy Maruderzy, Najemnicy, Zbirowie w hełmach | — | [x] | [ ] |
| 7.11 | `weapon_club_bandit` | Okuta pałka / maczuga rozbójnika | prop dłoni | [x] | [ ] |
| 7.12 | `weapon_pickaxe_miner` | Kilof górniczy | prop dłoni | [x] | [ ] |

---

### PARTIA 8 — Akt III: Gwiazdy (5 nowych modeli wrogów i bossa Szklanego Wzgórza)
*Szacowany koszt w Meshy: **175 kredytów** (5 postaci × 35 kr.: 4 przeciwników Tier A + 1 boss Tier S). Do czasu doładowania/resetu kredytów Meshy wszystkie 5 ról korzysta z istniejących 8-kierunkowych modeli 3D AA z `painterlyActors.ts`.*

| # | `modelId` | Rola / Pokrywa | Referencja portretu | Koncept 2D (`front` / `back`) | Model 3D |
|---|---|---|---|---|---|
| 8.1 | `boss_pelnomocnik_rdzenia` | Pełnomocnik Rdzenia (Boss Aktu III — Ruiny Stacji, Tier S) | `portret_pelnomocnik.webp` | [x] `front.png` + `back.png` | [ ] *(tymcz. `istota_aa`)* |
| 8.2 | `straz_szklanna_aa` | Strażnik Szklany (Pole Szkła, Szczelina Odłamków, Łódź) | — | [x] `front.png` + `back.png` | [ ] *(tymcz. `straznik_aa`)* |
| 8.3 | `straznik_progu_aa` | Strażnik Progu (Wrak Maszyny, Krypta Astrolabium, Stacja) | — | [x] `front.png` + `back.png` | [ ] *(tymcz. `straznik_aa`)* |
| 8.4 | `szeptacz_aa` | Szeptacz (Krater, Zapadlisko Ciszy, Szczelina Odłamków) | — | [x] `front.png` + `back.png` | [ ] *(tymcz. `bandyta_aa`)* |
| 8.5 | `kustosz_kabli_aa` | Kustosz Kabli (Krater, Krypta Astrolabium, Stacja) | — | [x] `front.png` + `back.png` | [ ] *(tymcz. `bandyta_aa`)* |

**Portrety olejne Aktu III (100% GOTOWE w `src/game/assets/portraits/`):**
- `portret_hieronim.webp`, `portret_brygida.webp`, `portret_stary_zolnierz.webp`, `portret_pelnomocnik.webp`.

---

### PARTIA 9 — Akt IVa–IVc: Front, Stolica Ulfgród & Loch pod Pałacem
*Szacowany koszt w Meshy: **245 kredytów** (7 postaci × 35 kr.: 5 frakcyjnych przeciwników Tier A + 2 bossowie Tier S). Do czasu doładowania/resetu kredytów Meshy wszystkie role korzystają z dopasowanych 8-kierunkowych modeli 3D AA w `painterlyActors.ts`.*

| # | `modelId` | Rola / Pokrywa | Referencja portretu (100% GOTOWE) | Koncept 2D | Model 3D |
|---|---|---|---|---|---|
| 9.1 | `boss_setnik_hauk` | Setnik Hauk (Boss Aktu IVa — Przedni obóz Jarnowian, Tier S) | `portret_setnik_hauk.webp` *(gotowy)* | [x] `front.png` + `back.png` | [ ] *(tymcz. `straznik_aa`)* |
| 9.2 | `boss_niespiacy_straznik` | Nieśpiący (Boss Aktu IVc — Loch pod Pałacem, Tier S) | `portret_niespiacy.webp` *(gotowy)* | [x] `front.png` + `back.png` | [ ] *(tymcz. `istota_aa`)* |
| 9.3 | `jarnowski_strzelec_aa` | Jarnowski Strzelec z rusznicą (Front & Jarnowo) | — | [x] `front.png` + `back.png` | [ ] *(tymcz. `bandyta_aa`)* |
| 9.4 | `cesarski_pikinier_aa` | Cesarski Pikinier & Kusznik (Front & Stolica) | — | [x] `front.png` + `back.png` | [ ] *(tymcz. `straznik_aa`)* |
| 9.5 | `cesarski_weszyciel_aa` | Cesarski Węszyciel & Patrol Miejski (Ulfgród) | — | [x] `front.png` + `back.png` | [ ] *(tymcz. `straznik_aa`)* |
| 9.6 | `upior_schodow_aa` | Upiór Schodów (Wodociągi, Klasztor, Loch) | — | [x] `front.png` + `back.png` | [ ] *(tymcz. `upior_aa`)* |
| 9.7 | `rzezimieszek_port_aa` | Rzezimieszek z Portu, Szabrownik & Kieszonkowiec | — | [x] `front.png` + `back.png` | [ ] *(tymcz. `bandyta_aa`)* |

**Portrety olejne 2D Aktu IVa–IVc (100% GOTOWE w `src/game/assets/portraits/`):**
- `portret_dobromila.webp` (Medyczka Dobromiła), `portret_setnik_hauk.webp`, `portret_hjalmar.webp`, `portret_smyk.webp`, `portret_cesarz.webp`, `portret_niespiacy.webp`.

---

### PARTIA 10 — Akt V–VI: Jarnowo & Wir na Łysej Skale (Finał Kampanii)
*Szacowany koszt w Meshy: **175 kredytów** (5 postaci × 35 kr.: 3 przeciwników Tier A + 2 bossowie Tier S).*

| # | `modelId` | Rola / Pokrywa | Referencja portretu (100% GOTOWE) | Koncept 2D | Model 3D |
|---|---|---|---|---|---|
| 10.1 | `boss_straznik_czarnego_szkla` | Strażnik Czarnego Szkła (Boss Aktu V — Dom z Czarnego Szkła, Tier S) | `portret_straznik_szkla.webp` *(gotowy)* | [x] `front.png` + `back.png` | [ ] *(tymcz. `istota_aa`)* |
| 10.2 | `boss_istota_wir` | Istota Szklana (Boss Finałowy Aktu VI — Wir na Łysej Skale, Tier S) | `portret_istota.webp` *(gotowy)* | [x] `front.png` + `back.png` | [ ] *(tymcz. `istota_aa`)* |
| 10.3 | `sluga_wiru_aa` | Sługa Wiru & Strażnik Wiru (Łysa Skała & Wir) | — | [x] `front.png` + `back.png` | [ ] *(tymcz. `upior_aa`)* |
| 10.4 | `jarnowski_kowal_aa` | Jarnowski Kowal & Weteran Wyspiarzy | — | [x] `front.png` + `back.png` | [ ] *(tymcz. `bandyta_aa`)* |
| 10.5 | `szabrownik_wrakow_aa` | Szabrownik Wraków (Cmentarz Łodzi, Wraki Floty, Rafy) | — | [x] `front.png` + `back.png` | [ ] *(tymcz. `bandyta_aa`)* |

**Portrety olejne 2D Aktu V–VI (100% GOTOWE w `src/game/assets/portraits/`):**
- `portret_hetman.webp` (Hetman Skjeldomir), `portret_kowal_wyspy.webp` (Kowal Ragnar), `portret_kapitan_przystani.webp`, `portret_straznik_szkla.webp`.

---

### PARTIA 11 — Komplet Bez Półśrodków: Unikalni Portretowi NPC Aktów III–VI & Zbrojownia Frakcyjna
*Szacowany koszt w Meshy: **475 kredytów** (11 postaci × 35 kr. = 385 kr. + 3 bronie 3D × 30 kr. = 90 kr.). Domyka 100% nazwanych postaci portretowych od Prologu do Epilogu (zero współdzielonych sylwetek dla kluczowych bohaterów fabularnych) oraz dedykowane uzbrojenie frakcyjne.*

**11A. Unikalni Portretowi NPC Aktów III–VI (+ Tomasz z Aktu I–III) — 11 modeli (Tier B `Idle_Explore` + `Walk`; dowódcy opcjonalnie Tier A):**
| # | `modelId` | Postać & Akt | Referencja portretu (100% GOTOWE) | Atrybut / Broń w Blenderze | Wys. (m) | `targetHeightPx` | Koncept 2D | Model 3D |
|---|---|---|---|---|---|---|---|---|
| 11.1 | `hieronim_aa` | **Hieronim** (Astrolog z Obserwatorium, Akt III) | `portret_hieronim.webp` | Długa szata uczonego, mosiężne astrolabium u pasa | 1.78 | 88 | [x] `front.png` + `back.png` | [ ] |
| 11.2 | `brygida_aa` | **Brygida** (Rzemieślniczka, Akt III) | `portret_brygida.webp` | Skórzany fartuch rzemieślniczy, pas z narzędziami | 1.68 | 82 | [x] `front.png` + `back.png` | [ ] |
| 11.3 | `stary_zolnierz_aa` | **Stary Żołnierz** (Ostatnia Strażnica, Akt III) | `portret_stary_zolnierz.webp` | Zniszczona brygantyna, siwa broda, `weapon_spear_aiel` | 1.80 | 88 | [x] `front.png` + `back.png` | [ ] |
| 11.4 | `kapitan_bratoslaw_aa` | **Kapitan Bratosław** (Dowódca Frontu, Akt IVa) | `portret_kapitan_bratoslaw.webp` | Oficerska zbroja płytowo-kolcza, płaszcz frontowy, `weapon_sword_ostrze` | 1.86 | 92 | [x] `front.png` + `back.png` | [ ] |
| 11.5 | `dobromila_aa` | **Medyczka Dobromiła** (Obóz polowy, Akt IVa) | `portret_dobromila.webp` | Lniany fartuch medyczny, torba z ziołami i bandażami | 1.68 | 82 | [x] `front.png` + `back.png` | [ ] |
| 11.6 | `hjalmar_aa` | **Hjalmar** (Karczmarz w Ulfgrodzie, Akt IVb) | `portret_hjalmar.webp` | Barczysta sylwetka północniaka, skórzana kamizelka, fartuch | 1.84 | 90 | [x] `front.png` + `back.png` | [ ] |
| 11.7 | `smyk_aa` | **Smyk** (Uliczny Informator, Akt IVb) | `portret_smyk.webp` | Szczupła sylwetka, kaptur, znoszona kurtka miejskiego łotrzyka | 1.64 | 80 | [x] `front.png` + `back.png` | [ ] |
| 11.8 | `cesarz_ragnomir_aa` | **Cesarz Ragnomir** (Pałac w Ulfgrodzie, Akt IVb–IVc) | `portret_cesarz.webp` | Purpurowo-złote szaty cesarskie, futrzany płaszcz, diadem/korona | 1.84 | 92 | [x] `front.png` + `back.png` | [ ] |
| 11.9 | `hetman_skjeldomir_aa` | **Hetman Skjeldomir** (Jarnowo, Akt V–VI) | `portret_hetman.webp` | Ciężki pancerz wyspiarski z futrem wilczym, `weapon_axe_slavic` | 1.90 | 94 | [~] `front.png` *(brak `back.png`)* | [ ] |
| 11.10 | `kapitan_wars_aa` | **Kapitan Wars** (Przystań w Jarnowie, Akt V–VI) | `portret_kapitan_przystani.webp` | Sztormowy płaszcz żeglarski, skórzane buty morskie, szabla/pas | 1.80 | 88 | [ ] | [ ] |
| 11.11 | `tomasz_aa` | **Tomasz** (Wędrowiec ze Szklanego Wzgórza, Akt I–III) | `portret_tomasz.webp` | Podróżny płaszcz z kapturem, kostur/plecak, blizny od szkła | 1.76 | 86 | [ ] | [ ] |

**11B. Zbrojownia Frakcyjna 3D (3 bronie sztywne `.glb`, `--skip-rigging`):**
| # | `modelId` | Dla kogo w grze | Wys. / Dł. (m) | Koncept 2D | Model 3D |
|---|---|---|---|---|---|
| 11.12 | `weapon_bow_hunter` | `bandyta_lucznik_aa` (Partia 7) & kłusownicy | 1.35 | [x] *(gotowy)* | [ ] |
| 11.13 | `weapon_arquebus_jarnowo` | `jarnowski_strzelec_aa` (Partia 9) — czarnoprochowa rusznica pod VFX wystrzału | 1.25 | [ ] | [ ] |
| 11.14 | `weapon_pike_imperial` | `cesarski_pikinier_aa` (Partia 9) — długa cesarska pika/halabarda | 2.30 | [ ] | [ ] |

---

### Zbiorczy Budżet Kredytów Meshy (Komplet Produkcyjny: Partie 6–11)

Stawki Meshy REST API v2: **35 kr.** / postać z riggingiem (`multi-image-to-3d` 20 kr. + tekstura PBR `meshy-7` 10 kr. + `rigging` 5 kr. + darmowe Mixamo 0 kr.), **30 kr.** / prop lub broń (`--skip-rigging`).

| Partia | Modele | Koncepty 2D | Koszt czysty | Z buforem (+15%) | Priorytet wdrożenia |
|---|---|---|---|---|---|
| **6A** (Archetypy NPC — podmiana recolorów) | 6 postaci | 6/6 [x] | 210 kr. | ~245 kr. | **1** (widoczne w całej grze) |
| **8** (Akt III: Boss + 4 wrogów) | 5 postaci | 5/5 [x] | 175 kr. | ~200 kr. | **2** (likwidacja placeholderów Aktu III) |
| **9** (Akt IV: 2 Bossów + 5 wrogów) | 7 postaci | 7/7 [x] | 245 kr. | ~285 kr. | **3** (likwidacja placeholderów Aktu IV) |
| **10** (Akt V–VI: 2 Bossów + 3 wrogów) | 5 postaci | 5/5 [x] | 175 kr. | ~200 kr. | **4** (finał kampanii i Epilog) |
| **7** (Różnorodność Aktów I–II + 2 bronie) | 10 postaci + 2 bronie | 12/12 [x] | 410 kr. | ~470 kr. | **5** (zero klonów w hubach I–II) |
| **6B** (4 Hero Props 3D) | 4 propy | 4/4 [x] | 120 kr. | ~140 kr. | **6** (efekt wow w kluczowych punktach) |
| **11A + 11B** (Portretowi NPC III–VI + 3 bronie) | 11 postaci + 3 bronie | 9/14 [x] + 1 [~] *(pozostało 7 obrazów)* | 475 kr. | ~545 kr. | **7** (komplet 100% bez półśrodków) |
| **RAZEM (Partie 6–11)** | **53 modele** *(44 postacie + 9 propów/broni)* | **48/53 [x] + 1 [~]** | **1 810 kr.** | **~2 085 kr.** | — |

> **Saldo i zakupy:** Na koncie pozostało `16 kr.` → do domknięcia **100% produkcji bez półśrodków** potrzeba **1 794 kr. bazowo** lub **~2 070 kr. z realistycznym buforem ~15% na rerolle** (np. **2 pełne cykle Meshy Pro 2×1000 kr.** albo **jednorazowe doładowanie ~2000–2200 kr.**).
> **Uwaga dot. Partii 11:** 7 brakujących obrazów konceptów 2D (`hetman_skjeldomir_aa/back.png`, pary dla `kapitan_wars_aa` i `tomasz_aa`, oraz `weapon_arquebus_jarnowo` i `weapon_pike_imperial`) można wygenerować w dowolnym momencie po resecie kwoty generatora obrazów (niezależnie od Meshy), a realizację w Meshy warto zacząć od **Partii 6A → 8 → 9 → 10**, bo tam 100% konceptów już leży gotowe na dysku.

---

## 4. Szablon Promptu 2D (do generowania konceptów w `docs/assets-3d/concepts/`)

### Przód (`front.png`):
> Full-body 3D character turnaround concept art, strict **front orthographic view**, neutral symmetrical **A-pose** (arms angled 40 degrees away from torso, **empty open hands, NO weapons, NO shields, NO held items**), feet slightly apart flat on the ground. Dark grounded Slavic fantasy CRPG style (Pillars of Eternity / Diablo II Resurrected / Witcher 3), slightly heroic isometric proportions with chunky readable silhouettes, matte weathered wool, oiled leather, patinated steel, muted earthy palette. Even neutral studio lighting, **no harsh shadows, no ground shadow, pure solid white `#FFFFFF` background**. [OPIS KONKRETNEJ POSTACI + REFERENCJA PORTRETU].

### Tył (`back.png`, z `front.png` jako obrazem referencyjnym):
> Exact **rear orthographic back view** of the same character from the reference image, matching every garment, strap, color, hair, boots, and proportions 1:1. Strict symmetrical **A-pose**, **empty hands, NO weapons**, even neutral studio lighting, **no ground shadow, pure solid white `#FFFFFF` background**.

---

## 5. Procedura Uruchomienia po Aktywacji Planu Meshy Pro

1. Wpisz `MESHY_API_KEY=...` do lokalnego `.env` (utworzonego z `.env.example`).
2. Dla każdego modelu z bieżącej partii uruchamiamy:
   ```powershell
   npm run meshy:character -- `
     --id <modelId> `
     --front docs/assets-3d/concepts/<modelId>/front.png `
     --back docs/assets-3d/concepts/<modelId>/back.png `
     --weapon <sword|spear|none> `
     --clips-dir tools/blender/assets-3d/mixamo_<typ>
   ```
3. Oglądamy `tools/blender/out/meshy_preview/<modelId>/contact_sheet.png` oraz `index.html`.
4. Kalibrujemy `MODEL_FRAME_SCALE_OVERRIDES`, `MODEL_ANCHOR_Y_OVERRIDES` i `MODEL_ANCHOR_Y_BY_DIR` w `src/game/assets/blender3dActors.ts` i podpinamy klucz w `src/game/assets/painterlyActors.ts`.
5. Weryfikujemy w `/demo/`, puszczamy `tsc`, `vitest`, `test:browser`, `npm run build`, `npm run build:demo` i synchronizujemy przez `node scripts/commit-sync.mjs`.
