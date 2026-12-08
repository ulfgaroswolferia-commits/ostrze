# Handoff dla GPT (ChatGPT / GPT Image) — Wszystkie pozostałe koncepty 2D pod Meshy 3D AA

Dokument zawiera **wszystkie pozostałe 71 grafik 2D** z planu [PLAN_MESHY_3D_AA.md](./PLAN_MESHY_3D_AA.md) (Partie 2–6), gotowe do generowania **jedna po drugiej** w ChatGPT (GPT Image) z pełną spójnością stylu, proporcji i wymogów potoku `Meshy Multi-Image-to-3D` + `Blender 5.3.0`.

> **Już gotowe w repozytorium (11/82 — NIE generować ponownie):**
> - Partia 1 (100%): `hero_ostrze_sword` (`front`+`back`), `hero_ostrze_spear` (`front`+`back`), `weapon_sword_ostrze`, `weapon_spear_aiel`, `weapon_axe_slavic`, `weapon_shield_round`
> - Partia 2 (3/8): `kruk_ostrze` (`front`+`back`), `szczur_lochy/front.png`

---

## 0. Jak pracować z GPT krok po kroku (najwyższa jakość)

1. **Otwórz nowy wątek w ChatGPT** (model z generowaniem obrazów — GPT-4o / GPT-5 z GPT Image).
2. **Wklej w pierwszej wiadomości blok „Prompt startowy (Biblia stylu)” poniżej** i załącz **2 wzorce stylu z dysku**:
   - `docs/assets-3d/concepts/hero_ostrze_sword/front.png` *(wzorzec dla wszystkich ludzi/humanoidów)*
   - `docs/assets-3d/concepts/szczur_lochy/front.png` *(wzorzec dla bestii/zwierząt)*
3. **Generuj po 1 obrazku na wiadomość** (zawsze `1024×1024`, kwadrat `1:1`).
4. **Referencje obowiązkowe:**
   - Przy **`front.png` dla NPC z portretem** — załącz wskazany plik z `src/game/assets/portraits/*.webp`.
   - Przy każdym **`back.png`** — załącz wygenerowany przed chwilą **`front.png`** tej samej postaci/bestii!
5. **Zapisuj pobrane pliki** w ścieżkach podanych przy każdym punkcie (`docs/assets-3d/concepts/<modelId>/front.png` i `back.png`).
   - Jeśli ChatGPT pobierze plik jako `.webp` lub `.jpg`, zapisz go w docelowym folderze i uruchom w PowerShell w katalogu głównym projektu:
     ```powershell
     Add-Type -AssemblyName System.Drawing
     Get-ChildItem "docs\assets-3d\concepts" -Recurse -Include *.webp,*.jpg,*.jpeg | ForEach-Object {
       $png = [System.IO.Path]::ChangeExtension($_.FullName, ".png")
       $img = [System.Drawing.Image]::FromFile($_.FullName)
       $img.Save($png, [System.Drawing.Imaging.ImageFormat]::Png)
       $img.Dispose()
       Remove-Item $_.FullName
     }
     ```

### Prompt startowy do wklejenia w 1. wiadomości czatu GPT

```text
You are a senior 3D character & creature concept artist for a dark grounded Slavic fantasy isometric CRPG ("Ostrze" — visual target: Pillars of Eternity / Diablo II: Resurrected / Witcher 3).

I will ask you to generate 2D turnaround concept arts ONE BY ONE for a Meshy.ai Multi-Image-to-3D pipeline. Always follow these strict rules on EVERY image unless I explicitly say otherwise:
1. Format: 1:1 square (1024x1024), full subject centered with generous white margin on all sides (never cropped).
2. Background & Lighting: Pure solid flat #FFFFFF white background, ZERO ground shadow, ZERO floor/grass/pedestal, even neutral flat studio lighting (no dramatic colored rim lights, no harsh black cast shadows).
3. Humanoids (front & back): Strict FRONT ORTHOGRAPHIC or DIRECT REAR ORTHOGRAPHIC view, symmetrical A-POSE (arms angled ~40 degrees from torso, EMPTY open relaxed hands, ABSOLUTELY NO weapons, NO shields, NO held items, NO weapons on back). Short/split tunics above knees (no floor-length skirts/cloaks gluing legs together).
4. Animals & Quadrupeds: `front` = clean 3/4 FRONT-RIGHT view showing full body length with all 4 legs cleanly separated on an invisible ground plane. `back` = STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW (camera directly behind, animal facing straight AWAY from camera, no side profile).
5. Material & Palette: Matte weathered wool, oiled leather, patinated steel, muted earthy dark-Slavic palette (peat brown, umber, charcoal, ash grey, tarnished iron, muted crimson accents). Slightly heroic chunky isometric proportions. Zero anime, zero cartoon black outlines, zero glossy plastic CGI, zero white fog/mist on edges.
6. Consistency: Match the style of the attached reference images. Whenever I attach a portrait, preserve the exact face, hair, beard, outfit, and colors. Whenever I attach a `front.png` for a `back.png`, match every garment, strap, fur, color, and proportion 1:1.

Reply "READY" and wait for Asset #1.
```

---

## PARTIA 2 — Dokończenie Żywej Fauny Otoczenia (5 grafik)

### 2.2b `szczur_lochy/back.png` (Szczur z Lochów — tył)
- **Zapisz jako:** `docs/assets-3d/concepts/szczur_lochy/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/szczur_lochy/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same gritty dark-fantasy dungeon rat from the attached reference image (camera directly behind the rat, rat facing straight AWAY from the camera, NO side profile, NO snout visible): showing the symmetrical coarse dark brown-grey furry back and hindquarters, the backs of both muted pinkish-grey ears, both hind paws standing symmetrically on an invisible ground plane, and the long scaly pinkish-grey tail extending straight back/slightly down toward the camera. Exact same fur texture, color, proportions, and realistic 3D lookdev style. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 2.3a `kura_wies/front.png` (Kura Wiejska — przód 3/4)
- **Zapisz jako:** `docs/assets-3d/concepts/kura_wies/front.png`
- **Załącz jako referencję:** *(brak — styl z promptu startowego)*
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D creature turnaround concept art of a single rustic Slavic village hen ("kura wiejska"), strict 3/4 FRONT-RIGHT VIEW showing full body length from beak to tail feathers, standing upright in a neutral balanced pose with wings neatly folded against the body and both scaly yellow-grey clawed feet flat on an invisible ground plane. Mottled warm russet-brown, dark ochre, and speckled charcoal plumage, small muted dark-red comb and wattle, realistic feathers (not cartoonish). Grounded dark Slavic CRPG lookdev (Witcher 3 / Diablo II Resurrected), chunky readable silhouette. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background, generous margin.
```

