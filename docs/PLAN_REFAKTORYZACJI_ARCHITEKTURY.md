# Plan Refaktoryzacji Architektury — Ostrze 2.5D & Silnik `engine/`

> **Status:** Zatwierdzony do realizacji (Etapy 0–5)  
> **Data:** 2026-12-29  
> **Tryb:** Ewolucyjny (Strangler Fig) — zero zmian zachowania dla gracza, 100% kompatybilności istniejących save'ów (`localStorage` / JSON), małe atomowe kroki z zielonym `npm run test:all` + `npm run test:browser` + `npm run build` po każdym etapie.

---

## 1. Cele i zasady architektoniczne

1. **Rozbicie monolitów i czytelność:**
   - Miękki sufit **~600–800 linii** na nowo wydzielony moduł oraz **< 1 000 linii** dla klas-fasad.
   - Obecne monolity (`isoSceneView.ts` 10 527 linii, `gameLoop.ts` 5 254, `OstrzeEngineState.ts` 4 194, `hudOverlay.ts` 3 791, `OstrzeModalUi.ts` 2 338, `main.ts` 1 668, 9× `*Director.ts` ~10 330) przechodzą w cienkie fasady/koordynatory delegujące do wyspecjalizowanych podmodułów bez łamania publicznego API.
2. **Pragmatyczna granica `engine/` ↔ `src/game/`:**
   - `engine/` jest reużywalnym silnikiem izometrycznego CRPG: **zero** ID lokacji, NPC, bossów, selektorów CSS (`.ostrze-*`) ani kredytów/tekstów Ostrza wewnątrz `engine/src/`.
   - Ogólne narzędzia CRPG (renderer, pętla RPG, walka, `polishDeclension.ts` bez zahardkodowanych encji Ostrza) zostają w `engine/`.
   - Dane domenowe Ostrza są wstrzykiwane przez konfigurację, rejestry instancyjne i adaptery.
   - „Ciała obce” w `engine/` (edytor map i słowiańskie demo) zostają wydzielone do `engine/src/editor/` i `engine/src/demo/`, aby zachować działające standalone demo silnika przy jednoczesnym tree-shakingu w buildzie Ostrza.
3. **Testowalność bez DOM/Canvas:**
   - Logika domenowa, kalkulatory, rejestry, routing i AI są wydzielane jako czyste moduły TypeScript z własnymi testami jednostkowymi w `vitest`.
   - Wszystkie 32 suity z `engine/tests/` wchodzą na stałe do `npm run test:all`.
4. **Wydajność runtime oparta na pomiarach:**
   - Najpierw lekka telemetria baseline (czas `renderFrame`, liczba dzieci/draw calls, czas `refreshUi` / `hud.render`, alokacje), potem ukierunkowana optymalizacja potwierdzonych hot-pathów (cache statycznych cieni i sortowania DAG, ograniczenie `removeChildren()`, delegacja zdarzeń w HUD i dirty-flags w `refreshUi`).

---

## 2. Mapa etapów realizacji

### Etap 0 — Siatka bezpieczeństwa, testy `engine/` i baseline wydajności
- **Cel:** Zabezpieczyć każdą kolejną zmianę pełną regresją i pomiarami.
- **Zakres:**
  - Dodanie skryptu `test:engine` i `test:all` w `package.json` (uruchamiającego root `vitest` + `engine/tests`).
  - Dodanie automatycznego testu regresyjnego `tests/enginePurityBoundary.test.ts` sprawdzającego brak wycieków Ostrza w `engine/src/` (początkowo z jawną, kurczącą się listą znanych naruszeń do wyzerowania w Etapie 1).
  - Dodanie lekkiego, opcjonalnego profilera klatki i `refreshUi` (`engine/src/renderer/frameProfiler.ts`) zbierającego metryki baseline (średni/p95 czas `renderFrame`, liczba dzieci `sortedObjectLayer`, wywołania `refreshUi` / `hud.render`) bez wpływu na wydajność gdy nieaktywny.
- **DoD:** `npm run test:all`, `npx tsc --noEmit`, `npm run build` zielone.

