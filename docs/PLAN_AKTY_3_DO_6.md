# Plan Produkcji Kampanii: Akty III–VI i Epilogi (`Ostrze 2.5D`)

> **Status:** Uzgodniony w sesji projektowej (grilling) i gotowy do realizacji iteracyjnej.  
> **Źródło kanoniczne fabuły:** `origin/data/story.json`, `origin/data/travel.json`, `origin/data/quests.json`, `origin/data/enemies.json`, `origin/data/dialogues/*.json`.

---

## 1. Uzgodnione filary projektowe

1. **Pełna wierność 1:1 region po regionie:** Wszystkie 6 pozostałych regionów (38 lokacji, ~120 niepodpiętych dialogów i pełne epilogi z `origin/`) przenosimy w kanonicznej kolejności jako osobne, grywalne milestone'y:
   `Pogórze (Prolog + Akt I)` → `Głusz (Akt II)` → **`Gwiazdy (Akt III)`** → **`Front (Akt IVa)`** → **`Stolica + Loch (Akt IVb+c)`** → **`Jarnowo (Akt V)`** → **`Wir + Epilogi (Akt VI)`**.
2. **Hybrydowa produkcja assetów (zero blokady na limit `16 kr.` Meshy):**
   - Nowe bezszwowe tereny, propy 2.5D pod nowe biomy i brakujące portrety olejne tworzymy na bieżąco w pipeline 2D (Nano Banana + WebP, zgodnie ze skillem `ostrze-asset-pipeline`).
   - Nowych wrogów, frakcje i bossów realizujemy od razu jako 8-kierunkowe modele 3D AA z recoloru/kitbashu w Blenderze (wzorem Partii 6A), dopisując je do listy podmiany na dedykowane meshe po resecie kredytów Meshy (`8 stycznia 2027`).
3. **Architektura Chapter Registry + Lazy-Loading per Akt:**
   - Każdy akt ma wpis w `CHAPTER_MANIFEST` (`src/game/scenes/chapterRegistry.ts`) z flagą `implemented`, rejestracją dynamicznego loadera (`ChapterDirector` + dane dialogowe/mapy) oraz opisem punktu bez powrotu.
   - Nowe akty są ładowane wyłącznie dynamicznym `import()` na wejściu do aktu lub w tle przez `ChapterPreloader`, aby nie zwiększać głównego bundle'a.
4. **Po 1 lekkiej mechanice sygnaturowej na akt:** Każdy nowy akt wnosi jeden wyczuwalny twist mechaniczny pasujący do tonu rozdziału (szczegóły w tabeli poniżej) oraz nowych 2-fazowych bossów w `src/game/rules/bossEncounters.ts`.
5. **Jednokierunkowe przejścia („Punkt bez powrotu”) i kronika na mapie świata:**
   - Przejście do kolejnego aktu wymaga potwierdzenia w dedykowanym oknie ostrzegawczym **„Punkt bez powrotu”** (z automatycznym zapisem przed przejściem).
   - Mapa świata zachowuje zakładki odwiedzonych regionów jako **Kronikę** (podgląd ukończonych lokacji bez powrotu fabularnego).
   - Pełna kompatybilność wsteczna zapisów `v1` (`saveManager.ts`).
6. **Finał i Ekran Epilogów (Akt VI):**
   - Autozapis „Przed Wirem”, wielowarstwowa sekwencja **Slajdów Epilogów** (styl Fallout / Pillars of Eternity): wynik wojny, los cesarza, listy od towarzyszy (Tomasz, Głuszec, Ostatnia Strażnica, Hieronim & Brygida, Smyk), los broni z gwiezdnego metalu oraz jedno z dwóch głównych zakończeń (*Święty spokój* / *Cisza po wirze*) + podsumowanie statystyk przejścia.
7. **Większa skala map i bogatsza eksploracja (standard od Aktu III+ oraz przyszły pass dla Aktu I–II):**
   - Nowy standard wymiarów map: **Huby `40×34 – 44×38`**, **lokacje satelitarne `34×30 – 38×32`**, **poboczne mini-lokacje / areny losowe `28×24 – 32×26`** — ok. 2× więcej przestrzeni niż w Akcie II (`24×24`), aby 8-kierunkowe modele 3D AA mogły swobodnie manewrować, flankować i błyszczeć w otoczeniu.
   - Mapy wzbogacane o zawartość pozafabularną: ukryte skrytki, opcjonalne potyczki, kapliczki, obozowiska i środowiskowe detale.
   - Po domknięciu nowych aktów (lub równolegle) planowany jest dedykowany pass powiększenia i rozbudowy map Pogórza i Głuszu.
