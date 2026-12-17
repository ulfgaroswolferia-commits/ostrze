# Plan Rozbudowy Ostrze 2.5D — Stan i Kolejka na Następną Sesję

> **Cel:** Dokończenie wszystkich ulepszeń pozamodelowych (poza 3D Meshy): tereny 2D, dedykowane propy 2.5D dla Aktów III–VI, powiększenie i zagęszczenie map Aktu I–II, ilustracje fabularne & Epilogi, brakujące portrety NPC pobocznych oraz rozbudowa audio.

## Ukończone etapy

- [x] **Etap 1 — 8 nowych bezszwowych tekstur terenu 2D (Akty III–VI):**
  - `teren_szklo_popiol.webp` (`ash_glass`), `teren_krater_metal.webp` (`crater_metal`), `teren_bloto_front.webp` (`war_mud`), `teren_pogorzelisko.webp` (`scorched_earth`), `teren_bruk_stolica.webp` (`capital_cobble`), `teren_kanaly_woda.webp` (`sewer_water`), `teren_piasek_wybrzeze.webp` (`coastal_sand`), `teren_czarne_szklo.webp` (`black_glass`).
  - Pełna integracja w `engine/` (`worldMap.ts`, `terrainBlending.ts`, `proceduralForge.ts`, `isoSceneView.ts`), `painterlyTerrain.ts`, `ostrzeAudio.ts` i mapach Aktów III–VI.
  - Commity: `engine` `8762ed0`, `ostrze` `2826199`.

- [x] **Etap 2A — 5/16 dedykowanych propów 2.5D (Akt III: Gwiazdy):**
  - `obserwatorium_kopula.webp`, `szklana_iglica.webp`, `wrak_kapsuly.webp`, `menhir_runiczny.webp`, `szczatki_kabli.webp` — wypalone i podpięte w `painterlyProps.ts`.
  - Commit: `ostrze` `93422b3`.

- [x] **Etap 2B — Pozostałe 11 propów 2.5D (Akt III + Akt IVa: Front):**
  - Akt III (3): `konsoleta_rdzenia.webp`, `gwiezdne_kowadlo.webp`, `krater_meteorytu.webp`.
  - Akt IVa (8): `namiot_cesarski.webp`, `namiot_jarnowian.webp`, `barykada_palisada.webp`, `woz_amunicyjny.webp`, `szubienica.webp`, `szpital_polowy.webp`, `zatruta_studnia.webp`, `zerwany_most_filar.webp`.
  - Wypalone do WebP i podpięte w `src/game/assets/painterlyProps.ts` pod ID z `chapter3Maps.ts` i `chapter4aMaps.ts`.

- [x] **Etap 4 — Powiększenie i zagęszczenie map Aktu I i II (z zachowaniem hierarchii skali):**
  - Nowy moduł `src/game/maps/classicMapEnricher.ts` zastosowany we wszystkich 17 mapach Aktu I (8) i Aktu II (9):
    - Huby (`Wilczy Bród`, `Osada Głuszec`): `28×28` → **`34×30`** (mniejsze niż Akty III–V: `42×36 – 44×36`).
    - Satelity: `22×22–24×24` → **`28×26 – 30×26`** (mniejsze niż Akty III–V: `34×30 – 38×32`).
  - Otwarcie dawnego obrzeża na grywalny perymetr, przesunięcie spawnu/aktorów/patroli/świateł oraz zagęszczenie biomowymi propami i pochodniami + testy w `tests/classicMapsScaleAndEnrichmentStage4.test.ts`.

- [x] **Etap 7 — Rozbudowa oprawy audio (Akty III–VI):**
  - Rozszerzono `OstrzeMusicTheme` w `src/game/audio/ostrzeAudio.ts` o 5 wielogłosowych motywów regionalnych (`astral`, `war_front`, `capital`, `sea_harbor`, `vortex_finale`) z filtrowaną syntezą Web Audio oraz wzbogacono motyw `combat`.
  - Dodano dedykowane efekty SFX: `playMusketVolleySfx`, `playStarGlassShatterSfx`, `playVortexPulseSfx`, poprawiono mapowania `setAmbience` i podpięto motywy/SFX we wszystkich dyrektorach Aktów III–VI + testy w `tests/audioExpansionStage7.test.ts`.

