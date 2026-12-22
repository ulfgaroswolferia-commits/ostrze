# Audyt Pass 10 — kolejka poprawek (wstrzymane: limit subagentów)

Stan: Pass 9 zamknięty i wypchnięty (`engine/` `5be80ee`, `ostrze` `59aa9e5`).
Pass 10: audyty audio/PWA/zapisu oraz mobile/UI zakończone, **żadna poprawka nie jest jeszcze wdrożona**.
Audyt Prologu, Aktów I–II i modułów reguł **przerwany przez limit (429)**. Trzeba go uruchomić ponownie.

Po wznowieniu: wdrożyć poprawki z listy → dodać `tests/deepAuditPass10Fixes.test.ts` →
`npx tsc --noEmit`, `npx vitest run`, `npm run test:browser`, `npm run build` →
`node scripts/commit-sync.mjs "..."` (poza sandboxem) → usunąć ten plik.

---

## A. Audio (`src/game/audio/ostrzeAudio.ts`, `engine/src/audio/combatAudio.ts`)

1. **Stary ambience/fenomen gra po powrocie na kartę.** `setAmbience` (~l.1029–1041) i `setPhenomenonAudio` (~l.1217–1224) nadpisują `currentMood`/`currentPhenomenonId`. Gdy karta jest ukryta, `ensureContext()` zwraca `null` i metody kończą się przed `clearAmbienceNodes()`/`clearPhenomenonNodes()`. `resumeFromBackground()` (l.263–276) widzi wtedy niepusty `ambienceSource` i wznawia stary loop.
   - Poprawka: przed `ensureContext()` wywołać `clearAmbienceNodes(0)` / `clearPhenomenonNodes(0)`, gdy `!ctx`, albo zawsze czyścić węzły przy zmianie nastroju.
2. **`resumeFromBackground()` nadpisuje motyw muzyczny.** Wywołuje `setAmbience(this.currentMood)` bez `{ preserveMusicTheme: true }` (dotyczy m.in. motywów astral/capital w Aktach III i IVb).
   - Poprawka: dodać `{ preserveMusicTheme: true }`.
3. **`setMuted(true)` nie ucisza już zaplanowanych nut, stingerów i grzmotów.** Czyści tylko ambience, fenomen i timer muzyki.
   - Poprawka: wyzerować gainy busów (`musicBus`/`ambientBus`/`sfxBus`/`reverbWet`) albo wywołać `ctx.suspend()`. Synchronizować też `CombatAudioEngine.getInstance().setMuted(muted)` wewnątrz `ostrzeAudio.setMuted`.
4. **Listenery w `CombatAudioEngine` (l.94–102) nigdy nie są zdejmowane.** `pointerdown`/`touchstart`/`keydown` na `window` budzą kontekst nawet przy mute.
   - Poprawka: użyć AbortController, zdejmować w `dispose()` i nie wznawiać kontekstu, gdy `isMuted`.

## B. Zapis i autoryzacja

5. **`artifactCharges` bez walidacji i z wyciekiem między sesjami.**
   - `normalizeSavePayload` (`src/game/state/saveManager.ts`, ~l.290–310) nie waliduje `st.artifactCharges`. Wartość niebędąca obiektem powoduje `TypeError` w `worldCycle.ts` (~l.219).
     - Poprawka: `if (!isRecord(st.artifactCharges)) delete st.artifactCharges; else` przefiltrować skończone liczby.
   - `SaveLoadController.applyLoadedPayload` robi `Object.assign(prologue.state, clonedState)`, więc opcjonalne pola z bieżącej sesji przeciekają do wczytanego zapisu.
     - Poprawka: przed `Object.assign` usunąć z `prologue.state` klucze nieobecne w `clonedState` (np. `artifactCharges`).
6. **`QuotaExceededError` przez rolling backup.** W `saveOstrzeGame` (l.105–121) zapis `backupKey` może zużyć resztę miejsca, przez co główny zapis się nie powiedzie.
   - Poprawka: w `catch` głównego `setItem` usunąć `backupKey` i ponowić zapis główny.
7. **Bramka hasła na produkcji.** Stan: tylko zweryfikowane, decyzja należy do użytkownika.
   - `src/game/auth/authService.ts:64`: `?dev=1` omija bramkę także przy `isProd`.
     - Poprawka: `if (params.get('dev') === '1' && !isProd) return false;`. Sprawdzić też `src/main.ts:106-108` (tryb dev na produkcji).
   - l.30: `computeFallbackHash('ostrze')` wkleja hasło jawnym tekstem do bundla.
     - Poprawka: zastąpić prekomputowaną stałą FNV-1a.

## C. Mobile / dotyk / UI