8. **Animowana podróż po mapie świata + rozwinięte 2.5D Random Encounters:**
   - Każda podróż między lokacjami odtwarza krótką animację marszu pionka po pergaminowej mapie SVG (`WorldMapView`) z rysującym się śladem i postępem czasu.
   - W trakcie podróży mogą przerwać ją losowe spotkania (rozwijające bazę 101 zdarzeń z `origin/data/travel.json`):
     - **Potyczki 2.5D na losowej arenie:** wataha wilków, gniazdo żmij, napad bandytów na karawanę kupca (ocalony kupiec wynagradza bohatera groszami, XP i otwiera kram) oraz warianty biomowe w późniejszych aktach.
     - **Spotkania pokojowe i handlowe:** wędrowni kupcy, pielgrzymi, dezerterzy i kapliczki przydrożne.
9. **Poboczne questy łupieżcze i sety ekwipunku w każdym akcie:**
   - W każdym akcie (począwszy od Aktu III `gwiazdy`, a docelowo także jako rozszerzenie Aktu I–II) dodajemy 1–2 opcjonalne zlecenia poboczne prowadzące do dedykowanych mini-lokacji bojowych z dodatkowym XP, cennymi trofeami na sprzedaż oraz nowymi **setami ekwipunku z bonusami** w `src/game/rules/equipmentSets.ts`.

---

## 2. Mapa drogowa (Milestone 0 – Milestone 5)

| Milestone | Akt / Region (`origin`) | Lokacje (szt.) | Hub / Start | Sygnaturowa mechanika | Główni nowi przeciwnicy / Bossowie |
| --- | --- | --- | --- | --- | --- |
| **M0** | **Fundament** | — | — | Chapter Registry, Lazy-Loading per Akt, dialog „Punkt bez powrotu”, kronika regionów na mapie świata, dev-presety | — |
| **M1** | **Akt III — Gwiazdy** (`gwiazdy`) | 9 | `obserwatorium` | Strefy anomalii szklanych/rezonansu w walce + rytuał kucia Ostrza/Pary Gwiazd | `straznik_progu`, `szeptacz`, `kustosz_kabli`, `straz_szklanna`, **Boss: Pełnomocnik Rdzenia** |
| **M2** | **Akt IVa — Front** (`front`) | 9 | `oboz_wronia` | Salwy rusznic, dym prochowy (zasłona celności) i barykady polowe | `jarnowski_strzelec`, `jarnowski_kowal`, `jarnowski_zwiadowca`, `cesarski_pikinier`, `cesarski_kusznik`, `szabrownik`, **Boss: Dowódca Przeprawy / Weteran Frontu** |
| **M3** | **Akt IVb+c — Stolica & Loch** (`stolica`, `loch`) | 10 + 1 | `ulfgrod` → `loch_pod_palacem` | Strefy alarmu patroli miejskich w Ulfgrodzie + rozstrzygnięcie losu cesarza w Lochu (bunt / zamach / pęknięcie) | `patrol_miejski`, `cesarski_weszyciel`, `kieszonkowiec`, `rzezimieszek_z_portu`, `niespiacy`, `upior_schodow`, **Boss: Strażnik Pałacowy / Nieśpiący** |
| **M4** | **Akt V — Jarnowo** (`jarnowo`) | 8 | `przystan_jarnowo` | Decyzje logistyczne przed finałem wojny (arsenał prochu, kuźnie Ragnara, hetman Skjeldomir) | Weterani Jarnowian, `szabrownik_wrakow`, `sluga_wiru`, **Boss: Strażnik Czarnego Szkła** |
| **M5** | **Akt VI — Wir & Epilogi** (`wir`) | 1 + Epilogi | `wir_lysa_skala` | Finałowa konfrontacja z Istotą (dług vs wola) + ilustrowane **Slajdy Epilogów** i statystyki kampanii | `straznik_wiru`, **Boss Finałowy: Istota (`istota_szklanna`)** |

---

## 3. Szczegółowa specyfikacja regionów i assetów