### 2.3b `kura_wies/back.png` (Kura Wiejska — tył)
- **Zapisz jako:** `docs/assets-3d/concepts/kura_wies/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/kura_wies/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same rustic Slavic village hen from the attached reference image (camera directly behind the bird, facing straight AWAY from the camera, NO side profile, NO beak visible): symmetrical back of head and neck, both folded mottled russet-brown and ochre wings meeting over the back, upturned layered tail feathers centered, and both scaly legs/feet symmetrically from behind on an invisible plane. Exact same colors, plumage texture, and proportions 1:1. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 2.4a `jelonek_las/front.png` (Sarna / Jeleń Leśny — przód 3/4)
- **Zapisz jako:** `docs/assets-3d/concepts/jelonek_las/front.png`
- **Załącz jako referencję:** *(brak)*
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D creature turnaround concept art of a single wild European Slavic roe deer ("sarna leśna"), strict 3/4 FRONT-RIGHT VIEW showing full body length from dark muzzle to short tail, standing alert in a neutral balanced quadruped pose with all four slender dark-hoofed legs cleanly separated and flat on an invisible ground plane. Muted autumn tawny-grey-brown coat, slightly lighter belly and throat, dark wet nose, large alert ears, subtle pale rump patch, realistic grounded dark-fantasy Slavic CRPG lookdev (Witcher 3 / Pillars of Eternity), zero cuteness. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background, generous margin.
```

