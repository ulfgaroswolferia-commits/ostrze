# Kolejka generowania grafik (po resecie limitu)

Silnik, rejestry i automatyczne loadery WebP (`import.meta.glob`) są już **w 100% gotowe i przetestowane** dla Etapów A, B, C i D. Po resecie limitu `generate_image` wystarczy wygenerować poniższe **62 grafiki** ściśle w kolejności `1 → 2 → 3`, wypalić je skryptem `scripts/bake-assets-webp.mjs` i **usunąć ten plik `AGENTS.md`**.

## Zasady jakości i limitu (obowiązkowe!)
- **Zawsze 1:1 (pełne `1024×1024` na każdą pojedynczą grafikę)** — NIE ciąć arkuszy zbiorczych (`2×2` / `2×1`), priorytetem jest maksymalna jakość detalu.
- **Oszczędzać kwotę na powtórkach:** instruować subagenta `image-generator`, aby robił **1 strzał** (ponawiać tylko przy ewidentnym błędzie technicznym/kadru, nie robić zbędnych `v2`/`v3` przy dobrej pierwszej wersji).
- **Etap D (`_back`):** zawsze generować najpierw `<key>_front`, a przy generowaniu `<key>_back` przekazywać gotowy `<key>_front` jako obrazek referencyjny tej samej postaci/bestii (pełna zgodność stroju, barw i proporcji).
- **Kolejność ścisła:** najpierw 2 tereny lochów (Etap B) → potem wszystkie 22 portrety (Etap C) → potem wszystkie 38 sprite'ów aktorów (Etap D).

## 1. Dokończenie Etapu B — 2 brakujące tekstury terenu lochów (512×512 WebP, `--no-keyout`)
Wygenerować 90° top-down bezszwowe tekstury bez winiety i wypalić przez:
`node scripts/bake-assets-webp.mjs --input <src.jpg> --out src/game/assets/terrain/<name>.webp --size 512 --quality 0.88 --no-keyout`
1. `teren_lochy.webp` (`dungeon_stone`) — ciemne wilgotne płyty kamienne krypty/twierdzy z pęknięciami.
2. `teren_marmur.webp` (`sanctum_marble`) — postarzały szaro-alabastrowy marmur świątynny z delikatnymi pęknięciami.
- Podpiąć obie w `src/game/assets/painterlyTerrain.ts` i dopisać asercje w `tests/verticalSliceFalloutDrakensang.test.ts`.

## 2. Etap C — 22 malarskie portrety olejne (384×384 WebP, `--no-keyout`)
- **Kierunek artystyczny:** klasyczne olejne światłocienie jak *Pillars of Eternity / Baldur's Gate EE* — ciepłe światło pochodni/ogniska na twarzach, ciemne nastrojowe tła, wyraźne pociągnięcia pędzla i realizm słowiański.
- **Klasy bohatera (3):** `hero_miecz`, `hero_wlocznia`, `hero_luk` — 3 odrębne, wyraziste archetypy (Młody Szermierz w przeszywanicy, Zacięty Włócznik w kolczudze/skórze, Zwiadowca-Łucznik w kapturze) w spójnych barwach Szkoły Ostrzy (ciemna skóra, stal, akcenty bordo/szarości).
- **Prolog (8):** `portret_skarimir`, `portret_ragnoslawa`, `portret_wojmir`, `portret_gnieworad`, `portret_instruktor`, `portret_kurier`, `portret_kwatermistrz`, `portret_istota` (**kanonicznie: Postać o twarzy z czarnego szkła / obsydianu w diademie z gwiezdnego światła i ciemnoszkarłatnym płaszczu**).
- **Akt I i II (11):** `portret_wszebor`, `portret_wrzosek`, `portret_szkarad`, `portret_ostromir`, `portret_kowal`, `portret_zona_borka`, `portret_corka`, `portret_lesniczy`, `portret_zwiadowcy`, `portret_wedrowiec`, `portret_pielgrzym`.
- Wypalić do `src/game/assets/portraits/<id>.webp` (`--size 384 --quality 0.88 --no-keyout`) — `painterlyPortraits.ts` podłączy je automatycznie!

## 3. Etap D — 4-kierunkowe malarskie sprite'y aktorów (19 archetypów × 2 = 38 grafik, 256×256 WebP, domyślny key-out)
- **Kierunek artystyczny:** 2.5D izometryczny 1:1 jak nasze propy (`skrzynia_zamknieta` / `stol_drewniany`) — realistyczne proporcje, mocny światłocień i wyraźny naturalny kontrast krawędzi (bez grubego kreskówkowego konturu), czyste białe tło `#FFFFFF`, bez cienia, każda postać zwrócona domyślnie w prawo (`defaultFacing: 'right'`), **2 ujęcia na archetyp: `<key>_front.webp` (3/4 przód) + `<key>_back.webp` (3/4 tył)**.
- **Istoty nadnaturalne:** surowy, mroczny, realistyczny folklor słowiański jak *Wiedźmin 3* (zero słodkiej bajkowości) — utopiec oślizgły i bagienny, upiór jako postrzępiona nocna zjawa z bladą poświatą, błędnik jako widmowy płomień z mgły i kości, skrzat jako złośliwy kudłaty biesek.
- Wypalić do `src/game/assets/actors/<key>_(front|back).webp` (`--size 256 --quality 0.88`) — `painterlyActors.ts` podłączy je automatycznie (pokrywa 100% aktorów na wszystkich 21 mapach):
  - **3 klasy bohatera (6 grafik):** `bohater_miecz`, `bohater_wlocznia`, `bohater_luk`
  - **8 bestii i potworów (16 grafik):** `wilk`, `pies`, `dzik`, `zmija`, `blednik`, `skrzat`, `utopiec`, `upior`
  - **8 archetypów NPC (16 grafik):** `istota`, `wojowniczka`, `kobieta_wies`, `mistrz_szkoly`, `straznik`, `bandyta`, `kupiec`, `wiesniak`

**Po wygenerowaniu:** puścić `npx tsc --noEmit` + `npx vitest run`, wypchnąć wszystko przez `node scripts/commit-sync.mjs` (w tym lokalne poprawki w `engine/src/assets/customTerrainRegistry.ts`, `customActorSpriteRegistry.ts`, `isoSceneView.ts`) i usunąć `AGENTS.md`.