### Milestone 0 — Fundament (bieżący etap)
- Rozszerzenie `VALID_CHAPTER_IDS` i `CHAPTER_MANIFEST` o pełną kampanię (`prologue`, `chapter1`, `chapter2`, `chapter3`, `chapter4a`, `chapter4b`, `chapter4c`, `chapter5`, `chapter6`) z flagą `implemented: boolean`, metadanymi `regionId`, `pointOfNoReturn` i lazy loaderem.
- `ChapterPreloader` i `DevShowcaseController` korzystają z `getImplementedChapters()` — nie ładują ani nie oferują jeszcze niezaimplementowanych chunków, a dodanie Aktu III w M1 wymaga tylko podpięcia jego modułu i przestawienia `implemented: true`.
- Nowy modal ostrzegawczy `showPointOfNoReturnModal(...)` w `OstrzeModalUi.ts`, spięty z przejściami międzyaktowymi (m.in. koniec Aktu I → Akt II i kolejne akty).
- Tryb **Kroniki** na `WorldMapView.ts`: zakładki poprzednich regionów (z ukończonych aktów) oznaczane jako `📜 Kronika` z czytelnym komunikatem o jednokierunkowym przejściu.
- Testy jednostkowe pokrywające manifest, lazy-loading, kompatybilność zapisów `v1` i modal „Punkt bez powrotu”.

### Milestone 1 — Akt III: Gwiazdy (`chapter3`, region `gwiazdy`, 9 lokacji + 2 mini-lokacje poboczne)
- **Lokacje (`origin/data/travel.json`):** `obserwatorium` (hub `42×36`), `pole_szkla`, `krater_gwiazdy`, `menhiry`, `wrak_maszyny`, `zapadlisko_ciszy`, `ostatnia_strazica`, `rozbita_lodz`, `ruiny_stacji` (satelity `34×30 – 38×32`).
- **Poboczne mini-lokacje bojowo-łupieżcze (zestaw setowy „Rynsztunek Gwiezdnego Obserwatora”):**
  - `szczelina_odlamkow` (`30×26`) — opcjonalne zlecenie oczyszczenia gniazda szklanych strażników z bogatym łupem i elementami setu.
  - `krypta_astrolabium` (`30×26`) — zapomniana komora pod wzgórzem z zagadką runiczną, walką i wartościowymi artefaktami na sprzedaż / do setu.
- **Nowe assety 2D (Nano Banana → WebP):**
  - Tereny bezszwowe (2): `teren_szklo_popiol`, `teren_krater_metal`.
  - Propy 2.5D (~10): teleskop/kopuła obserwatorium, szklane iglice, wrak kapsuły z nieba, krąg menhirów z runami, konsoleta/rdzeń stacji, gwiezdne kowadło, szczątki kabli, krater meteorytu.
  - Portrety olejne: Hieronim, Brygida, Stary Żołnierz z Ostatniej Strażnicy.
- **Tymczasowe warianty 3D AA (Blender recolor/kitbash → do podmiany w Meshy):** `straznik_progu`, `szeptacz`, `kustosz_kabli`, `straz_szklanna`, `pelnomocnik` (Tier S boss).
- **Mechanika:** Pola rezonansu szklanego na arenie (modyfikator obrażeń/AP i wizualny blask) + fabularne wykucie `ostrze_gwiazd_bogdana` / `ostrze_gwiazd_surowe` / `para_gwiazd_*`.

### Milestone 2 — Akt IVa: Front (`chapter4a`, region `front`, 9 lokacji)
- **Lokacje:** `oboz_wronia` (hub), `przeprawa_szarej`, `pole_bitwy`, `spalona_wies` (Skjeldowo), `ruiny_fortu`, `oboz_cesarski_przedni`, `oboz_jarnowian_przedni`, `wzgorze_wisielcow`, `jar_dezerterow`.
- **Nowe assety 2D:**
  - Tereny bezszwowe (2): `teren_bloto_front`, `teren_pogorzelisko`.
  - Propy 2.5D (~10): namioty wojenne obu stron, zasieki/barykady z pali, zerwany most na Szarej, zatruta studnia w Skjeldowie, wóz amunicyjny z beczkami prochu, szubienica na Wzgórzu Wisielców, szpital polowy Dobromiły.
  - Portrety olejne: Dobromiła, Tomasz (dezerter), oficerowie obu stron.
- **Tymczasowe warianty 3D AA:** `jarnowski_strzelec` (z rusznicą), `jarnowski_kowal`, `jarnowski_zwiadowca`, `cesarski_pikinier`, `cesarski_kusznik`, `szabrownik`.
- **Mechanika:** Dym prochowy po wystrzałach rusznic (obniża celność dystansową na 2 tury) + kierunkowe barykady polowe.

