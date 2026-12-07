# Potok 3D (Blender 5.3.0) — Projekt Ostrze

Ten katalog zawiera przeniesiony z `blender-auto` kompletny potok do tworzenia, rigowania, animowania i wypalania 8-kierunkowych sprite sheetów 3D (albedo `.webp` + normal mapa `__normal.webp` + metadane `.json` + `.glb`/`.blend`) bezpośrednio z poziomu projektu **`ostrze`**.

## 1. Uruchamianie z katalogu głównego `ostrze`

Domyślna ścieżka Blendera w `tools/blender/run.ps1`:
`C:\Users\jgorski\Downloads\blender-5.3.0-windows-x64\blender-5.3.0-windows-x64\blender.exe`
(można nadpisać zmienną środowiskową `$env:BLENDER`).

```powershell
# Szybki test potoku (kamera / rig / sprite / animacja)
.\tools\blender\run.ps1 tests\run_tests.py potok_kamera

# Budowa modelu (tryb szybki — kierunki 0, 2, 6)
.\tools\blender\run.ps1 build_wilk.py --szybko
.\tools\blender\run.ps1 build_bohater.py --szybko --klipy 'Idle_Explore,Attack_Sword'
```

## 2. Kontrakt z silnikiem gry (`ostrze`)

- **Gotowe paczki sprite'ów**: `src/game/assets/actors3d/<modelId>/`
  - Każdy klip: `<modelId>__<Clip>.webp`, `<modelId>__<Clip>__normal.webp`, `<modelId>__<Clip>.json`.
- **Rejestracja i kalibracja w grze**:
  - `src/game/assets/blender3dActors.ts` — mapowanie nazw klipów na role (`idle`, `idle_combat`, `walk`, `stealth_walk`, `run`, `attack`, `attack_2`, `attack_3`, `hit`, `death`) oraz per-model `frameScale`, `anchorY`, `anchorYByDir[0..7]`, `walkTilesPerCycle`, `runTilesPerCycle`.
  - `src/game/assets/painterlyActors.ts` — powiązanie klucza aktora (`BLENDER_3D_MODEL_BY_ACTOR_KEY`) z `modelId`.
- **Archiwum wzorcowych plików `.blend` / `.glb` / `preview`**: `docs/assets-3d/beasts/`.
- **Standard sceny** (`postacie/wspolne/ustawienia.py`):
  - `1 BU = 1 m`, przód `-Y`, góra `+Z`, origin `(0, 0, 0)` na ziemi (`Z = 0`).
  - Kamera ortograficzna 2:1 (`elewacja = 30°`), 8 kierunków co 45° wokół `Z` (`0=E`, `2=S/przód`, `6=N/tył`; silnik mapuje `(rotDir + 7) % 8`).
  - Słońce z przodu-lewej (`azymut 35°`, `elewacja 55°`, `#F4F0E8`, moc `3.0`), świat `#8C8F94` (`0.45`), tło przezroczyste, bez cienia na podłożu.
  - Cykle ruchu w miejscu (`root` stoi w XY), pętla `0..N-1` (klatka `N = 0` nie wchodzi do arkusza).

## 3. Wzorce wdrożonych modeli w `ostrze`

### Humanoid bojowy (`hero_ostrze_sword`, `hero_ostrze_spear`)
- **Klatka / skala**: `192×192 px`, `targetHeightPx = 88`, `frameScale ≈ 0.635–0.654`, `stride`: walk `1.06`, run `1.9` kafelka/cykl.
- **Szkielet (`.blend`)**: 40 kości (`root` → `pelvis` → `spine_01..03` → `neck_01` → `head`, ręce + `socket_hand_L/R`, `socket_back`, nogi + `toe`, opcjonalnie `cloak_L/C/R_01..03`, `bow_string`).
- **Zestaw 10 klipów (8 kierunków)**:
  - `Idle_Explore` (24f @ 12 fps, loop), `Idle_Combat` (16f @ 12 fps, loop)
  - `Walk` (24f @ 24 fps, loop), `Stealth_Walk` (24f @ 20 fps, loop), `Run` (16f @ 24 fps, loop)
  - 3-ciosowe combo: `Attack_<Broń>`, `Attack_<Broń>_2`, `Attack_<Broń>_3` (po 20f @ 24 fps, no-loop)
  - `Hit_Recoil` (12f @ 24 fps, no-loop), `Death_Collapse` (24f @ 24 fps, no-loop, kończy na `Z = 0`)

### Bestia / czworonóg (`wolf_ostrze`)
- **Klatka / skala**: `256×256 px`, `targetHeightPx = 68`, `frameScale = 0.708`, `stride`: walk `0.68`, run `1.82` kafelka/cykl.
- **Szkielet (`.blend`)**: 33 kości (`spine_01..03`, `neck_01..02`, `head`, `jaw`, `ear_L/R`, `tail_01..04`, 4 łapy ze stawem skokowym `hock` i `paw_*`).
- **Zestaw 6 klipów (8 kierunków)**:
  - `Idle_Alert` (48f @ 24 fps, loop), `Walk_Prowl` (24f @ 24 fps, loop), `Run_Gallop` (14f @ 24 fps, loop)
  - `Attack_Bite_Pounce` (20f @ 24 fps, no-loop), `Hit_Recoil` (12f @ 24 fps, no-loop), `Death_Collapse` (22f @ 24 fps, no-loop)

## 4. Potok AA z Meshy.ai (`scripts/meshy-character.mjs` + `tools/blender/import_meshy.py`)

Potok łączy **Meshy REST API v2** (geometria PBR + Auto-Rig `mixamo` + animacje) z naszym malarskim lookdevem AA i wypalaczem 8-kierunkowych sprite sheetów w Blenderze (`256×256`, normal mapy, zmatowione tkaniny, wpieczone AO, osobna ostra broń na kości dłoni).

### Konfiguracja klucza API (plan Meshy Pro lub wyższy)
1. Skopiuj `.env.example` do `.env` (plik `.env` jest w `.gitignore`) i wpisz `MESHY_API_KEY=...`.
2. Podgląd planu bez wydawania kredytów (`--dry-run`):
   ```powershell
   npm run meshy:character -- --id hero_ostrze_sword --front front.png --back back.png --weapon sword --dry-run
   ```
3. Pełne uruchomienie (z cache'owaniem `task_id` w `.cache/meshy/<id>/state.json`, więc ponowienie nie marnuje kredytów):
   ```powershell
   npm run meshy:character -- --id hero_ostrze_sword --front front.png --back back.png --weapon sword --clips-dir tools/blender/assets-3d/mixamo_sword
   ```
4. Tryb lokalny / darmowy plan Meshy (ręcznie pobrany `.glb` z `meshy.ai`):
   ```powershell
   npm run meshy:character -- --id hero_ostrze_sword --local-glb tools/blender/assets-3d/meshy/hero_rigged.glb --clips-dir tools/blender/assets-3d/mixamo_sword --weapon sword
   ```
5. Podgląd wyniku: `tools/blender/out/meshy_preview/<id>/contact_sheet.png` oraz `index.html`.
