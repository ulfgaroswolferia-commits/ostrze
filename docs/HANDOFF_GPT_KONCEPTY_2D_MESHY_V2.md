# Handoff V2 dla GPT (ChatGPT / GPT Image) — Partia 7: Różnorodność Świata & Brakujący Portretowi NPC (22 grafiki)

Dokument zawiera **22 brakujące koncepty 2D** (10 postaci × `front.png`/`back.png` + 2 bronie/narzędzia `front.png`), wyłonione w audycie wszystkich 102 aktorów z map Prologu, Aktu I i Aktu II. Zapewniają brak efektu „klonów” w hubach (Brzezina, Wilczy Bród, Osada Głuszec) i w zasadzkach.

> **Poprzednie Partie 1–6 (44 modele · 82 grafiki PNG) są w 100% gotowe i zacommitowane.**

---

## 0. Jak pracować z GPT krok po kroku

1. Otwórz nowy wątek w ChatGPT (GPT Image) i wklej w 1. wiadomości **Prompt startowy** poniżej.
2. Załącz w 1. wiadomości **1 wzorzec stylu**: `docs/assets-3d/concepts/hero_ostrze_sword/front.png`.
3. Generuj **po 1 obrazku na wiadomość** (`1024×1024`, kwadrat `1:1`).
4. **Referencje obowiązkowe:**
   - Przy **`front.png` dla 7.1, 7.2, 7.3** załącz wskazany portret olejny z `src/game/assets/portraits/*.webp`.
   - Przy każdym **`back.png`** załącz wygenerowany przed chwilą **`front.png`** tej samej postaci!
5. Zapisuj pliki dokładnie w podanych ścieżkach `docs/assets-3d/concepts/<modelId>/front.png` i `back.png`.

### Prompt startowy do wklejenia w 1. wiadomości czatu GPT

```text
You are a senior 3D character & prop concept artist for a dark grounded Slavic fantasy isometric CRPG ("Ostrze" — visual target: Pillars of Eternity / Diablo II: Resurrected / Witcher 3).

I will ask you to generate 2D turnaround concept arts ONE BY ONE for a Meshy.ai Multi-Image-to-3D pipeline. Always follow these strict rules on EVERY image:
1. Format: 1:1 square (1024x1024), full subject centered with generous white margin on all sides (never cropped).
2. Background & Lighting: Pure solid flat #FFFFFF white background, ZERO ground shadow, ZERO floor/grass/pedestal, even neutral flat studio lighting.
3. Humanoids (front & back): Strict FRONT ORTHOGRAPHIC or DIRECT REAR ORTHOGRAPHIC view, symmetrical A-POSE (arms angled ~40 degrees from torso, EMPTY open relaxed hands, ABSOLUTELY NO weapons, NO shields, NO held items, NO weapons on back). Short/split tunics above knees (or mid-calf flared skirts with clearly separated ankles/shoes) so legs are cleanly separated for 3D rigging.
4. Material & Palette: Matte weathered wool, oiled leather, patinated steel, muted earthy dark-Slavic palette (peat brown, umber, charcoal, ash grey, tarnished iron, muted ochre/crimson accents). Slightly heroic chunky isometric proportions. Zero anime, zero cartoon black outlines, zero glossy plastic CGI.
5. Consistency: Match the style of the attached reference image. Whenever I attach a portrait, preserve the exact face, hair, beard, outfit, and colors. Whenever I attach a `front.png` for a `back.png`, match every garment, strap, color, and proportion 1:1.

Reply "READY" and wait for Asset #1.
```

---

## PARTIA 7A — 3 Brakujący Portretowi NPC (stoją obok innych w tych samych hubach — 6 grafik)