### 2.4b `jelonek_las/back.png` (Sarna / Jeleń Leśny — tył)
- **Zapisz jako:** `docs/assets-3d/concepts/jelonek_las/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/jelonek_las/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same wild European Slavic roe deer from the attached reference image (camera directly behind the deer, facing straight AWAY from the camera, NO side profile): symmetrical tawny-grey-brown back, characteristic pale off-white rump patch, short tail, backs of both alert ears, and hind legs cleanly separated standing flat on an invisible ground plane. Exact same coat colors and proportions 1:1. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

---

## PARTIA 3 — 8 Bestii i Potworów Podstawowych (16 grafik)

### 3.1a `wilk_aa/front.png` (Wilk Leśny — przód 3/4)
- **Zapisz jako:** `docs/assets-3d/concepts/wilk_aa/front.png`
- **Załącz jako referencję:** `src/game/assets/actors/wilk_front.webp` *(opcjonalnie dla palety)*
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D creature turnaround concept art of a gritty Slavic grey forest wolf, strict 3/4 FRONT-RIGHT VIEW showing full body length from scarred muzzle to bushy tail, standing in a neutral balanced quadruped pose with all four muscular legs cleanly separated and paws flat on an invisible ground plane. Thick matted ash-grey and peat-brown fur, pale muzzle, faint battle scars across the snout, amber-yellow eyes, realistic Witcher 3 dark-fantasy lookdev, chunky readable silhouette for isometric 3D. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 3.1b `wilk_aa/back.png` (Wilk Leśny — tył)
- **Zapisz jako:** `docs/assets-3d/concepts/wilk_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/wilk_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same Slavic grey forest wolf from the attached reference image (camera directly behind, wolf facing straight AWAY from the camera, NO side profile): symmetrical thick ash-grey and brown furry back, shoulders, hindquarters, bushy tail hanging slightly down-back, backs of pointed ears, and hind legs cleanly separated on an invisible ground plane. Exact match 1:1. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 3.2a `pies_aa/front.png` (Pies Pasterski / Ogar — przód 3/4)
- **Zapisz jako:** `docs/assets-3d/concepts/pies_aa/front.png`
- **Załącz jako referencję:** `src/game/assets/actors/pies_front.webp` *(opcjonalnie)*
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D creature turnaround concept art of a rugged medieval Slavic shepherd hound / guard dog, strict 3/4 FRONT-RIGHT VIEW showing full body length, standing in a neutral balanced quadruped pose with all four legs cleanly separated and paws flat on an invisible ground plane. Shaggy warm brown-tan and dark-umber coat, worn thick dark-brown leather collar with dull iron studs, alert floppy-tipped ears, sturdy muscular build, realistic Witcher 3 / Diablo II Resurrected dark-fantasy lookdev. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 3.2b `pies_aa/back.png` (Pies Pasterski / Ogar — tył)
- **Zapisz jako:** `docs/assets-3d/concepts/pies_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/pies_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same Slavic shepherd hound dog from the attached reference image (camera directly behind, facing straight AWAY from camera, NO side profile): symmetrical shaggy brown-tan back, studded leather collar visible around neck, hindquarters, curved furry tail, and hind legs cleanly separated on an invisible plane. Exact match 1:1. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 3.3a `dzik_aa/front.png` (Dzik / Odyniec — przód 3/4)
- **Zapisz jako:** `docs/assets-3d/concepts/dzik_aa/front.png`
- **Załącz jako referencję:** `src/game/assets/actors/dzik_front.webp` *(opcjonalnie)*
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D creature turnaround concept art of a massive wild Slavic boar (odyniec), strict 3/4 FRONT-RIGHT VIEW showing full body length, standing solidly in a neutral quadruped pose with all four short cloven-hoofed legs cleanly separated on an invisible ground plane. Coarse dark-brown and charcoal bristled hide with dried mud caked on lower flanks and legs, heavy hunched ridge along the spine, curved ivory tusks jutting from snout, tufted tail, gritty Witcher 3 dark-fantasy realism. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 3.3b `dzik_aa/back.png` (Dzik / Odyniec — tył)
- **Zapisz jako:** `docs/assets-3d/concepts/dzik_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/dzik_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same massive wild Slavic boar from the attached reference image (camera directly behind, facing straight AWAY from camera, NO side profile): symmetrical bristled dark-brown hunched spine, heavy muddy hindquarters, thin tufted tail hanging centered, backs of ears, and cloven-hoofed hind legs cleanly separated on an invisible plane. Exact match 1:1. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 3.4a `zmija_aa/front.png` (Żmija Leśna — przód 3/4)
- **Zapisz jako:** `docs/assets-3d/concepts/zmija_aa/front.png`
- **Załącz jako referencję:** *(brak)*
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D creature turnaround concept art of a thick venomous dark Slavic forest viper snake ("zmija lesna"), strict 3/4 FRONT-RIGHT VIEW, body coiled cleanly in an S-curve with the front third raised slightly in an alert striking posture facing front-right. Olive-black and charcoal diamond-patterned dorsal scales with muted bronze-amber markings, triangular venomous head with slit amber eyes, sturdy readable thickness for isometric 3D rendering, gritty Witcher 3 dark-fantasy realism. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 3.4b `zmija_aa/back.png` (Żmija Leśna — tył)
- **Zapisz jako:** `docs/assets-3d/concepts/zmija_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/zmija_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same thick venomous dark Slavic forest viper snake from the attached reference image (camera directly behind the coiled body, head facing away from camera): showing the tapering tail end in the foreground, the olive-black and bronze-amber zigzag diamond scales running up the raised neck, and the back of the triangular head. Exact same scale pattern, colors, and proportions 1:1. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 3.5a `skrzat_aa/front.png` (Skrzat / Biesek Domowy — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/skrzat_aa/front.png`
- **Załącz jako referencję:** *(brak)*
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D creature turnaround concept art of a malicious feral Slavic household/forest imp ("skrzat / biesek" — gritty Witcher 3 folklore, ZERO cuteness, ZERO fairytale gnome). Strict FRONT ORTHOGRAPHIC VIEW, short hunched wiry humanoid standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY clawed hands, NO weapons, NO held items), bare gnarled feet slightly apart on an invisible ground plane. Wild matted charcoal-brown hair, pointed leathery ears, wrinkled grim face with sharp teeth and pale yellow eyes, ragged patched dark-brown wool tunic and frayed rope belt with tiny bone trinkets ending above knees. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 3.5b `skrzat_aa/back.png` (Skrzat / Biesek Domowy — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/skrzat_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/skrzat_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same feral Slavic imp ("skrzat") from the attached reference image, matching every rag, patch, rope belt, wild matted hair, pointed ears, hunched shoulders, bare clawed feet, and exact proportions 1:1. Strict symmetrical A-POSE, EMPTY hands, NO weapons. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 3.6a `utopiec_aa/front.png` (Utopiec / Topielec Bagienny — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/utopiec_aa/front.png`
- **Załącz jako referencję:** *(brak)*
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D monster turnaround concept art of a dark Slavic swamp drowner ("utopiec / topielec" — gritty Witcher 3 folklore). Strict FRONT ORTHOGRAPHIC VIEW, lean sinewy humanoid monster standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY webbed clawed hands, NO weapons, NO held items), webbed clawed feet slightly apart on an invisible ground plane. Clammy mottled blue-grey and sickly swamp-green bloated skin, protruding ribs, tattered dorsal fin spines along shoulders and forearms, sunken glowing pale-yellow eyes, jagged teeth, shreds of rotted river moss and frayed loincloth rags around hips. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 3.6b `utopiec_aa/back.png` (Utopiec / Topielec Bagienny — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/utopiec_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/utopiec_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same Slavic swamp drowner ("utopiec") from the attached reference image, matching every detail 1:1: clammy blue-grey mottled skin, jagged dorsal fin ridge running down the spine, rotted moss shreds, tattered loincloth, webbed clawed hands and feet, exact silhouette and proportions. Strict symmetrical A-POSE, EMPTY hands. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 3.7a `blednik_aa/front.png` (Błędnik / Ognik Bagienny — przód)
- **Zapisz jako:** `docs/assets-3d/concepts/blednik_aa/front.png`
- **Załącz jako referencję:** *(brak)*
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D monster turnaround concept art of a dark Slavic marsh wisp ("blednik / ognik bagienny" — gritty Witcher 3 folklore). Strict FRONT ORTHOGRAPHIC VIEW, hovering eerie supernatural construct with a SOLID DARK READABLE SILHOUETTE (ABSOLUTELY NO white mist, NO white outer glow, NO faded edges against white): a gnarled cage of blackened bog-wood roots, ancient animal bones, and dark waterlogged peat-brown cloth tatters suspended around a deeply saturated cold cyan-emerald and amber spectral core flame inside the rib-like root cage. Crisp solid dark outer edges for clean 3D sculpting. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 3.7b `blednik_aa/back.png` (Błędnik / Ognik Bagienny — tył)
- **Zapisz jako:** `docs/assets-3d/concepts/blednik_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/blednik_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same dark Slavic marsh wisp ("blednik") from the attached reference image, matching the blackened bog-wood root cage, hanging bones, waterlogged peat-brown tatters, saturated cyan-emerald/amber inner core, and exact outer silhouette 1:1. Crisp solid dark outer edges, ZERO white mist or outer glow, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 3.8a `upior_aa/front.png` (Upiór Nocy / Zmora — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/upior_aa/front.png`
- **Załącz jako referencję:** *(brak)*
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D monster turnaround concept art of a dark Slavic night wraith ("upior nocy / zmora" — gritty Witcher 3 folklore). Strict FRONT ORTHOGRAPHIC VIEW, gaunt towering spectral humanoid in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY elongated skeletal clawed hands, NO weapons). Heavy tattered charcoal-black and dark-slate burial shroud with deep hood framing a shadowed hollow skull face with faint cold-cyan pinpoint eyes, rusted iron chains draped over ribs, tattered shroud hem split cleanly above skeletal shins/feet (SOLID DARK SILHOUETTE — ABSOLUTELY NO white fog, NO transparent white mist on outer edges). Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 3.8b `upior_aa/back.png` (Upiór Nocy / Zmora — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/upior_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/upior_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same dark Slavic night wraith ("upior") from the attached reference image, matching the hooded charcoal-black tattered burial shroud, rusted iron chains across the back, skeletal hands, split ragged lower shroud, and exact proportions 1:1. Strict symmetrical A-POSE, EMPTY hands, solid crisp dark edges (ZERO white mist), ZERO ground shadow, pure solid flat #FFFFFF white background.
```

---

## PARTIA 4 — 5 Unikalnych Bossów Fabularnych (10 grafik)

### 4.1a `boss_basior/front.png` (Boss: Basior z Wąwozu — przód 3/4)
- **Zapisz jako:** `docs/assets-3d/concepts/boss_basior/front.png`
- **Załącz jako referencję:** *(brak)*
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D boss creature turnaround concept art of a colossal monstrous black alpha wolf ("Basior z Wawozu" — Act I Boss), strict 3/4 FRONT-RIGHT VIEW showing massive muscular body length, standing in a powerful neutral quadruped pose with all four thick clawed legs cleanly separated on an invisible ground plane. Thick pitch-black shaggy coat, dramatic silver-white scarred mane across neck and shoulders, deep pale battle scars over snout and left eye, a broken wooden hunter's arrow shaft embedded in its right shoulder, glowing cold-amber eyes, gritty Witcher 3 dark-fantasy boss realism. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 4.1b `boss_basior/back.png` (Boss: Basior z Wąwozu — tył)
- **Zapisz jako:** `docs/assets-3d/concepts/boss_basior/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/boss_basior/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same colossal black alpha wolf boss from the attached reference image (camera directly behind, facing straight AWAY from camera, NO side profile): massive pitch-black furry back, silver-white scarred ruff around neck/shoulders, broken arrow protruding from right shoulder (viewer's right), thick bushy tail, and muscular hind legs cleanly separated on an invisible plane. Exact match 1:1. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 4.2a `boss_herszt/front.png` (Boss: Herszt Zbójców — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/boss_herszt/front.png`
- **Załącz jako referencję:** *(brak)*
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D boss character turnaround concept art of a towering ruthless Slavic bandit warlord ("Herszt Zbojcow"). Strict FRONT ORTHOGRAPHIC VIEW, broad-shouldered heavy warrior standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY armored gauntleted hands, ABSOLUTELY NO weapons, NO axe, NO shield). Heavy iron Slavic conical helmet (szyszak) with chainmail aventail covering neck and jaw leaving scarred eyes and braided beard visible, dark patinated steel lamellar cuirass over quilted gambeson, tattered weathered dark-crimson shoulder mantle (short — ending at mid-back, NOT hanging between legs), heavy spiked leather belt with looted pouches, knee-length split lamellar tassets, dark wool trousers, heavy iron-shod leather boots. Grounded Witcher 3 / Diablo II Resurrected AA lookdev. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 4.2b `boss_herszt/back.png` (Boss: Herszt Zbójców — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/boss_herszt/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/boss_herszt/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same Slavic bandit warlord boss from the attached reference image, matching every detail 1:1: conical iron szyszak helmet with chainmail aventail, short tattered dark-crimson shoulder mantle, dark lamellar armor back, belt pouches, split lamellar tassets, armored gauntlets, heavy boots, and broad proportions. Strict symmetrical A-POSE, EMPTY hands, NO weapons. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 4.3a `boss_pradawny_topielec/front.png` (Boss: Pradawny Topielec — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/boss_pradawny_topielec/front.png`
- **Załącz jako referencję:** *(brak)*
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D boss monster turnaround concept art of an ancient hulking Slavic swamp colossus ("Pradawny Topielec" — Swamp Boss, gritty Witcher 3 folklore). Strict FRONT ORTHOGRAPHIC VIEW, massive broad-shouldered slightly hunched aquatic humanoid monster in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY huge webbed clawed hands, NO weapons), heavy clawed feet apart on an invisible ground plane. Bloated dark blue-grey and rotting moss-green hide encrusted with barnacles, exposed pale rib bones bursting through chest, tangled dark swamp seaweed draped over shoulders, heavy broken rusted iron shackle chains wrapped around torso and wrists, jagged dorsal fins, sunken bioluminescent pale-teal eyes. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 4.3b `boss_pradawny_topielec/back.png` (Boss: Pradawny Topielec — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/boss_pradawny_topielec/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/boss_pradawny_topielec/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same ancient swamp colossus boss from the attached reference image, matching every detail 1:1: massive hunched blue-grey mottled back, large jagged dorsal spine fins, tangled dark seaweed, rusted iron chains across back and wrists, huge webbed clawed hands and feet, exact proportions. Strict symmetrical A-POSE, EMPTY hands. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 4.4a `boss_dowodca_oblawy/front.png` (Boss: Dowódca Cesarskiej Obławy — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/boss_dowodca_oblawy/front.png`
- **Załącz jako referencję:** *(brak)*
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D boss character turnaround concept art of an imposing Imperial Manhunt Commander ("Dowodca Cesarskiej Oblawy" — heavy Slavic-Byzantine officer). Strict FRONT ORTHOGRAPHIC VIEW, tall commanding armored officer standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY articulated steel gauntlets, ABSOLUTELY NO weapons, NO shield). Ornate darkened-steel Slavic-imperial helmet (szyszak) with bronze trim and dark horsehair plume, heavy burnished iron lamellar breastplate over dark crimson-and-charcoal surcoat, layered steel pauldrons with short officer half-cape pinned at shoulders (ending at waist — NOT blocking legs), embossed officer belt, split armored tassets over dark greaves and steel-reinforced riding boots. Grounded Witcher 3 / Pillars of Eternity AA lookdev. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 4.4b `boss_dowodca_oblawy/back.png` (Boss: Dowódca Cesarskiej Obławy — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/boss_dowodca_oblawy/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/boss_dowodca_oblawy/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same Imperial Manhunt Commander boss from the attached reference image, matching every detail 1:1: ornate szyszak helmet with dark horsehair plume, short officer half-cape, iron lamellar backplate, steel pauldrons, gauntlets, split armored tassets, greaves, and boots. Strict symmetrical A-POSE, EMPTY hands, NO weapons. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 4.5a `boss_zmora_kopalni/front.png` (Boss: Zmora z Kopalni — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/boss_zmora_kopalni/front.png`
- **Załącz jako referencję:** *(brak)*
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D boss monster turnaround concept art of a terrifying star-iron mine nightmare wraith ("Zmora z Kopalni Gwiezdnego Zelaza" — Final Mine Boss). Strict FRONT ORTHOGRAPHIC VIEW, tall gaunt eldritch humanoid nightmare in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY long razor-like blackened skeletal claws, NO weapons). Crown of jagged floating-yet-fused black meteorite star-iron shards sprouting around a hollow obsidian-cracked skull face with intense cold-violet/cyan inner fissures, shredded charcoal-black burial robes bound with dark iron mine-chains, exposed blackened ribcage with faint cold cyan-violet core light, split tattered hem above gaunt skeletal legs (SOLID DARK SILHOUETTE — ZERO white fog or mist on outer edges). Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 4.5b `boss_zmora_kopalni/back.png` (Boss: Zmora z Kopalni — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/boss_zmora_kopalni/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/boss_zmora_kopalni/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same star-iron mine nightmare wraith boss from the attached reference image, matching the jagged black star-iron crown shards, shredded charcoal-black robes, rusted mine chains, skeletal claws, split lower hem, and tall gaunt proportions 1:1. Strict symmetrical A-POSE, EMPTY hands, solid crisp dark edges (ZERO white mist), ZERO ground shadow, pure solid flat #FFFFFF white background.
```

---

## PARTIA 5 — 9 Kluczowych NPC Fabularnych Tier 1 & Istota (18 grafik)

> **WAŻNE:** Przy każdym `front.png` w Partii 5 **obowiązkowo załącz wskazany portret olejny** z `src/game/assets/portraits/*.webp`!

### 5.1a `istota_aa/front.png` (Istota zza Gwiazd — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/istota_aa/front.png`
- **Załącz jako referencję:** `src/game/assets/portraits/portret_istota.webp`
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D character turnaround concept art of the exact eerie otherworldly "Entity from Beyond the Falling Stars" (Istota zza Gwiazd) from the attached reference portrait. Strict FRONT ORTHOGRAPHIC VIEW, tall unnaturally slender statuesque humanoid standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY slender pale-grey hands, NO weapons, NO held items). Exact smooth featureless black obsidian-glass mask face with subtle starry reflections matching the portrait, layered ancient dark indigo-charcoal and tarnished bronze-trimmed ceremonial robes with geometric star-metal clasps, split front robe panels ending at mid-calf so dark slender boots/feet are clearly separated for 3D rigging (SOLID DARK SILHOUETTE, ZERO white mist). Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 5.1b `istota_aa/back.png` (Istota zza Gwiazd — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/istota_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/istota_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same otherworldly Entity from the attached reference image, matching the dark hooded/crowned obsidian head from behind, ancient dark indigo-charcoal ceremonial robes, tarnished bronze clasps, slender hands, split lower robe panels, boots, and tall slender proportions 1:1. Strict symmetrical A-POSE, EMPTY hands. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 5.2a `wojowniczka_aa/front.png` (Ragnosława — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/wojowniczka_aa/front.png`
- **Załącz jako referencję:** `src/game/assets/portraits/portret_ragnoslawa.webp`
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D character turnaround concept art of the exact female Slavic warrior adept Ragnoslawa from the attached reference portrait (exact face, hair, braid, expression, and collar/armor palette). Strict FRONT ORTHOGRAPHIC VIEW, athletic woman standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY open hands, ABSOLUTELY NO weapons, NO spear, NO shield). Fitted weathered dark-brown leather and quilted gambeson battle tunic matching the portrait's colors and trim, dark leather bracers, utility belt with small pouch, split leather battle skirt ending above knees over dark wool trousers, rugged mid-calf laced leather boots. Grounded Witcher 3 / Pillars of Eternity AA lookdev (practical historical armor, zero sexualized fantasy armor). Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 5.2b `wojowniczka_aa/back.png` (Ragnosława — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/wojowniczka_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/wojowniczka_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same female Slavic warrior Ragnoslawa from the attached reference image, matching hair/braid from behind, armor straps, quilted tunic, bracers, belt pouch, split leather skirt, trousers, boots, and exact proportions 1:1. Strict symmetrical A-POSE, EMPTY hands, NO weapons. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 5.3a `mistrz_szkoly_aa/front.png` (Mistrz Gnieworad — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/mistrz_szkoly_aa/front.png`
- **Załącz jako referencję:** `src/game/assets/portraits/portret_gnieworad.webp`
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D character turnaround concept art of the exact veteran swordmaster Master Gnieworad from the attached reference portrait (exact weathered older Slavic face, grey beard, hair, fur-trimmed mantle, and dark master attire). Strict FRONT ORTHOGRAPHIC VIEW, dignified sturdy older warrior standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY open hands, ABSOLUTELY NO weapons, NO sword). Heavy dark-charcoal wool and quilted leather master's coat with dark fur shoulder trim matching the portrait (coat split cleanly from waist down ending at knees so legs are separated), embossed leather belt with brass buckle, leather bracers, dark trousers, heavy weathered riding boots. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 5.3b `mistrz_szkoly_aa/back.png` (Mistrz Gnieworad — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/mistrz_szkoly_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/mistrz_szkoly_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same veteran swordmaster Master Gnieworad from the attached reference image, matching grey hair from behind, fur-trimmed shoulder mantle, dark quilted master's coat, belt, bracers, split lower coat, trousers, boots, and exact proportions 1:1. Strict symmetrical A-POSE, EMPTY hands, NO weapons. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 5.4a `skarimir_aa/front.png` (Skarimir — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/skarimir_aa/front.png`
- **Załącz jako referencję:** `src/game/assets/portraits/portret_skarimir.webp`
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D character turnaround concept art of the exact young Slavic swordsman adept Skarimir from the attached reference portrait (exact face, hair, jaw, collar, and outfit colors). Strict FRONT ORTHOGRAPHIC VIEW, athletic young man standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY open hands, ABSOLUTELY NO weapons, NO sword). Weathered dark-leather brigandine/gambeson training armor with steel shoulder rivets matching the portrait, worn cross-strap, leather bracers, sturdy belt with pouch, split tunic hem above knees, dark wool trousers, cuffed brown leather boots. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 5.4b `skarimir_aa/back.png` (Skarimir — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/skarimir_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/skarimir_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same young Slavic swordsman Skarimir from the attached reference image, matching hair from behind, armor straps, quilted leather back, bracers, belt pouch, split tunic, trousers, boots, and exact proportions 1:1. Strict symmetrical A-POSE, EMPTY hands, NO weapons. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 5.5a `wojmir_aa/front.png` (Wojmir — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/wojmir_aa/front.png`
- **Załącz jako referencję:** `src/game/assets/portraits/portret_wojmir.webp`
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D character turnaround concept art of the exact young Slavic scribe adept Wojmir from the attached reference portrait (exact youthful scholar face, hair, and tunic colors). Strict FRONT ORTHOGRAPHIC VIEW, slender young man standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY open hands, NO weapons, NO held scroll in hands). Earthy olive-brown and unbleached linen scholar's tunic matching the portrait, worn leather cross-body satchel slung at his hip with rolled parchment tubes tucked inside the bag, simple leather belt with ink-vial pouch, knee-length split tunic hem, dark wool trousers, simple worn brown leather shoes/boots. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 5.5b `wojmir_aa/back.png` (Wojmir — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/wojmir_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/wojmir_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same young Slavic scribe Wojmir from the attached reference image, matching hair from behind, tunic, cross-body leather satchel strap and hip bag, belt, split tunic hem, trousers, boots, and exact proportions 1:1. Strict symmetrical A-POSE, EMPTY hands. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 5.6a `kurier_aa/front.png` (Kurier w Czerwonym Płaszczu — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/kurier_aa/front.png`
- **Załącz jako referencję:** `src/game/assets/portraits/portret_kurier.webp`
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D character turnaround concept art of the exact mysterious Slavic Royal Courier in the Red Cloak ("Kurier w Czerwonym Plaszczu") from the attached reference portrait (exact face, hood/crimson cloak, and leather dispatch gear). Strict FRONT ORTHOGRAPHIC VIEW, lean agile traveler standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY gloved hands, NO weapons). Weathered deep crimson hooded traveler's mantle/short cloak over dark oiled-leather riding jerkin (cloak ends above knees and stays open in front so legs are cleanly separated for 3D rigging), leather cross-belt with cylindrical sealed dispatch-tube case strapped at the hip, dark riding trousers, mud-dusted tall leather riding boots. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 5.6b `kurier_aa/back.png` (Kurier w Czerwonym Płaszczu — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/kurier_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/kurier_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same Slavic Courier in the Red Cloak from the attached reference image, matching the deep crimson hooded mantle ending above knees, dispatch tube case at hip, dark leather sleeves, riding trousers, mud-dusted tall boots, and exact proportions 1:1. Strict symmetrical A-POSE, EMPTY hands. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 5.7a `kowal_aa/front.png` (Kowal Zbych — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/kowal_aa/front.png`
- **Załącz jako referencję:** `src/game/assets/portraits/portret_kowal.webp`
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D character turnaround concept art of the exact burly Slavic village blacksmith Zbych from the attached reference portrait (exact soot-smudged bearded face, hair, muscular build, and outfit colors). Strict FRONT ORTHOGRAPHIC VIEW, broad-shouldered stocky blacksmith standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY soot-stained bare hands, ABSOLUTELY NO hammer, NO tongs, NO held items). Rolled-up coarse off-white linen shirt sleeves showing muscular forearms, heavy scorched dark-brown thick leather blacksmith's apron with brass buckles and tool loops ending above knees (legs cleanly separated below apron), heavy dark wool trousers, thick sturdy leather work boots. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 5.7b `kowal_aa/back.png` (Kowal Zbych — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/kowal_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/kowal_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same burly Slavic blacksmith Zbych from the attached reference image, matching hair from behind, coarse rolled-sleeve linen shirt, crossed leather apron straps tied at the back waist, heavy trousers, work boots, and stocky proportions 1:1. Strict symmetrical A-POSE, EMPTY hands, NO hammer. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 5.8a `karczmarz_aa/front.png` (Karczmarz Wrzosek — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/karczmarz_aa/front.png`
- **Załącz jako referencję:** `src/game/assets/portraits/portret_wrzosek.webp`
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D character turnaround concept art of the exact stout Slavic tavern innkeeper Wrzosek from the attached reference portrait (exact weathered friendly-but-shrewd bearded face, hair, vest, and colors). Strict FRONT ORTHOGRAPHIC VIEW, stocky stout middle-aged innkeeper standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY open hands, NO tankard, NO held items). Unbleached linen shirt with rolled sleeves, worn dark-brown wool waistcoat matching the portrait, stained beige-tan canvas innkeeper's waist apron ending above knees (legs clearly visible and separated below), thick leather belt with brass ring of cellar keys and coin pouch, sturdy dark wool trousers, worn leather shoes. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 5.8b `karczmarz_aa/back.png` (Karczmarz Wrzosek — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/karczmarz_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/karczmarz_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same stout Slavic innkeeper Wrzosek from the attached reference image, matching hair from behind, dark wool waistcoat, rolled linen sleeves, tied apron strings at back waist, belt with keys/pouch, trousers, shoes, and exact stout proportions 1:1. Strict symmetrical A-POSE, EMPTY hands. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 5.9a `corka_borka_aa/front.png` (Córka Borka — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/corka_borka_aa/front.png`
- **Załącz jako referencję:** `src/game/assets/portraits/portret_corka.webp`
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D character turnaround concept art of the exact young Slavic village girl ("Corka Borka") from the attached reference portrait (exact youthful face, braided hair/headscarf, and humble linen attire). Strict FRONT ORTHOGRAPHIC VIEW, petite young peasant girl standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY open hands, NO basket, NO held items). Muted homespun off-white linen blouse with embroidered Slavic trim, faded terracotta-brown wool pinafore dress and modest woven apron ending at mid-calf with slightly flared hem so both ankles and worn leather turnshoes are clearly separated for 3D rigging, small woven belt pouch. Grounded realistic Slavic village attire. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 5.9b `corka_borka_aa/back.png` (Córka Borka — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/corka_borka_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/corka_borka_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same young Slavic village girl from the attached reference image, matching braided hair/headscarf from behind, linen blouse, terracotta-brown pinafore dress, tied apron bow at back waist, shoes, and petite proportions 1:1. Strict symmetrical A-POSE, EMPTY hands. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

---

## PARTIA 6A — 6 Archetypów NPC Świata (12 grafik)

### 6.1a `straznik_aa/front.png` (Strażnik / Komendant Wszebor — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/straznik_aa/front.png`
- **Załącz jako referencję:** `src/game/assets/portraits/portret_wszebor.webp`
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D character turnaround concept art of the exact stern Slavic settlement guard commander Wszebor from the attached reference portrait (exact scarred bearded face, iron helm/collar, and muted guard colors). Strict FRONT ORTHOGRAPHIC VIEW, sturdy guard soldier standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY open hands, ABSOLUTELY NO weapons, NO spear, NO shield). Weathered iron-riveted brigandine and chainmail shoulders over padded dark-slate gambeson matching the portrait, heavy leather belt with buckle and pouch, split padded tassets above knees, dark wool trousers, rugged mid-calf leather soldier boots. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 6.1b `straznik_aa/back.png` (Strażnik / Komendant Wszebor — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/straznik_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/straznik_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same Slavic guard soldier from the attached reference image, matching head/helm from behind, chainmail shoulders, riveted brigandine back, belt, split padded tassets, trousers, boots, and exact proportions 1:1. Strict symmetrical A-POSE, EMPTY hands, NO weapons. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 6.2a `bandyta_aa/front.png` (Bandyta / Maruder / Kłusownik — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/bandyta_aa/front.png`
- **Załącz jako referencję:** *(brak — użyj stylu `hero_ostrze_sword/front.png`)*
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D character turnaround concept art of a gritty medieval Slavic highway bandit / marauder. Strict FRONT ORTHOGRAPHIC VIEW, wiry dangerous outlaw standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY open hands, ABSOLUTELY NO weapons, NO axe, NO bow). Dark charcoal hooded cowl pulled over head with a frayed grey scarf partially veiling the lower jaw, patched worn peat-brown leather jerkin over ragged quilted sleeves, mismatched leather shoulder guard on one side, cluttered utility belt with pouches and rope coil, split tattered tunic hem above knees, patched dark trousers, muddy wrapped leather boots. Grounded Witcher 3 / Wartales dark-fantasy realism. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 6.2b `bandyta_aa/back.png` (Bandyta / Maruder / Kłusownik — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/bandyta_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/bandyta_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same Slavic bandit marauder from the attached reference image, matching the dark hooded cowl from behind, patched brown leather jerkin, mismatched shoulder guard, belt pouches and rope coil, split hem, trousers, muddy wrapped boots, and exact proportions 1:1. Strict symmetrical A-POSE, EMPTY hands, NO weapons. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 6.3a `kupiec_aa/front.png` (Kupiec Ostromir / Kwatermistrz — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/kupiec_aa/front.png`
- **Załącz jako referencję:** `src/game/assets/portraits/portret_ostromir.webp`
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D character turnaround concept art of the exact wealthy medieval Slavic traveling merchant Ostromir from the attached reference portrait (exact shrewd bearded face, fur-rimmed cap/hat, rich dark wool caftan colors). Strict FRONT ORTHOGRAPHIC VIEW, slightly stout merchant standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY open hands, NO staff, NO held items). Richly trimmed muted burgundy-brown and dark-olive wool Slavic caftan with fur-edged collar and cuffs matching the portrait (split cleanly in front ending at knees so legs are separated), wide ornate leather belt with heavy brass buckle, plump coin purse, and ledger pouch, dark wool trousers, fine cuffed brown leather boots. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 6.3b `kupiec_aa/back.png` (Kupiec Ostromir / Kwatermistrz — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/kupiec_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/kupiec_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same Slavic traveling merchant Ostromir from the attached reference image, matching fur-rimmed cap from behind, fur-trimmed wool caftan, ornate belt with coin purse, split knee-length hem, trousers, cuffed boots, and exact proportions 1:1. Strict symmetrical A-POSE, EMPTY hands. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 6.4a `kobieta_wies_aa/front.png` (Żona Borka / Zielarka / Wieśniaczka — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/kobieta_wies_aa/front.png`
- **Załącz jako referencję:** `src/game/assets/portraits/portret_zona_borka.webp`
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D character turnaround concept art of the exact weathered Slavic village woman ("Zona Borka") from the attached reference portrait (exact face, tied linen headscarf/chusta, wool shawl, and earthy peasant colors). Strict FRONT ORTHOGRAPHIC VIEW, realistic middle-aged village woman standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY open hands, NO basket, NO herbs held). Tied off-white linen headscarf, muted umber wool shawl pinned at chest over coarse unbleached linen blouse, weathered dark-olive wool skirt with practical canvas apron ending at mid-calf so both ankles and sturdy low leather village shoes are clearly separated for 3D rigging. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 6.4b `kobieta_wies_aa/back.png` (Żona Borka / Zielarka / Wieśniaczka — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/kobieta_wies_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/kobieta_wies_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same Slavic village woman from the attached reference image, matching tied linen headscarf from behind, umber wool shawl, linen sleeves, tied apron strings at back waist, mid-calf dark-olive skirt, shoes, and exact proportions 1:1. Strict symmetrical A-POSE, EMPTY hands. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 6.5a `wiesniak_aa/front.png` (Wieśniak / Osadnik / Pielgrzym / Górnik — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/wiesniak_aa/front.png`
- **Załącz jako referencję:** `src/game/assets/portraits/portret_pielgrzym.webp`
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D character turnaround concept art of the exact weathered Slavic peasant / settler / pilgrim from the attached reference portrait (exact bearded worn face, hair, and humble homespun palette). Strict FRONT ORTHOGRAPHIC VIEW, rugged commoner standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY open hands, NO staff, NO pickaxe, NO held items). Coarse off-white homespun Slavic koszula tunic, worn patched brown sheepskin/wool vest matching the portrait, simple rope-and-leather belt with small pouch, knee-length split tunic hem, baggy dark-grey wool trousers, mud-worn leather leg-wraps and peasant turnshoes. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 6.5b `wiesniak_aa/back.png` (Wieśniak / Osadnik / Pielgrzym / Górnik — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/wiesniak_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/wiesniak_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same Slavic peasant/settler from the attached reference image, matching hair from behind, patched brown vest, coarse linen tunic sleeves, belt pouch, trousers, wrapped leather peasant shoes, and exact proportions 1:1. Strict symmetrical A-POSE, EMPTY hands. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 6.6a `zwiadowca_aa/front.png` (Zwiadowca / Leśniczy / Wędrowiec — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/zwiadowca_aa/front.png`
- **Załącz jako referencję:** `src/game/assets/portraits/portret_zwiadowcy.webp`
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D character turnaround concept art of the exact rugged Slavic forest scout / ranger ("Zwiadowca / Lesniczy") from the attached reference portrait (exact face, forest hood/collar, and muted moss-green & bark-brown palette). Strict FRONT ORTHOGRAPHIC VIEW, lean agile ranger standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY open hands, ABSOLUTELY NO bow, NO arrows in hands, NO weapons). Weathered moss-green hooded short forest mantle over oiled dark-brown leather scout jerkin (short mantle ends at hips so legs are cleanly separated), leather forearm archer-bracer, cross-belt with small field pouches, dark forest-brown trousers, sturdy laced hunting boots. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 6.6b `zwiadowca_aa/back.png` (Zwiadowca / Leśniczy / Wędrowiec — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/zwiadowca_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/zwiadowca_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same Slavic forest scout from the attached reference image, matching the moss-green hooded short mantle from behind, oiled leather jerkin, cross-belt, bracer, trousers, laced hunting boots, and exact proportions 1:1. Strict symmetrical A-POSE, EMPTY hands, NO weapons. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

---

## PARTIA 6B — 2 Dodatkowe Bronie + 4 Hero Props 3D (10 grafik)

### 6.6c `weapon_hammer_smith/front.png` (Młot Kowalski Zbycha)
- **Zapisz jako:** `docs/assets-3d/concepts/weapon_hammer_smith/front.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/weapon_axe_slavic/front.png` *(wzorzec stylu)*
- **Prompt:**
```text
Generate ONE 1:1 image: 3D prop concept art of a single heavy medieval Slavic blacksmith's forging hammer ("mlot kowalski"), vertical strict FRONT ORTHOGRAPHIC VIEW centered in a 1:1 square, heavy iron hammerhead at the top, wooden handle at the bottom, generous white margin on all sides. Hand-forged soot-darkened iron block head with cross-peen back and battered striking face, thick charred ash-wood handle with worn leather grip wrap and iron ferrule. Grounded Witcher 3 / Diablo II Resurrected lookdev. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 6.6d `weapon_bow_hunter/front.png` (Słowiański Łuk Myśliwski)
- **Zapisz jako:** `docs/assets-3d/concepts/weapon_bow_hunter/front.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/weapon_spear_aiel/front.png` *(wzorzec stylu)*
- **Prompt:**
```text
Generate ONE 1:1 image: 3D weapon prop concept art of a single grounded early-medieval Slavic recurve hunting bow ("luk mysliwski"), vertical strict FRONT ORTHOGRAPHIC VIEW centered in a 1:1 square, bow curved gracefully facing right with taut braided hemp bowstring on the left, full bow visible with generous white margin on all sides. Weathered dark yew/ash wood limbs with horn tips, sinew backing bands, worn brown leather central grip wrap, chunky enough to read clearly at isometric 3D game scale. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 6.7a `prop_oltarz_runiczny/front.png` (Ołtarz Gwiezdnego Żelaza — przód)
- **Zapisz jako:** `docs/assets-3d/concepts/prop_oltarz_runiczny/front.png`
- **Załącz jako referencję:** *(brak)*
- **Prompt:**
```text
Generate ONE 1:1 image: 3D Hero Prop concept art of an ancient dark Slavic pagan shrine altar of Star-Iron ("Oltarz Gwiezdnego Zelaza"), strict FRONT ORTHOGRAPHIC VIEW centered with generous white margin. Weathered mossy granite monolith pedestal carved with grim four-faced Slavic Svetovid-style relief faces and archaic geometric runes, topped with a jagged embedded chunk of dark black meteorite star-iron with faint cold-cyan hairline veins, dried offerings and melted tallow wax stubs on the stone ledge. Grounded Witcher 3 / Pillars of Eternity dark-fantasy realism. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 6.7b `prop_oltarz_runiczny/back.png` (Ołtarz Gwiezdnego Żelaza — tył)
- **Zapisz jako:** `docs/assets-3d/concepts/prop_oltarz_runiczny/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/prop_oltarz_runiczny/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same ancient Slavic Star-Iron shrine altar from the attached reference image, matching the mossy carved granite monolith, archaic geometric rune carvings on the back face, embedded black meteorite star-iron crown, and exact silhouette/proportions 1:1. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 6.8a `prop_brama_szlaku/front.png` (Brama / Słup Graniczny Szlaku — przód)
- **Zapisz jako:** `docs/assets-3d/concepts/prop_brama_szlaku/front.png`
- **Załącz jako referencję:** *(brak)*
- **Prompt:**
```text
Generate ONE 1:1 image: 3D Hero Prop concept art of a monumental weathered medieval Slavic wooden trail gate / boundary archway ("Brama Szlaku"), strict FRONT ORTHOGRAPHIC VIEW centered with generous white margin. Two massive rough-hewn dark oak upright posts bound with rusted iron bands, topped by a heavy carved crossbeam with notched Slavic timber joints, small pitched wooden shingle rooflet over the beam, and an unlit rusted iron lantern bracket hanging from one corner. Grounded Witcher 3 / Diablo II Resurrected realism. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 6.8b `prop_brama_szlaku/back.png` (Brama / Słup Graniczny Szlaku — tył)
- **Zapisz jako:** `docs/assets-3d/concepts/prop_brama_szlaku/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/prop_brama_szlaku/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same medieval Slavic wooden trail gate archway from the attached reference image, matching the heavy dark oak posts, rusted iron bands, carved crossbeam, shingle rooflet, lantern bracket, and exact proportions 1:1. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 6.9a `prop_manekin_treningowy/front.png` (Manekin Treningowy Szkoły Ostrzy — przód)
- **Zapisz jako:** `docs/assets-3d/concepts/prop_manekin_treningowy/front.png`
- **Załącz jako referencję:** *(brak)*
- **Prompt:**
```text
Generate ONE 1:1 image: 3D Hero Prop concept art of a battered medieval sword-school combat training dummy ("Manekin Treningowy Szkoly Ostrzy"), strict FRONT ORTHOGRAPHIC VIEW centered with generous white margin. Sturdy dark oak cross-post planted into a heavy timber cross-base, torso stuffed with coarse burlap sacking bound tightly with hemp rope and scarred by dozens of sword slashes, a dented rusted iron pot-helm perched on the top post, and a worn wooden crossbar arm wrapped in leather padding. Grounded Witcher 3 / Wartales realism. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 6.9b `prop_manekin_treningowy/back.png` (Manekin Treningowy Szkoły Ostrzy — tył)
- **Zapisz jako:** `docs/assets-3d/concepts/prop_manekin_treningowy/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/prop_manekin_treningowy/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same sword-school combat training dummy from the attached reference image, matching the oak post, timber base, rope-bound burlap torso with slash marks, dented iron pot-helm from behind, padded wooden crossbar arms, and exact proportions 1:1. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 6.10a `prop_woz_kupiecki/front.png` (Wóz Kupiecki — 3/4 przód)
- **Zapisz jako:** `docs/assets-3d/concepts/prop_woz_kupiecki/front.png`
- **Załącz jako referencję:** *(brak)*
- **Prompt:**
```text
Generate ONE 1:1 image: 3D Hero Prop concept art of a grounded medieval Slavic traveling merchant's covered wooden wagon ("Woz Kupiecki"), strict 3/4 FRONT-RIGHT VIEW showing full wagon length centered with generous white margin. Heavy mud-splattered dark oak chassis, four spoked iron-rimmed wooden wheels flat on an invisible ground plane, weathered patched off-white canvas canopy stretched over curved wooden ribs, wooden supply barrels and burlap sacks visible inside the front opening, empty wooden shafts at the front (NO horses). Grounded Witcher 3 / Pillars of Eternity realism. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 6.10b `prop_woz_kupiecki/back.png` (Wóz Kupiecki — tył)
- **Zapisz jako:** `docs/assets-3d/concepts/prop_woz_kupiecki/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/prop_woz_kupiecki/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same medieval Slavic merchant's covered wooden wagon from the attached reference image (camera directly behind the rear tailgate), matching the patched off-white canvas canopy arch, dark oak tailgate plank, iron-rimmed spoked rear wheels, lashed cargo barrels/sacks peeking from the rear opening, and exact proportions 1:1. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```
