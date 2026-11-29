# Kolejka generowania grafik (po resecie limitu)

Silnik, rejestry i automatyczne loadery WebP (`import.meta.glob`) są w 100% gotowe i przetestowane.
- **Etap A (43 propy):** W 100% GOTOWY.
- **Etap B (6 tekstur terenu):** W 100% GOTOWY (`teren_trawa`, `teren_trakt`, `teren_sciolka`, `teren_bruk`, `teren_lochy`, `teren_marmur`).
- **Etap C (22 portrety olejne):** **12/22 GOTOWE** (`hero_miecz`, `hero_wlocznia`, `hero_luk`, wszystkie 8 Prologu, `portret_szkarad`). Zostało **10 portretów** Aktu I i II.
- **Etap D (38 sprite'ów aktorów):** Zostało **38 grafik** (19 archetypów × przód/tył).

Po resecie limitu `generate_image` wystarczy wygenerować poniższe **48 grafik** ściśle w kolejności `1 → 2`, wypalić je skryptem `scripts/bake-assets-webp.mjs` i **usunąć ten plik `AGENTS.md`**.

## Zasady jakości i limitu (obowiązkowe!)
- **Zawsze 1:1 (pełne `1024×1024` na każdą pojedynczą grafikę)** — NIE ciąć arkuszy zbiorczych (`2×2` / `2×1`), priorytetem jest maksymalna jakość detalu.
- **Oszczędzać kwotę na powtórkach:** instruować subagenta `image-generator`, aby robił **1 strzał** (ponawiać tylko przy ewidentnym błędzie technicznym/kadru, nie robić zbędnych `v2`/`v3` przy dobrej pierwszej wersji).
- **Etap D (`_back`):** zawsze generować najpierw `<key>_front`, a przy generowaniu `<key>_back` przekazywać gotowy `<key>_front` jako obrazek referencyjny tej samej postaci/bestii (pełna zgodność stroju, barw i proporcji).
- **Kolejność ścisła:** najpierw pozostałe 10 portretów (Etap C) → potem wszystkie 38 sprite'ów aktorów (Etap D).

## 1. Dokończenie Etapu C — pozostałe 10 malarskich portretów olejnych (384×384 WebP, `--no-keyout`)
- **Kierunek artystyczny:** klasyczne olejne światłocienie jak *Pillars of Eternity / Baldur's Gate EE* — ciepłe światło pochodni/ogniska na twarzach, ciemne nastrojowe tła, wyraźne pociągnięcia pędzla i realizm słowiański.
- **Pozostałe z Aktu I i II (10):** `portret_wszebor`, `portret_wrzosek`, `portret_ostromir`, `portret_kowal`, `portret_zona_borka`, `portret_corka`, `portret_lesniczy`, `portret_zwiadowcy`, `portret_wedrowiec`, `portret_pielgrzym`.
- Wypalić do `src/game/assets/portraits/<id>.webp` (`--size 384 --quality 0.88 --no-keyout`) — `painterlyPortraits.ts` podłączy je automatycznie!

## 2. Etap D — 4-kierunkowe malarskie sprite'y aktorów (19 archetypów × 2 = 38 grafik, 256×256 WebP, domyślny key-out)
- **Kierunek artystyczny:** 2.5D izometryczny 1:1 jak nasze propy (`skrzynia_zamknieta` / `stol_drewniany`) — realistyczne proporcje, mocny światłocień i wyraźny naturalny kontrast krawędzi (bez grubego kreskówkowego konturu), czyste białe tło `#FFFFFF`, bez cienia, każda postać zwrócona domyślnie w prawo (`defaultFacing: 'right'`), **2 ujęcia na archetyp: `<key>_front.webp` (3/4 przód) + `<key>_back.webp` (3/4 tył)**.
- **Istoty nadnaturalne:** surowy, mroczny, realistyczny folklor słowiański jak *Wiedźmin 3* (zero słodkiej bajkowości) — utopiec oślizgły i bagienny, upiór jako postrzępiona nocna zjawa z bladą poświatą, błędnik jako widmowy płomień z mgły i kości, skrzat jako złośliwy kudłaty biesek.
- Wypalić do `src/game/assets/actors/<key>_(front|back).webp` (`--size 256 --quality 0.88`) — `painterlyActors.ts` podłączy je automatycznie (pokrywa 100% aktorów na wszystkich 21 mapach):
  - **3 klasy bohatera (6 grafik):** `bohater_miecz`, `bohater_wlocznia`, `bohater_luk`
  - **8 bestii i potworów (16 grafik):** `wilk`, `pies`, `dzik`, `zmija`, `blednik`, `skrzat`, `utopiec`, `upior`
  - **8 archetypów NPC (16 grafik):** `istota`, `wojowniczka`, `kobieta_wies`, `mistrz_szkoly`, `straznik`, `bandyta`, `kupiec`, `wiesniak`

**Po wygenerowaniu wszystkich 48:** puścić `npx tsc --noEmit` + `npx vitest run`, usunąć `AGENTS.md` i wypchnąć wszystko przez `node scripts/commit-sync.mjs`.