### 7.1a `radogost_aa/front.png` (Instruktor Radogost — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/radogost_aa/front.png`
- **Załącz jako referencję:** `src/game/assets/portraits/portret_instruktor.webp`
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D character turnaround concept art of the exact stern Slavic combat instructor Radogost from the attached reference portrait (exact scarred veteran face, short grey-streaked hair/beard, and practical drill-master attire). Strict FRONT ORTHOGRAPHIC VIEW, muscular broad-shouldered veteran standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY open hands, ABSOLUTELY NO weapons, NO training sword, NO shield). Thick dark-olive and worn brown quilted padded gambeson with reinforced boiled-leather shoulder pads and bracers (distinctly more practical and martial than Master Gnieworad's furred coat — NO fur mantle), heavy instructor belt with iron buckle and leather pouch, split padded gambeson skirt ending above knees, dark wool trousers, laced brown leather training boots. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 7.1b `radogost_aa/back.png` (Instruktor Radogost — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/radogost_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/radogost_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same Slavic combat instructor Radogost from the attached reference image, matching short hair from behind, boiled-leather shoulder pads, quilted gambeson back, bracers, belt pouch, split skirt, trousers, laced boots, and broad proportions 1:1. Strict symmetrical A-POSE, EMPTY hands, NO weapons. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 7.2a `szkarad_aa/front.png` (Rusznikarz Szkarad — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/szkarad_aa/front.png`
- **Załącz jako referencję:** `src/game/assets/portraits/portret_szkarad.webp`
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D character turnaround concept art of the exact eccentric Slavic gunsmith & armorer Szkarad from the attached reference portrait (exact weathered face, hair/beard, soot smudges, and artisan outfit colors). Strict FRONT ORTHOGRAPHIC VIEW, lean wiry craftsman standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY soot-stained gloved hands, ABSOLUTELY NO musket, NO pistol, NO tools held in hands). Heavy dark-brown oiled leather gunsmith's workshop vest and short half-apron over charcoal wool shirt with rolled sleeves, diagonal leather bandolier strap with tiny brass powder-horn flask and tool pouches at the hip (empty hands), sturdy work trousers, worn buckled artisan boots. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 7.2b `szkarad_aa/back.png` (Rusznikarz Szkarad — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/szkarad_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/szkarad_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same Slavic gunsmith Szkarad from the attached reference image, matching hair from behind, dark leather workshop vest, diagonal bandolier strap, hip powder-horn and pouches, tied apron strings, work trousers, buckled boots, and exact proportions 1:1. Strict symmetrical A-POSE, EMPTY hands, NO weapons. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 7.3a `dobrogost_aa/front.png` (Kwatermistrz Dobrogost — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/dobrogost_aa/front.png`
- **Załącz jako referencję:** `src/game/assets/portraits/portret_kwatermistrz.webp`
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D character turnaround concept art of the exact older Slavic school quartermaster Dobrogost from the attached reference portrait (exact seasoned face, grey hair/beard, and practical steward attire). Strict FRONT ORTHOGRAPHIC VIEW, sturdy older steward standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY open hands, NO ledger or keys held in hands). Practical muted slate-grey and peat-brown wool quartermaster's tunic with worn leather shoulder reinforcement and brass buttons (distinctly humbler than merchant Ostromir — NO fur hat), wide leather steward's belt with iron key ring and supply satchel at the hip, split tunic hem ending above knees, dark trousers, solid leather boots. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 7.3b `dobrogost_aa/back.png` (Kwatermistrz Dobrogost — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/dobrogost_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/dobrogost_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same Slavic quartermaster Dobrogost from the attached reference image, matching grey hair from behind, slate-grey wool tunic, leather shoulder reinforcement, belt with key ring and hip satchel, split hem, trousers, boots, and exact proportions 1:1. Strict symmetrical A-POSE, EMPTY hands. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

---

## PARTIA 7B — 5 Wariantów Tłumów & Wrogów (10 grafik)

### 7.4a `wiesniak_mlody_aa/front.png` (Młody Wieśniak / Parobek / Pomocnik — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/wiesniak_mlody_aa/front.png`
- **Załącz jako referencję:** *(brak — styl z promptu startowego)*
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D character turnaround concept art of a young clean-shaven medieval Slavic village farmhand / helper ("mlody wiesniak / parobek", early 20s — clearly distinct silhouette from older bearded peasants). Strict FRONT ORTHOGRAPHIC VIEW, lean agile young man standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY bare hands, NO tools, NO weapons). Tousled light-brown hair (bareheaded, NO hat, clean-shaven youthful face), loose rolled-sleeve unbleached flax-linen Slavic koszula tunic with simple red woven collar trim, sleeveless faded ochre-brown rough wool vest, braided hemp rope belt with tiny leather pouch, patched dark-brown linen trousers, simple wrapped ankle-high peasant leather shoes. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 7.4b `wiesniak_mlody_aa/back.png` (Młody Wieśniak / Parobek / Pomocnik — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/wiesniak_mlody_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/wiesniak_mlody_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same young Slavic village farmhand from the attached reference image, matching tousled light-brown hair from behind, ochre-brown wool vest, rolled linen sleeves, rope belt with pouch, patched trousers, low wrapped peasant shoes, and lean proportions 1:1. Strict symmetrical A-POSE, EMPTY hands. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 7.5a `gornik_drwal_aa/front.png` (Górnik / Drwal / Młynarz — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/gornik_drwal_aa/front.png`
- **Załącz jako referencję:** *(brak)*
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D character turnaround concept art of a burly medieval Slavic woodsman / miner / miller laborer ("gornik / drwal / mlynarz"). Strict FRONT ORTHOGRAPHIC VIEW, stocky muscular working man standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY rough calloused hands, ABSOLUTELY NO pickaxe, NO axe, NO held items). Thick dark-brown felt skullcap/worker's cap, weathered face with thick bushy mustache and short rough beard, dusty coarse dark-grey homespun work shirt with rolled sleeves, heavy patched brown leather work jerkin with broad waist support belt and leather tool loops, rugged mud-dusted work trousers tucked into thick heavy calf-high laced leather work boots. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 7.5b `gornik_drwal_aa/back.png` (Górnik / Drwal / Młynarz — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/gornik_drwal_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/gornik_drwal_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same burly Slavic woodsman/miner from the attached reference image, matching dark-brown felt cap from behind, patched brown leather work jerkin, broad belt with tool loops, rolled grey sleeves, dusty work trousers, heavy laced boots, and stocky proportions 1:1. Strict symmetrical A-POSE, EMPTY hands, NO tools. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 7.6a `kramarz_aa/front.png` (Kramarz Wędrowny / Furman — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/kramarz_aa/front.png`
- **Załącz jako referencję:** *(brak)*
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D character turnaround concept art of a humble medieval Slavic wandering peddler / wagon driver ("kramarz wedrowny / furman" — distinctly humbler and more road-worn than wealthy merchant Ostromir). Strict FRONT ORTHOGRAPHIC VIEW, medium-build weathered traveler standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY open hands, NO staff, NO goods held in hands). Worn broad-brimmed drooping dark-felt traveler's hat, shrewd weathered face with short trimmed beard, travel-stained muted mustard-brown and charcoal wool coat ending above knees (split in front), wide leather peddler's harness across chest with rolled canvas pack strapped neatly on his back and small leather pouches at the waist, patched riding trousers, muddy mid-calf travel boots. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 7.6b `kramarz_aa/back.png` (Kramarz Wędrowny / Furman — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/kramarz_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/kramarz_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same Slavic wandering peddler from the attached reference image, matching dark-felt broad-brimmed hat from behind, compact weathered canvas traveler's backpack with rolled blanket strapped to his upper back, muted mustard-brown coat hem ending above knees, waist pouches, riding trousers, muddy boots, and exact proportions 1:1. Strict symmetrical A-POSE, EMPTY hands. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 7.7a `zielarka_aa/front.png` (Zielarka / Znachorka / Siostra Halina — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/zielarka_aa/front.png`
- **Załącz jako referencję:** *(brak)*
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D character turnaround concept art of a mysterious medieval Slavic herbalist / wise-woman ("zielarka / znachorka" — grounded Witcher 3 folklore, clearly distinct from ordinary village housewives). Strict FRONT ORTHOGRAPHIC VIEW, slender poised woman standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY open hands, NO herbs or basket held in hands). Weathered dark moss-green hooded wool mantle draped over shoulders (hood resting loosely over dark braided hair), layered muted charcoal-brown linen tunic and woven belt hung with small dried herb bundles, leather medicine pouch, and corked glass vials, split practical dark wool skirt ending at mid-calf so both ankles and laced mud-dusted leather forest boots are cleanly separated for 3D rigging. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 7.7b `zielarka_aa/back.png` (Zielarka / Znachorka / Siostra Halina — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/zielarka_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/zielarka_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same Slavic herbalist wise-woman from the attached reference image, matching dark moss-green hooded mantle from behind, belt with herb bundles and medicine pouch, mid-calf dark wool skirt, laced forest boots, and exact proportions 1:1. Strict symmetrical A-POSE, EMPTY hands. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 7.8a `bandyta_lucznik_aa/front.png` (Bandyta Łucznik / Kłusownik — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/bandyta_lucznik_aa/front.png`
- **Załącz jako referencję:** *(brak)*
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D character turnaround concept art of a lean medieval Slavic forest poacher / bandit archer ("klusownik / bandyta lucznik" — distinctly lighter and sleeker than the hooded melee bandit). Strict FRONT ORTHOGRAPHIC VIEW, agile sinewy outlaw standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY hands with leather shooting tab on right fingers, ABSOLUTELY NO bow, NO arrow held in hands). Weathered dark-brown leather archer's cap/coif, sharp unshaven face, worn dark-olive boiled leather scout cuirass over ragged dark-grey linen sleeves, thick leather archer's forearm bracer on left arm, worn leather arrow quiver strapped diagonally on the back (visible slightly behind right shoulder), utility belt with skinning-knife sheath and pouch, fitted dark hunting trousers, high laced woodland boots. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 7.8b `bandyta_lucznik_aa/back.png` (Bandyta Łucznik / Kłusownik — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/bandyta_lucznik_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/bandyta_lucznik_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same Slavic poacher/bandit archer from the attached reference image, matching dark-brown leather cap from behind, diagonal leather quiver filled with dark-fletched arrows strapped across the back, dark-olive leather cuirass, left forearm bracer, belt with knife sheath, hunting trousers, laced boots, and lean proportions 1:1. Strict symmetrical A-POSE, EMPTY hands, NO bow. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

---

## PARTIA 7C — 2 Wyróżniające się Role Aktu II (4 grafiki)

### 7.9a `soltys_aa/front.png` (Sołtys / Starosta Głuszca — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/soltys_aa/front.png`
- **Załącz jako referencję:** *(brak)*
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D character turnaround concept art of a dignified older medieval Slavic village elder / alderman ("Soltys / Starosta Gluszca"). Strict FRONT ORTHOGRAPHIC VIEW, solid imposing older man in his late 50s standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY open hands, NO staff, NO scroll held in hands). Silver-grey shoulder-length hair and full neatly kept beard, weathered authoritative face, long muted dark-indigo and charcoal wool Slavic zhupan/caftan with woven bronze-ochre geometric Slavic border trim and dark sheepskin collar (split cleanly in front from waist down ending at knees so legs are clearly separated), wide embossed leather belt with brass medallion clasp and seal pouch, dark wool trousers, polished weathered brown riding boots. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 7.9b `soltys_aa/back.png` (Sołtys / Starosta Głuszca — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/soltys_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/soltys_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same Slavic village elder / alderman from the attached reference image, matching silver-grey hair from behind, sheepskin collar, dark-indigo wool caftan with bronze-ochre border trim, embossed belt with seal pouch, split knee-length hem, trousers, riding boots, and exact proportions 1:1. Strict symmetrical A-POSE, EMPTY hands. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 7.10a `maruder_ciezki_aa/front.png` (Ciężki Maruder / Najemnik / Zbir — przód A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/maruder_ciezki_aa/front.png`
- **Załącz jako referencję:** *(brak)*
- **Prompt:**
```text
Generate ONE 1:1 image: Full-body 3D character turnaround concept art of a heavily armored medieval Slavic veteran marauder / mercenary ("ciezki maruder / najemnik" — clearly tougher than ragged road bandits, slightly lighter than Boss Herszt). Strict FRONT ORTHOGRAPHIC VIEW, broad muscular sellsword standing straight in a symmetrical A-POSE (arms angled 40 degrees away from torso, EMPTY heavy leather-and-iron gauntleted hands, ABSOLUTELY NO weapons, NO axe, NO shield). Dented dark-iron kettle helmet (kapalin) or simple nasal skullcap worn over a dirty chainmail coif leaving grim scarred lower face visible, battered rusted chainmail hauberk under a dark patched leather brigandine vest, mismatched iron-plate shoulder guard on left shoulder, heavy scarred belt with iron buckle and pouch, split mail-and-leather skirt ending above knees, dark padded trousers, heavy iron-studded boots. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 7.10b `maruder_ciezki_aa/back.png` (Ciężki Maruder / Najemnik / Zbir — tył A-pose)
- **Zapisz jako:** `docs/assets-3d/concepts/maruder_ciezki_aa/back.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/maruder_ciezki_aa/front.png`
- **Prompt:**
```text
Generate ONE 1:1 image: STRICT DIRECT REAR ORTHOGRAPHIC BACK VIEW of the exact same heavily armored Slavic marauder/mercenary from the attached reference image, matching dented iron helmet and chainmail coif from behind, battered chainmail sleeves, dark leather brigandine back, single iron shoulder guard on left shoulder (viewer's left), heavy belt with pouch, split lower skirt, trousers, studded boots, and muscular proportions 1:1. Strict symmetrical A-POSE, EMPTY hands, NO weapons. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

---

## PARTIA 7D — 2 Brakujące Bronie / Narzędzia (2 grafiki)

### 7.11 `weapon_club_bandit/front.png` (Okuta Pałka / Maczuga Rozbójnika)
- **Zapisz jako:** `docs/assets-3d/concepts/weapon_club_bandit/front.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/weapon_axe_slavic/front.png` *(wzorzec stylu)*
- **Prompt:**
```text
Generate ONE 1:1 image: 3D weapon prop concept art of a single brutal medieval Slavic bandit's iron-banded wooden war club / cudgel ("okuta palka / maczuga"), vertical strict FRONT ORTHOGRAPHIC VIEW centered in a 1:1 square, heavy iron-studded knotted oak club head at the top, leather-wrapped grip at the bottom, generous white margin on all sides. Gnarled weathered dark oak wood reinforced with two hammered rusted iron bands and thick blunt iron studs, frayed rawhide grip wrapping. Grounded Witcher 3 / Diablo II Resurrected lookdev, chunky readable silhouette. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```

### 7.12 `weapon_pickaxe_miner/front.png` (Kilof Górniczy)
- **Zapisz jako:** `docs/assets-3d/concepts/weapon_pickaxe_miner/front.png`
- **Załącz jako referencję:** `docs/assets-3d/concepts/weapon_axe_slavic/front.png` *(wzorzec stylu)*
- **Prompt:**
```text
Generate ONE 1:1 image: 3D prop concept art of a single heavy medieval Slavic iron mining pickaxe ("kilof gorniczy"), vertical strict FRONT ORTHOGRAPHIC VIEW centered in a 1:1 square, curved double-ended forged iron pick head at the top, long weathered wooden handle at the bottom, generous white margin on all sides. Soot-darkened hand-forged iron pick head with pointed spike on one side and flat chisel on the other, battered ash-wood haft wrapped with worn leather cord near the socket and grip. Grounded Witcher 3 / Pillars of Eternity lookdev, chunky readable silhouette. Even neutral flat studio lighting, ZERO ground shadow, pure solid flat #FFFFFF white background.
```