### Milestone 3 — Akt IVb+c: Stolica & Loch (`chapter4b` + `chapter4c`, 10 + 1 lokacji)
- **Lokacje (`stolica`):** `ulfgrod` (hub), `targ_pod_murem`, `zaulek_szklarzy`, `dom_ciszy`, `port_rzeczny`, `koszary`, `cmentarz_zbiorowy`, `palac`, `stare_wodociagi`, `opuszczony_klasztor`.
- **Lokacje (`loch`):** `loch_pod_palacem` (wielosekcyjna mapa ucieczki/konfrontacji z rozstrzygnięciem losu cesarza: `akt4c_cisza_bunt` / `zamach` / `pekniecie`).
- **Nowe assety 2D:**
  - Tereny bezszwowe (2): `teren_bruk_stolica`, `teren_kanaly_woda`.
  - Propy 2.5D (~12): fasady kamienic Ulfgrodu, brama pałacowa, kramy Targu Pod Murem, żuraw portu rzecznego, kraty wodociągów, cele i pochodnie Lochu, ołtarz Domu Ciszy.
  - Portrety olejne: Smyk, kluczowi NPC Ulfgrodu i Pałacu.
- **Tymczasowe warianty 3D AA:** `patrol_miejski`, `cesarski_weszyciel`, `kieszonkowiec`, `rzezimieszek_z_portu`, `niespiacy`, `upior_schodow`.
- **Mechanika:** Strefy alarmu patroli w Ulfgrodzie (korzystające z istniejącego systemu skradania `[C]` i ukrytych insygniów).

### Milestone 4 — Akt V: Jarnowo (`chapter5`, region `jarnowo`, 8 lokacji)
- **Lokacje:** `przystan_jarnowo` (hub), `stocznia`, `kuznie`, `cmentarz_lodzi`, `oboz_hetmana`, `dom_czarnego_szkla`, `wraki_floty`, `lysa_skala`.
- **Nowe assety 2D:**
  - Tereny bezszwowe (2): `teren_piasek_wybrzeze`, `teren_czarne_szklo`.
  - Propy 2.5D (~10): kadłuby statków w stoczni, pomost portowy, wraki floty na mieliźnie, kuźnia Ragnara, namiot hetmana Skjeldomira, monolity Domu z Czarnego Szkła.
  - Portrety olejne: Hetman Skjeldomir, Kowal Ragnar, Szyper.
- **Tymczasowe warianty 3D AA:** weterani Jarnowian, `szabrownik_wrakow`, `sluga_wiru`.
- **Mechanika:** Wybory przedfinałowe (proch, kuźnie, list z lądu) zapisujące flagi bezpośrednio karmiące slajdy Epilogów w Akcie VI.

### Milestone 5 — Akt VI: Wir na Łysej Skale & Epilogi (`chapter6`, region `wir`, 1 lokacja + UI Epilogów)
- **Lokacja:** `wir_lysa_skala` — monumentalna arena finałowa z anomaliami Wiru.
- **Boss Finałowy:** `istota_szklanna` (2-fazowe starcie w `bossEncounters.ts` + ścieżki dialogowe *dług* vs *wola* zgodne z `origin/data/story.json`).
- **Ekran Epilogów (`EpilogueSlidesView.ts`):**
  - Automatyczny zapis „Przed Wirem” przed wejściem w finał.
  - Sekwencja ilustrowanych slajdów budowana dynamicznie z flag kampanii (`akt6_wojna_*`, `akt6_epilog_cesarz_*`, `akt6_epilog_list_*`, `akt6_epilog_ostrze_*`, `akt6_epilog_ranni/studnia/most/prawda/dlug/szklo`, `akt6_koniec_swiety_spokoj` vs `akt6_koniec_cisza_po_wirze`).
  - Ekran końcowy ze statystykami przejścia (czas gry, poziom, pokonani bossowie, odblokowane osiągnięcia, eksport klucza bohatera).

---

## 4. Bramka jakości dla każdego Milestone'u

Zgodnie z `.agents/rules/ostrze-workflow.md` każdy milestone kończy się:
1. Testami jednostkowymi nowych danych/flag/mechanik (`npx vitest run`).
2. Testem dymnym w przeglądarce (`npm run test:browser` z `/?devTeleport=1`).
3. Pełną walidacją typów i buildem paczki serwerowej (`npx tsc --noEmit`, `npm run build`).
4. Synchronizacją obu repozytoriów: `node scripts/commit-sync.mjs "<komunikat>"`.
