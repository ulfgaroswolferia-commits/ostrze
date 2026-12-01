# Kolejka generowania grafik (po resecie limitu)

Silnik, rejestry i automatyczne loadery WebP (`import.meta.glob`) są w 100% gotowe i przetestowane.
- **Etap A (43 propy):** W 100% GOTOWY.
- **Etap B (6 tekstur terenu):** W 100% GOTOWY (`teren_trawa`, `teren_trakt`, `teren_sciolka`, `teren_bruk`, `teren_lochy`, `teren_marmur`).
- **Etap C (22 portrety olejne):** W 100% GOTOWY (wszystkie 22 portrety: 3 klasy bohatera, 8 Prologu, 11 Aktu I i II).
- **Etap D (38 sprite'ów aktorów):** **9/38 GOTOWE** (`bohater_miecz` przód+tył, `bohater_wlocznia` przód+tył, `bohater_luk` przód+tył, `wilk_front`, `pies_front`, `dzik_front`). Zostało **29 grafik**.

Po resecie limitu `generate_image` wystarczy wygenerować poniższe **29 grafik** Etapu D, wypalić je skryptem `scripts/bake-assets-webp.mjs` i **usunąć ten plik `AGENTS.md`**.

## Zasady jakości i limitu (obowiązkowe!)
- **Zawsze 1:1 (pełne `1024×1024` na każdą pojedynczą grafikę)** — NIE ciąć arkuszy zbiorczych (`2×2` / `2×1`), priorytetem jest maksymalna jakość detalu.
- **Rygorystyczna kontrola wizualna (decyzja z `/grill-me`):** generować w 1 strzale, ale **każdy wypalony `_front.webp` i `_back.webp` obowiązkowo obejrzeć** (`read_file`) i ponawiać nawet przy drobnych rozbieżnościach stroju/broni/kolorystyki między `_front` i `_back` lub odchyleniu kąta izometrii.
- **Etap D (`_back`):** zawsze generować najpierw `<key>_front`, a przy generowaniu `<key>_back` przekazywać gotowy `<key>_front` jako obrazek referencyjny tej samej postaci/bestii (pełna zgodność stroju, barw i proporcji).
- **Istoty eteryczne (`upior`, `blednik`, `istota`):** ciemne, wyraźne sylwetki (zbutwiałe szaty/kości/ciemna mgła) z nasyconą barwą poświaty (zimny cyjan/szmaragd/bursztyn), BEZ białych mgiełek na krawędziach — czysty key-out na `#FFFFFF`.
- **Pozy NPC:** zbrojni (`wojowniczka`, `straznik`, `bandyta`, `mistrz_szkoly`) z bronią w gotowości; cywile (`kobieta_wies`, `kupiec`, `wiesniak`) w naturalnej pozie z drobnym atrybutem (kosz/sakwa/laska); `istota` w nieludzkiej, posągowej pozie.
- **Kolejność ścisła (Etap D):** najpierw 3 tyły bohaterów (`bohater_*_back`, z gotowymi frontami jako referencją) → potem 8 bestii (`_front` → `_back`) → na koniec 8 archetypów NPC (`_front` → `_back`). Unikalne warianty NPC dopiero w ewentualnym Etapie E.
- **Commity i testy:** commitować i wypychać po każdej ukończonej partii / przy każdym `HTTP 429` (`tsc --noEmit`, `vitest run`, `npm run build`, `commit-sync.mjs`), a pełny `npm run test:browser` odpalić raz na samym końcu po domknięciu wszystkich 35 grafik.
- **Przed rozpoczęciem sesji:** zawsze sprawdzić `git pull --rebase origin main`, żeby nie powielać grafik wypchniętych z innej sesji.

## 1. Etap D — pozostałe 29 malarskich sprite'ów aktorów (256×256 WebP, domyślny key-out)
- **Kierunek artystyczny:** 2.5D izometryczny 1:1 jak nasze propy (`skrzynia_zamknieta` / `stol_drewniany`) — realistyczne proporcje, mocny światłocień i wyraźny naturalny kontrast krawędzi (bez grubego kreskówkowego konturu), czyste białe tło `#FFFFFF`, bez cienia, każda postać zwrócona domyślnie w prawo (`defaultFacing: 'right'`), **2 ujęcia na archetyp: `<key>_front.webp` (3/4 przód) + `<key>_back.webp` (3/4 tył)**.
- **Istoty nadnaturalne:** surowy, mroczny, realistyczny folklor słowiański jak *Wiedźmin 3* (zero słodkiej bajkowości) — utopiec oślizgły i bagienny, upiór jako postrzępiona nocna zjawa z bladą poświatą, błędnik jako widmowy płomień z mgły i kości, skrzat jako złośliwy kudłaty biesek.
- Wypalić do `src/game/assets/actors/<key>_(front|back).webp` (`--size 256 --quality 0.88`) — `painterlyActors.ts` podłączy je automatycznie (pokrywa 100% aktorów na wszystkich 21 mapach):
  - **3 klasy bohatera (6/6 GOTOWE):** `bohater_miecz`, `bohater_wlocznia`, `bohater_luk` — KOMPLET!
  - **8 bestii i potworów (3/16 gotowe, zostało 13 grafik):**
    - Gotowe fronty — zostały TYLKO tyły (3 grafiki, użyć gotowych `src/game/assets/actors/*_front.webp` jako referencji i pilnować mocnego obrotu w prawdziwy 3/4 tył!): `wilk_back`, `pies_back`, `dzik_back`
    - Przód + tył (10 grafik): `zmija`, `blednik`, `skrzat`, `utopiec`, `upior`
  - **8 archetypów NPC (16 grafik, przód + tył):** `istota`, `wojowniczka`, `kobieta_wies`, `mistrz_szkoly`, `straznik`, `bandyta`, `kupiec`, `wiesniak`

**Po wygenerowaniu wszystkich 29 pozostałych:** puścić `npx tsc --noEmit` + `npx vitest run` + `npm run test:browser` + `npm run build`, usunąć `AGENTS.md` i wypchnąć wszystko przez `node scripts/commit-sync.mjs`.