### Etap 1 — Czystość granicy `engine/`, rejestry instancyjne, `editor/` i `demo/`
- **Cel:** Wyzerować listę wycieków Ostrza w `engine/src/`, usunąć globalne mutacje i odchudzić core z kodu edytora oraz dema.
- **Zakres:**
  - **Wycieki w `isoSceneView.ts`:** przenieść selektory blokujących modali (`.ostrze-overlay`, `.ostrze-mobile-drawer-backdrop.is-open`), `EXPLICIT_OUTDOOR_MAP_HINTS`, `isFirearmAttacker`, `resolveActorDecalKind` i kruk/biome hints do opcjonalnej konfiguracji `IsoSceneViewDomainHooks` przekazywanej z `src/main.ts`.
  - **Wycieki w `hudOverlay.ts`:** wyprowadzić `renderCreditsModalHtml()` oraz źródło portretów/dialogów do wstrzykiwanych callbacków w `HudOverlayOptions`.
  - **Wycieki w `engine/src/rpg/`:** dodać instancyjny `DialogueRegistry` (zamiast mutacji globalnego `DIALOGUE_TREES` z `OstrzeEngineState.registerDialogues()`), wyprowadzić zahardkodowane encje z `polishDeclension.ts` do rejestru rozszerzalnego.
  - **Wydzielenie „ciał obcych”:**
    - `engine/src/editor/isoMapEditor.ts` (~475 linii z `isoSceneView.ts`).
    - `engine/src/demo/slavicDemoPopulator.ts` (~1 090 linii z `gameLoop.ts`).
- **DoD:** `tests/enginePurityBoundary.test.ts` przechodzi z **0** dozwolonymi wyjątkami; standalone `engine` tests i Ostrze tests zielone.

### Etap 2 — Renderer (`engine/src/renderer/isoSceneView.ts`, 10 527 linii)
- **Etap 2a — Dekompozycja strukturalna (Strangler Fig):**
  - `engine/src/renderer/propSpriteRegistry.ts` — rejestr propów, transformacje, `keyOutWhiteBackgroundRgba`.
  - `engine/src/renderer/isoSceneHelpers.ts` — czyste funkcje pomocnicze (kamera, deadzone, łuki pocisków, occlusion, klasyfikatory).
  - `engine/src/renderer/isoInputController.ts` — obsługa myszy/dotyku/klawiatury, raycast kafelka, edge-panning, kursor.
  - `engine/src/renderer/isoAssetCache.ts` — cache tekstur 2D/3D, LRU 3D sheet budget, preload queue, map eviction.
  - `engine/src/renderer/isoParticlesVfx.ts` — cząsteczki pogodowe/biomowe, fauna/kruki, combat VFX (dodge, dust, parry, shake, zoom-punch).
  - `engine/src/renderer/isoLightingPass.ts` — `buildScreenSpaceLights` i wyliczanie oświetlenia.
  - `engine/src/renderer/isoFrameRenderer.ts` — wyodrębniony i podzielony na czytelne passy (podłoga, cienie, sortowanie DAG, propy, aktorzy, etykiety/UI świata, VFX) pipeline z 3 677-liniowego `renderFrame()`.
- **Etap 2b — Optymalizacja hot-pathów (weryfikowana profilerem z Etapu 0):**
  - Cache statycznych cieni AO/penumbra i statycznej części sortowania DAG (inwalidacja tylko przy zmianie mapy/propów/świateł).
  - Eliminacja per-frame alokacji domknięć (`renderPropNode`, `renderActorNode`) i tablic etykiet w `renderFrame()`.
  - Ograniczenie niepotrzebnego `removeChildren()` dla statycznych warstw.
- **DoD:** `isoSceneView.ts` jako fasada < 1 200 linii (docelowo < 1 000), nowe testy jednostkowe dla czystych modułów renderera, potwierdzona poprawa lub brak regresji w baseline, zielone `test:all` + `test:browser` + `build` + `build:demo`.

### Etap 3 — Rdzeń rozgrywki i mostek (`gameLoop.ts` + `OstrzeEngineState.ts`)
- **`engine/src/rpg/gameLoop.ts` (5 254 linii → fasada + podmoduły):**
  - `engine/src/rpg/explorationController.ts` — ruch, A*, patrole NPC, skradanie, stożki widzenia, kolejki pending actions.
  - `engine/src/rpg/turnCombatController.ts` — pętla walki turowej, sekwencyjne tury wrogów, kolejka timed impacts, ataki okazyjne, ucieczka.
  - `engine/src/rpg/economyInteractionController.ts` — ekwipunek/handel/interakcje z propami i kronika.
