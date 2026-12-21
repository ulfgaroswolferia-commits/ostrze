# Aktualna kolejka produkcji assetów — Ostrze (3D AA: Meshy.ai Pro + Blender)

Statyczne sprite'y 2.5D aktorów (dawne Etapy D i E) zostały **zastąpione pełnymi 8-kierunkowymi modelami 3D klasy AA** wypalanymi do WebP z mapami normalnych (`__normal.webp`). Pełna specyfikacja i tabele modeli znajdują się w `docs/PLAN_MESHY_3D_AA.md`.

## Status ukończonych etapów
- **Asset 2D (100% GOTOWE):**
  - Etap A: 43 propy 2.5D.
  - Etap B: 6 bezszwowych tekstur terenu (`teren_trawa`, `teren_trakt`, `teren_sciolka`, `teren_bruk`, `teren_lochy`, `teren_marmur`).
  - Etap C: 35 portretów olejnych NPC, bossów i bohatera (`src/game/assets/portraits/*.webp` — komplet Aktów I–VI).
- **Pipeline 3D AA + Koncepty 2D (100% GOTOWE):**
  - `scripts/meshy-character.mjs`, `tools/blender/import_meshy.py`, `AmbientCrowSystem`.
  - Wszystkie pary konceptów `front.png` + `back.png` dla Partii 1–10 (`docs/assets-3d/concepts/` — 100% GOTOWE!).
- **Partia 1 — Pilotaż Bohaterów & Zbrojownia (GOTOWA):**
  - `hero_ostrze_sword`, `hero_ostrze_spear` + 4 bronie 3D (`weapon_sword_ostrze`, `weapon_spear_aiel`, `weapon_axe_slavic`, `weapon_shield_round`).
- **Partia 2 — Żywa Fauna Otoczenia (GOTOWA):**
  - `kruk_ostrze`, `szczur_lochy`, `kura_wies`, `jelonek_las` (Tier C `128×128`, 8 kierunków + `AmbientCrowSystem` & `AmbientFaunaSystem`).
- **Partia 3 — 8 Bestii i Potworów Podstawowych (GOTOWA):**
  - `wilk_aa`, `pies_aa`, `dzik_aa`, `zmija_aa`, `skrzat_aa`, `utopiec_aa`, `blednik_aa`, `upior_aa` (Tier A `192×192`, 6 klipów bojowych, 8 kierunków).
- **Partia 4 — 5 Unikalnych Bossów Fabularnych (GOTOWA):**
  - `boss_basior`, `boss_herszt`, `boss_pradawny_topielec`, `boss_dowodca_oblawy`, `boss_zmora_kopalni` (Tier S `256×256`, 6 klipów bojowych, 8 kierunków).
- **Partia 5 — 9 Kluczowych NPC Fabularnych Tier 1 & Istota (GOTOWA):**
  - `istota_aa`, `wojowniczka_aa`, `mistrz_szkoly_aa`, `skarimir_aa`, `wojmir_aa`, `kurier_aa`, `kowal_aa`, `karczmarz_aa`, `corka_borka_aa` (Tier A `192×192` z mieczem/włócznią 3D dla walczących + Tier B `Idle+Walk` dla cywilnych NPC).

## Kolejka zaległości i pozostałych partii 3D AA (szczegóły w `docs/PLAN_MESHY_3D_AA.md`)
> **Limit kredytów Meshy.ai:** na koncie zostało `16` kredytów; miesięczny reset puli wypada **8 stycznia 2027 o godz. 20:41 (czasu polskiego)** (lub wcześniej po ręcznym doładowaniu).
- **Partia 6A — 6 Archetypów NPC (TYMCZASOWE RECOLORY 3D Z BLENDERA — ZALEGŁOŚĆ DO PODMIANY W MESHY):**
  - `straznik_aa`, `bandyta_aa`, `zwiadowca_aa`, `kupiec_aa`, `kobieta_wies_aa`, `wiesniak_aa` są obecnie wypalone i podpięte w 100% w 8-kierunkowym 3D AA z mapami normalnych jako darmowe warianty recolorowane w Blenderze (z podmienioną bronią 3D), dzięki czemu gra ma 100% pokrycia 3D. **Po odnowieniu kredytów Meshy należy wygenerować dla nich dedykowane meshe 3D z konceptów w `docs/assets-3d/concepts/` i wypalić je na nowo!** (~210 kr.)
- **Partia 6B — 4 Hero Props 3D (DO WYGENEROWANIA W MESHY):**
  - `prop_oltarz_runiczny`, `prop_brama_szlaku`, `prop_manekin_treningowy`, `prop_woz_kupiecki` (~120 kr.).