8. **Potwierdzenie podglądu ataku dotykowego używa zamrożonych współrzędnych ekranu.** Dotyczy `confirmPendingTouchCombatPreview` (`engine/src/renderer/isoSceneView.ts`, ~l.1368). Pinch, obrót i centrowanie kamery nie czyszczą `pendingTouchCombatPreview`. Brak też sprawdzenia, czy cel żyje i czy trwa tura gracza.
   - Poprawka: wykonywać akcję po `enemyId`/kaflu (nie po `clientX/Y`) i walidować `isAlive` oraz turę. Czyścić podgląd w pinch (`activeTouchPointers.size === 2`), `rotateCamera()` i `centerCameraOnPlayer()`.
9. **Rozbieżność celu: podgląd vs wykonanie.** Podgląd bierze `hostileNpcId`, a wykonanie (~l.4189) bierze `npcId`. Gdy sojusznik stoi bliżej, zamiast ataku wywoływany jest dialog.
   - Poprawka: w walce preferować `hostileNpcId`.
10. **Otwarty drawer `☰` nie blokuje skrótów.** `KeyboardShortcutsController` (l.270+) sprawdza tylko `modalUi.hasOpenModal()`, a `BLOCKING_MODAL_SELECTOR` (`isoSceneView.ts:219`) nie zawiera `.ostrze-mobile-drawer-backdrop`.
    - Poprawka: przekazać `isDrawerOpen()` do kontrolera skrótów i dopisać klasę otwartego drawera do selektora.
11. **Martwy przycisk `⛶ Pełny ekran` w drawerze na iOS.** Dotyczy `FloatingControlsController.ts`, ~l.349.
    - Poprawka: ukrywać przycisk, gdy `!document.documentElement.requestFullscreen`.
12. **`recenterFab` widoczny w walce pod kartą celu.**
    - Poprawka: użyć warunku `hideFab` (uwzględnia `combatState.active`).
13. **Niepełny teardown.**
    - HMR `dispose` w `src/main.ts` (~l.1584): dodać `combatTargetOverlay.destroy()`, `loadingCurtain.destroy()`, `sceneView.destroy()` i usunięcie `hoverActionPill`.
    - `FloatingControlsController.dispose()`: zdejmować klasę `ostrze-attack-cursor` z `body`.
    - `KeyboardShortcutsController.dispose()`: ustawiać `engine.isEnemyTurnFastForwardHeld = false`.
14. **Stacking context `#hud-root { z-index: 10 }`.** Dotyczy `engine/src/styles/main.css:64-68`. Rozwinięta Kronika oraz modale silnika (raport z walki, potwierdzenie walki) chowają się pod overlayami Ostrza z `body` (hub-bar 900, FAB-y 920, mobile shell 930, karta celu 965).
    - Poprawka (do wyboru):
      - podnieść `#hud-root` wtedy, gdy otwarta jest Kronika lub modal silnika (klasa na `body`);
      - albo ukrywać overlaye Ostrza, gdy obecny jest `.combat-report-modal-backdrop` / `.combat-confirm-backdrop` / `.chronicle-log.expanded`.
15. **`.ostrze-combat-target-card` bez reguł mobilnych.** Dotyczy `src/game/styles/ostrze.css:1532`.
    - Poprawka: dodać `@media (max-width: 720px), (max-height: 500px)` (węższa/zwijana karta, `top` poniżej banera tury).

## D. Do ponownego audytu (przerwany przez 429)

- Kluczowe: interakcja nowego `onAutoAggroCombatStart` → `onNpcInteract` we **wszystkich** aktach (Prolog…Akt VI). Sprawdzić, czy jakiś wróg z auto-aggro nie powoduje sytuacji, w której `handleNpcInteract` zwraca `false` albo co klatkę otwiera dialog zamiast walki (pętla). Fallback na `startCombatWithEnemy` istnieje, ale trzeba potwierdzić, że żaden dyrektor nie zwraca `true` bez startu walki.
- `PrologueDirector`, `Chapter1Director`, `Chapter2Director`: powtarzalne nagrody, niespójne flagi, `restoreFromSave`.
- `slavicShrines.ts`, `achievements.ts`, `bestiary.ts`, `equipmentSets.ts`, `travel.ts`: przypadki brzegowe.

## Zweryfikowane jako czyste w Pass 10

- `exportSaveKey`/`importSaveKey`: UTF-8 obsłużone przez `TextEncoder`/`TextDecoder`.
- `normalizeSavePayload`: podstawowy schemat (`flags`, `vars`, `quests`, `inventory`, `world`, `character.effects`).
- `public/sw.js`:
  - HTML pobierany strategią network-first;
  - cache tylko dla odpowiedzi `200` typu `basic`;
  - `CACHE_NAME` per build, czyszczenie starych cache;
  - ikony z manifestu istnieją.