- [x] **Etap 3A — 10/16 dedykowanych propów 2.5D (komplet Akt IVb–c + początek Akt V):**
  - Akt IVb–c (8/8): `kamienica_ulfgrod.webp`, `brama_palacowa.webp`, `zuraw_portowy.webp`, `krata_wodociagow.webp`, `cela_lochu.webp`, `oltarz_ciszy.webp`, `latarnia_miejska.webp`, `kram_stolica.webp`.
  - Akt V (2/8): `kadlub_stocznia.webp`, `pomost_portowy.webp`.
  - Wypalone do WebP i podpięte w `src/game/assets/painterlyProps.ts` pod ID z `chapter4bcMaps.ts` i `chapter5Maps.ts`.

- [x] **Etap 3B — Pozostałe 6 dedykowanych propów 2.5D (Akt V–VI: Jarnowo & Wir):**
  - `wrak_floty.webp`, `kuznia_ragnara.webp`, `namiot_hetmana.webp`, `monolit_czarnego_szkla.webp`, `kotwica_wrak.webp`, `wir_obelisk.webp`.
  - Wypalone do WebP i podpięte w `src/game/assets/painterlyProps.ts` pod ID z `chapter5Maps.ts` i `chapter6Maps.ts`.

- [x] **Etap 5 — Ilustracje fabularne (`StoryVistaBanner` Akt IV–VI) + ilustrowane Epilogi:**
  - [x] **Etap 5A (kod):** Dodano 5 nowych malarskich motywów `StoryVistaTheme` (`war_front`, `imperial_capital`, `palace_dungeon`, `sea_harbor`, `void_vortex`) w `src/game/ui/storyVistaBanner.ts` oraz auto-loader `src/game/assets/epilogueIllustrations.ts` podpięty w `src/game/ui/views/EpilogueSlidesView.ts` (z fallbackiem na `StoryVistaBanner`).
  - [x] **Etap 5B (grafiki 6/6):** Wygenerowano i wypalono komplet 6 olejnych ilustracji WebP (`512px`, `--no-keyout`) w `src/game/assets/epilogues/`: `epilog_wojna.webp`, `epilog_cesarz.webp`, `epilog_towarzysze.webp`, `epilog_ostrze.webp`, `epilog_swiety_spokoj.webp`, `epilog_cisza_po_wirze.webp`.

---

## Kolejka na następną sesję (po resecie kwoty Nano Banana)

- [ ] **Etap 6 — Uzupełnienie portretów olejnych NPC pobocznych (Akty II–V):**
  - [x] **Etap 6A (audyt + fallbacki):** Audyt wszystkich dialogów Aktów I–VI i dodanie `ARCHETYPE_PORTRAIT_FALLBACKS` w `src/game/assets/painterlyPortraits.ts` (zero fallbacków na 48×48 `.pix` u pobocznych NPC).
  - [x] **Etap 6B (część 1 — 2/8 gotowe):** Wygenerowano, wypalono (`384×384` WebP, `--no-keyout`) i podpięto w `painterlyPortraits.ts`: `portret_tomasz.webp`, `portret_kapitan_bratoslaw.webp`.
  - [ ] **Etap 6B (pozostałe 6/8 po resecie kwoty):** Wygenerować i wypalić `384×384` WebP (`--no-keyout`) dla: `portret_pisarz`, `portret_szyper`, `portret_siostra_ciszy`, `portret_soltys`, `portret_grabarz`, `portret_szuler` (i dodać ich wzorce do `REQUIRED_PAINTERLY_PORTRAITS` w `src/game/assets/painterlyPortraits.ts`).