- **`src/engine-bridge/OstrzeEngineState.ts` (4 194 linii → cienka fasada dziedzicząca + serwisy kompozycyjne):**
  - `src/engine-bridge/OstrzeTacticalAiService.ts` — AI wrogów, morale, flankowanie, unikanie beczek, osłony.
  - `src/engine-bridge/OstrzeBossController.ts` — telegrafy, Faza 2, blinki, posiłki, projekcja HUD bossa.
  - `src/engine-bridge/OstrzeCombatMechanicsService.ts` — momentum, riposty, manewry broni, artefakty, detonacja beczek, broń palna, statusy.
  - `src/engine-bridge/OstrzeTacticalPreviewService.ts` — podglądy osłon, ruchu i ataku w HUD.
  - `src/engine-bridge/OstrzeAudioVfxBridge.ts` — subskrypcja zdarzeń walki i emisja audio/VFX.
- **DoD:** Każda z obu fasad < 1 000 linii, pełne testy jednostkowe dla nowych serwisów, zielone `test:all` + `test:browser`.

### Etap 4 — Warstwa UI i bootstrap (`hudOverlay.ts`, `OstrzeModalUi.ts`, `main.ts`)
- **`src/game/ui/OstrzeModalUi.ts` (2 338 linii):**
  - Przeniesienie pozostałych inline rendererów (`ShopView`, `HubPanelView`, `ShrineView`, `WelcomeView`, `SaveKeyView`, `TravelView`, `NoticeBoardView`) do `src/game/ui/views/`.
  - `OstrzeModalUi.ts` zostaje czystym routerem modali i warstwą cyklu życia (< 700 linii).
- **`engine/src/ui/hudOverlay.ts` (3 791 linii):**
  - Podział szablonów HTML na dedykowane renderery sekcji (`hudTopBar.ts`, `hudCombatOverlay.ts`, `hudInventorySheet.ts`, `hudItemDetailsModal.ts`).
  - Zastąpienie 750-liniowego `bindEvents()` (odpalanego przy każdym `innerHTML`) przez **delegację zdarzeń na kontenerze root** (jednorazowe podpięcie w konstruktorze).
  - Dodanie sygnatur/dirty-flags w `refreshUi()`, aby nie przebudowywać całego HUD przy każdym ticku bez zmiany stanu UI.
- **`src/main.ts` (1 668 linii):**
  - Rozbicie `bootstrapOstrze()` na kontrolery w `src/game/app/`: `ChapterRegistry.ts` (ujednolicone lazy-loading aktów 1–6), `SceneBridgeWiring.ts`, `CampfireShrineFlow.ts`, `UiRefreshCoordinator.ts`.
  - `src/main.ts` zostaje zwięzłym punktem wejścia (< 400 linii).
- **DoD:** Zielone `test:all` + `test:browser` + wyraźny spadek liczby przebudów HUD w baseline.

### Etap 5 — Reżyserzy kampanii (`src/game/scenes/*Director.ts`, ~10 330 linii)
- **Cel:** Usunięcie powielonego boilerplate'u z 9 plików reżyserów przy zachowaniu ich unikalnej logiki fabularnej.
- **Zakres:**
  - `src/game/scenes/ChapterRuntime.ts` — kompozycyjny runtime obsługujący deklaratywną mapę lokacji (rejestracja + `enterLocation` + czas podróży + audio), wspólny lifecycle (`attachUi`, `bindHooks`, `syncHeroTo25D`, `restoreFromSave`), wspólny flow wejścia do huba (intro / `tryTriggerHubVisitor`), wspólne `startTravelCombatEncounter` i bazowy szkielet `handleCombatEnded` z hookami dla specyficznych nagród/flag danego rozdziału.
  - Stopniowa migracja reżyserów (`Chapter4c` / `Chapter6` jako pilotaż → pozostałe akty i Prolog).
- **DoD:** Wszystkie 13 testów scen + pełne `test:all` + `test:browser` zielone.

---

## 3. Globalne kryteria domknięcia (Definition of Done)
Przed każdym `node scripts/commit-sync.mjs "<komunikat>"`:
1. `npx tsc --noEmit` — 0 błędów.
2. `npm run test:all` (root Vitest + `engine/tests`) — 100% zielone.
3. `npm run test:browser` (Playwright E2E) — 100% zielone przy zmianach UI/renderera/scen.
4. `npm run build` (oraz `npm run build:demo` przy zmianach renderera/3D) — aktualna paczka `/dist/`.