- **Partia 7 — Różnorodność Świata & Brakujący Portretowi NPC (DO WYGENEROWANIA W MESHY):**
  - 10 postaci (`radogost_aa`, `szkarad_aa`, `dobrogost_aa`, `wiesniak_mlody_aa`, `gornik_drwal_aa`, `kramarz_aa`, `zielarka_aa`, `bandyta_lucznik_aa`, `soltys_aa`, `maruder_ciezki_aa`) + 2 bronie (`weapon_club_bandit`, `weapon_pickaxe_miner`) (~410 kr.).
- **Partia 8 — Akt III: Gwiazdy (KONCEPTY 10/10 GOTOWE + PORTRETY 4/4 GOTOWE — DO WYGENEROWANIA W MESHY):**
  - `boss_pelnomocnik_rdzenia`, `straz_szklanna_aa`, `straznik_progu_aa`, `szeptacz_aa`, `kustosz_kabli_aa` (komplet `front.png` + `back.png` gotowy) (**175 kr.**). Portrety olejne `portret_hieronim.webp`, `portret_brygida.webp`, `portret_stary_zolnierz.webp`, `portret_pelnomocnik.webp` są już wypalone i podpięte.
- **Partia 9 — Akt IVa–IVc: Front, Stolica & Loch (PORTRETY 7/7 GOTOWE + KONCEPTY 14/14 GOTOWE — DO WYGENEROWANIA W MESHY):**
  - 7 modeli Meshy (`boss_setnik_hauk`, `boss_niespiacy_straznik`, `jarnowski_strzelec_aa`, `cesarski_pikinier_aa`, `cesarski_weszyciel_aa`, `upior_schodow_aa`, `rzezimieszek_port_aa` [komplet `front.png` + `back.png`], **245 kr.**). Portrety olejne (`portret_kapitan_bratoslaw.webp`, `portret_dobromila.webp`, `portret_setnik_hauk.webp`, `portret_hjalmar.webp`, `portret_smyk.webp`, `portret_cesarz.webp`, `portret_niespiacy.webp`) są już wypalone i podpięte.
- **Partia 10 — Akt V–VI: Jarnowo & Wir (PORTRETY 4/4 GOTOWE + KONCEPTY 10/10 GOTOWE — DO WYGENEROWANIA W MESHY):**
  - 5 modeli Meshy (`boss_straznik_czarnego_szkla`, `boss_istota_wir`, `sluga_wiru_aa`, `jarnowski_kowal_aa`, `szabrownik_wrakow_aa` [komplet `front.png` + `back.png`], **175 kr.**). Portrety olejne (`portret_hetman.webp`, `portret_kowal_wyspy.webp`, `portret_kapitan_przystani.webp`, `portret_straznik_szkla.webp`) są już wypalone i podpięte.
- **Partia 11 — Komplet Bez Półśrodków: Unikalni Portretowi NPC Aktów III–VI & Zbrojownia Frakcyjna (KONCEPTY 2D: 4/14 GOTOWE + 1 CZĘŚCIOWY, POZOSTAŁO 17 OBRAZÓW + MESHY):**
  - 11 postaci: gotowe pary (`hieronim_aa`, `brygida_aa`, `stary_zolnierz_aa`), gotowy `front.png` (`kapitan_bratoslaw_aa` — brak `back.png`), do wygenerowania pary (`dobromila_aa`, `hjalmar_aa`, `smyk_aa`, `cesarz_ragnomir_aa`, `hetman_skjeldomir_aa`, `kapitan_wars_aa`, `tomasz_aa`) + 3 bronie 3D (`weapon_bow_hunter` [koncept gotowy], `weapon_arquebus_jarnowo`, `weapon_pike_imperial`) (**475 kr.**).
- **Łączny budżet Meshy (Partie 6–11, 53 modele):** **1 810 kr. bazowo** (~**2 085 kr.** z buforem +15% na rerolle; po odjęciu 16 kr. na koncie: ~1 794–2 070 kr.). Zalecana kolejność po doładowaniu: **6A → 8 → 9 → 10 → 7 → 6B → 11**.

## Zasady pracy nad partiami 3D AA
- **Przed rozpoczęciem sesji:** sprawdzić `git pull --rebase origin main`.
- **Generowanie i wypalanie:** uruchamiać przez `npm run meshy:character -- --id <modelId> ...` (cache w `.cache/meshy/<modelId>/state.json` chroni kredyty).
- **Kontrola jakości po wypaleniu:** obejrzeć `tools/blender/out/meshy_preview/<modelId>/contact_sheet.png`, skalibrować `src/game/assets/blender3dActors.ts` (`frameScale`, `anchorY`, `anchorYByDir`), podpiąć w `src/game/assets/painterlyActors.ts` i zweryfikować w `/demo/`.
- **Domknięcie każdej partii:** `npx tsc --noEmit`, `npx vitest run`, `npm run test:browser`, `npm run build`, `npm run build:demo`, a następnie `node scripts/commit-sync.mjs "<komunikat>"`. Po domknięciu Partii 7 usunąć `AGENTS.md`.
