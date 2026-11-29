---
name: ostrze-asset-pipeline
description: >-
  Use this skill when generating, baking to WebP, or registering painterly 2.5D
  art assets (props, seamless terrain textures, oil portraits, or 4-directional
  actor sprites) for the Ostrze CRPG project.
---

# Ostrze Asset Pipeline

Procedura generowania, wypalania do WebP i podpinania malarskich grafik 2.5D w projekcie **Ostrze** (`src/game/assets/`).

## 1. Zasady jakości i limitu (obowiązkowe)

1. **Zawsze 1:1 (`1024×1024` na pojedynczą grafikę)** — nigdy nie generować ani nie ciąć arkuszy zbiorczych (`2×2`, `2×1`).
2. **Oszczędzanie kwoty:** instruować subagenta `image-generator`, aby wykonywał **1 strzał** (ponawiać wyłącznie przy ewidentnym błędzie technicznym lub kadru). Równolegle puszczać w paczkach po max 4 subagenty.
3. **Spójność przód/tył aktorów (`_front` → `_back`):** najpierw wygenerować `<key>_front`, a przy generowaniu `<key>_back` przekazać gotowy plik `<key>_front` jako obrazek referencyjny tej samej postaci/bestii.
4. **Gdy skończy się kwota (`HTTP 429`):** wypalić wszystkie dotąd wygenerowane grafiki, zanotować pozostałe i ustawić timer na czas resetu z komunikatu błędu.

## 2. Kierunek artystyczny i parametry wypalania

Skrypt wypalający: `scripts/bake-assets-webp.mjs` (używa headless Chromium z Playwrighta — w PowerShell 5.1 łączyć komendy przez `;`, nie `&&`).

| Kategoria | Katalog docelowy | Parametry `bake-assets-webp.mjs` | Styl i wymagania | Auto-loader |
| :--- | :--- | :--- | :--- | :--- |
| **Propy** | `src/game/assets/props/<id>.webp` | `--size <192..512> --quality 0.88` (domyślny key-out tła) | Izometryczny 2.5D, mocny światłocień, brak grubego konturu, czyste białe tło `#FFFFFF`, bez cienia na ziemi. | `src/game/assets/painterlyProps.ts` (`keyOutWhiteBackground: false`) |
| **Teren** | `src/game/assets/terrain/<id>.webp` | `--size 512 --quality 0.88 --no-keyout` | Płaska, bezszwowa (*seamless tileable*) tekstura top-down, 4×4 UV w przestrzeni świata. | `src/game/assets/painterlyTerrain.ts` |
| **Portrety** | `src/game/assets/portraits/<id>.webp` | `--size 384 --quality 0.88 --no-keyout` | Malarstwo olejne (*Pillars of Eternity / Baldur's Gate EE*), ciepłe światło pochodni/ogniska na twarzy, ciemne nastrojowe tło, realizm słowiański. | `src/game/assets/painterlyPortraits.ts` (`import.meta.glob`) |
| **Aktorzy** | `src/game/assets/actors/<key>_(front\|back).webp` | `--size 256 --quality 0.88` (domyślny key-out tła) | Izometryczny 2.5D spójny z propami, realistyczne proporcje, `#FFFFFF` tło, bez cienia, `defaultFacing: 'right'`. Istoty nadnaturalne w mrocznym słowiańskim realizmie (*Wiedźmin 3*). | `src/game/assets/painterlyActors.ts` (`import.meta.glob`) |

### Przykład wypalania pojedynczego pliku

```powershell
# Portret / teren (--no-keyout):
node scripts/bake-assets-webp.mjs --input "C:\sciezka\do\portret.jpg" --out "src/game/assets/portraits/portret_wszebor.webp" --size 384 --quality 0.88 --no-keyout

# Aktor / prop (z key-out białego tła):
node scripts/bake-assets-webp.mjs --input "C:\sciezka\do\wilk_front.jpg" --out "src/game/assets/actors/wilk_front.webp" --size 256 --quality 0.88
```

## 3. Weryfikacja i commit

1. Zweryfikować rozmiar i wygląd wypalonych plików `.webp` (czy key-out nie zjadł krawędzi oraz czy portret/teren nie ma artefaktów).
2. Uruchomić bramki jakości:
   ```powershell
   npx tsc --noEmit
   npx vitest run
   ```
3. Przy większej partii lub nowych portretach/aktorach uruchomić wizualną weryfikację Playwright:
   ```powershell
   npm run test:browser
   ```
4. Zsynchronizować i wypchnąć zmiany (uwzględnia submoduł `engine/`):
   ```powershell
   node scripts/commit-sync.mjs "feat(assets): opis dodanych grafik"
   ```
