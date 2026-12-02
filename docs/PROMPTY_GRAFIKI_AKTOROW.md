# Lista grafik do wygenerowania i gotowe prompty — Ostrze 2.5D (Etap D + Etap E)

Łącznie do wygenerowania zostało **38 pojedynczych grafik** (26 z Etapu D + 12 z Etapu E; `wilk_back`, `pies_back`, `dzik_back` są już ✅ wypalone i wdrożone!).  
Wszystkie matchery i auto-loader `import.meta.glob` w `src/game/assets/painterlyActors.ts` są już w 100% gotowe — po wrzuceniu wypalonych plików `.webp` gra podłączy je automatycznie.

---

## 1. Gdzie zapisać grafiki i jak je wypalić

### A. Surowe grafiki z zewnętrznego generatora (PNG / JPG, `1024×1024`)
Zapisuj surowe obrazy w tymczasowym folderze roboczym (poza `src/`), nazywając pliki dokładnie wg klucza z tabeli:
```text
C:\Users\jgorski\Projekty\ostrze\tmp\raw-actors\<klucz>_front.png
C:\Users\jgorski\Projekty\ostrze\tmp\raw-actors\<klucz>_back.png
```
*(Przykład: `wilk_back.png`, `zmija_front.png`, `zmija_back.png`, `kurier_front.png`)*

### B. Docelowe wypalone sprite'y w grze (WebP `256×256`, przezroczyste tło)
```text
C:\Users\jgorski\Projekty\ostrze\src\game\assets\actors\<klucz>_front.webp
C:\Users\jgorski\Projekty\ostrze\src\game\assets\actors\<klucz>_back.webp
```

### C. Wypalanie do WebP (PowerShell w katalogu projektu)
Pojedynczy plik:
```powershell
node scripts/bake-assets-webp.mjs --input "tmp/raw-actors/wilk_back.png" --out "src/game/assets/actors/wilk_back.webp" --size 256 --quality 0.88
```

Wsadowe wypalenie wszystkich plików z `tmp/raw-actors/` naraz:
```powershell
Get-ChildItem "tmp\raw-actors" -Include *.png,*.jpg,*.jpeg -File | ForEach-Object {
  $out = "src/game/assets/actors/$($_.BaseName).webp"
  node scripts/bake-assets-webp.mjs --input $_.FullName --out $out --size 256 --quality 0.88
}
```

---

## 2. Biblia stylu projektu (Ostrze Style Bible) — pełna spójność z gotowymi grafikami

Wszystkie prompty poniżej są oparte na realnym stylu wizualnym gotowych grafik w projekcie (sprawdzonych na `bohater_miecz_front.webp`, `bohater_wlocznia_front.webp`, `bohater_luk_front.webp`, `wilk_front.webp`, `pies_front.webp`, `dzik_front.webp`).

### Wzorcowe pliki stylu (Style Reference — warto dołączać w generatorze!)
Jeśli Twój generator obsługuje **Style Reference** (np. Midjourney `--sref`, GPT Image / ChatGPT, Gemini/Imagen, Leonardo, Flux Redux), dołączaj jeden z gotowych plików jako wzorzec stylu (obok ewentualnego portretu/frontu postaci):
- **Dla wszystkich ludzi / NPC:** `src/game/assets/actors/bohater_miecz_front.webp`
- **Dla wszystkich bestii i potworów:** `src/game/assets/actors/wilk_front.webp`

### Cechy DNA stylu „Ostrza” (zaszyte w promptach)
- **Technika:** ręcznie malowana grafika 2D CRPG (cyfrowy olej/gwasz jak *Pillars of Eternity* / *Wartales* / *Wiedźmin 3* concept art) — wyraźna faktura pikowanej skóry, wełny, futra i matowej stali; **zero 3D CGI/plastiku, zero kreskówkowego konturu, zero anime/chibi**.
- **Paleta barw:** zgaszona, ziemista paleta słowiańskiego dark-fantasy — torfowy brąz, oliwkowa umbra, popielata szarość, węgiel, przybrudzony len i chłodna matowa stal; nasycony kolor pojawia się wyłącznie jako pojedynczy akcent (np. karmazynowy płaszcz Kuriera, chłodny cyjan/szmaragd w głębi Błędnika i Upiora).
- **Oświetlenie:** miękkie, równomierne światło kierunkowe z góry i lekko z przodu-lewej (bez ostrych kolorowych refleksów neonowych), z głębokim światłocieniem (*ambient occlusion*) w fałdach ubrania i sierści.
- **Kamera i kadr:** podniesiony kąt izometryczny 2.5D (~25–35° nad horyzontem), proporcje w pełni realistyczne (ok. 7.5 głowy dla dorosłego człowieka), cała sylwetka zajmuje **80–86% wysokości kadru 1:1 (`1024×1024`)**, wycentrowana, zwrócona **w prawo** (`defaultFacing: 'right'`).
  - `_front`: ujęcie **3/4 przód** (twarz/pysk i pierś skierowane w prawo-dół ekranu).
  - `_back`: ujęcie **3/4 tył** (plecy/zad skierowane do kamery, głowa i kierunek marszu w prawo-górę ekranu).
- **Tło i cień:** absolutnie czyste, jednolite białe tło `#FFFFFF`, **BEZ cienia na ziemi**, bez podstawki, bez trawy i bez białej mgiełki na krawędziach (zapewnia czysty key-out w `bake-assets-webp.mjs`).
- **Referencje spójności:**
  - Dla każdego **`_back`** zawsze podaj jako obraz referencyjny gotowy plik **`<klucz>_front.webp`** z `src/game/assets/actors/`.
  - Dla NPC z portretem olejnym podaj przy **`_front`** jako obraz referencyjny wskazany plik z `src/game/assets/portraits/` (z dopiskiem: *„zachowaj twarz, strój i kolorystykę z portretu, ale narysuj w stylu pełnopostaciowego sprite'a 2.5D z `bohater_miecz_front.webp` na białym tle `#FFFFFF`”*).

### Uniwersalny blok Negative Prompt (dla Stable Diffusion / Flux / Leonardo / Midjourney `--no`)
Jeśli Twój generator ma osobne pole **Negative Prompt**, wklej to do każdego generowania:
```text
ground shadow, cast shadow, drop shadow, pedestal, base, grass, floor, background scenery, grey background, gradient background, white mist, white fog, outer glow, halo, thick black outline, comic ink lines, cel shading, anime, chibi, cartoon, cute, 3d render, plastic skin, glossy CGI, cropped feet, cropped head, multiple characters, sprite sheet, turnaround sheet, text, watermark, signature
```

### Uniwersalny dopisek Style Anchor (gdy generator słabiej trzyma styl bez `--sref`)
Jeśli generator nie obsługuje obrazka referencyjnego stylu, możesz dopisać na końcu dowolnego promptu poniższe zdanie:
```text
Consistent hand-painted 2D isometric dark-fantasy CRPG game sprite art style (Wartales / Pillars of Eternity / Witcher 3), desaturated earthy Slavic palette (peat brown, olive umber, ash grey, tarnished steel), soft overcast top-down lighting with crisp ambient occlusion in folds, realistic human/animal proportions, fine leather/wool/fur brushwork, clean solid silhouette edges against pure #FFFFFF white background, zero ground shadow.
```

---

## 3. Etap D — Bestie i potwory (13 grafik)

### 3.1. Brakujące tyły do gotowych frontów (3 grafiki — ✅ GOTOWE I WDROŻONE!)

#### 1. `wilk_back.webp`
- **Plik docelowy:** `src/game/assets/actors/wilk_back.webp`
- **Referencja:** `src/game/assets/actors/wilk_front.webp`
- **Prompt:**
```text
2.5D isometric CRPG actor sprite of the exact same grey Slavic wolf from the reference image, seen from a strict 3/4 rear back view walking away toward the upper-right, showing its furry back, hindquarters, bushy tail, shoulders, and side of the head turning right. Same realistic proportions, mottled grey-brown fur texture, painterly dark-fantasy brushwork with strong lighting and crisp natural silhouette edges, no thick cartoon outline. Full body visible from paws to ears, isolated on pure solid flat #FFFFFF white background, zero ground shadow, no floor, no particles, 1:1 square composition.
```

#### 2. `pies_back.webp`
- **Plik docelowy:** `src/game/assets/actors/pies_back.webp`
- **Referencja:** `src/game/assets/actors/pies_front.webp`
- **Prompt:**
```text
2.5D isometric CRPG actor sprite of the exact same shaggy Slavic shepherd hound dog from the reference image, seen from a strict 3/4 rear back view walking away toward the upper-right, showing its broad furry back, haunches, curved tail, leather collar from behind, and head facing upper-right. Same warm brown-tan coat colors and painterly dark-fantasy brushwork with strong chiaroscuro and crisp natural edges, no thick cartoon outline. Full body visible, isolated on pure solid flat #FFFFFF white background, zero ground shadow, no floor, 1:1 square composition.
```

#### 3. `dzik_back.webp`
- **Plik docelowy:** `src/game/assets/actors/dzik_back.webp`
- **Referencja:** `src/game/assets/actors/dzik_front.webp`
- **Prompt:**
```text
2.5D isometric CRPG actor sprite of the exact same massive wild Slavic boar from the reference image, seen from a strict 3/4 rear back view charging away toward the upper-right, showing its bristled dark-brown hunched spine, heavy hindquarters, tufted tail, and thick neck turning right. Same realistic dark-fantasy painterly style with rugged fur texture, strong lighting and crisp silhouette edges, no thick cartoon outline. Full body visible from hooves to bristles, isolated on pure solid flat #FFFFFF white background, zero ground shadow, no floor, 1:1 square composition.
```

---

### 3.2. Nowe bestie i potwory — przód + tył (10 grafik)

#### 4–5. `zmija_front.webp` & `zmija_back.webp` (Żmija / Żmij Leśny)
- **Pliki docelowe:** `src/game/assets/actors/zmija_front.webp`, `src/game/assets/actors/zmija_back.webp`
- **Prompt (`zmija_front`):**
```text
2.5D isometric CRPG monster sprite of a venomous dark Slavic forest viper snake, coiled low in an aggressive S-curve with raised head facing right (3/4 front-right view), olive-black diamond scales with muted bronze-amber markings, realistic menacing eyes and subtle forked tongue. Gritty Witcher 3 dark-fantasy painterly realism, rich scale texture, strong chiaroscuro lighting, crisp natural edges, no thick cartoon outline. Full coiled body visible, isolated on pure solid flat #FFFFFF white background, zero ground shadow, no grass, no floor, 1:1 square composition.
```
- **Prompt (`zmija_back` — referencja: `zmija_front.webp`):**
```text
2.5D isometric CRPG monster sprite of the exact same dark Slavic forest viper snake from the reference image, seen from a strict 3/4 rear back view slithering away toward the upper-right, showing the diamond-patterned spine, coiled tail in the foreground, and raised head turned upper-right. Same olive-black and bronze-amber scales, gritty dark-fantasy painterly brushwork, crisp natural edges, no thick cartoon outline. Isolated on pure solid flat #FFFFFF white background, zero ground shadow, no floor, 1:1 square composition.
```

#### 6–7. `blednik_front.webp` & `blednik_back.webp` (Błędnik / Ognik Bagienny)
- **Pliki docelowe:** `src/game/assets/actors/blednik_front.webp`, `src/game/assets/actors/blednik_back.webp`
- **Uwaga kluczowa:** ciemna, wyraźna sylwetka z kości/korzeni/zbutwiałych strzępów + nasycony cyjanowy/szmaragdowy płomień w środku, **zero białej mgiełki** na krawędziach!
- **Prompt (`blednik_front`):**
```text
2.5D isometric CRPG monster sprite of a sinister Slavic swamp will-o'-the-wisp (Blednik), hovering eerie dark-fantasy spirit facing right (3/4 front-right view): a twisted dark core of bog roots, charred twigs, and a small weathered skull cage cradling a vivid saturated emerald-cyan ghostly flame inside, dark tattered bog moss trailing downward. Gritty Witcher 3 folklore realism, NO white mist or soft white glow on outer edges—use dark solid silhouette boundaries for clean cutout. Painterly brushwork, strong contrast, no cartoon outline, isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```
- **Prompt (`blednik_back` — referencja: `blednik_front.webp`):**
```text
2.5D isometric CRPG monster sprite of the exact same Slavic swamp will-o'-the-wisp (Blednik) from the reference image, seen from a strict 3/4 rear back view floating away toward the upper-right, showing the dark gnarled root-and-bone cage from behind with the saturated emerald-cyan inner flame glowing through dark gaps and dark tattered moss trailing down. NO white mist or pale halo on outer edges—keep dark crisp outer silhouette edges. Painterly dark-fantasy style, isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```

#### 8–9. `skrzat_front.webp` & `skrzat_back.webp` (Skrzat / Biesek Domowy)
- **Pliki docelowe:** `src/game/assets/actors/skrzat_front.webp`, `src/game/assets/actors/skrzat_back.webp`
- **Prompt (`skrzat_front`):**
```text
2.5D isometric CRPG monster sprite of a vicious feral Slavic folklore imp (Skrzat / Biesek), hunched mischievous gremlin creature facing right (3/4 front-right view), shaggy matted dark-brown fur, pointed ears, yellow feral eyes, tattered dirty red-ochre rag hood, crouched ready to pounce clutching a rusty sharpened iron nail. Gritty Witcher 3 dark-fantasy realism (NOT cute, NOT cartoonish), painterly brushwork, strong chiaroscuro, crisp natural edges, no thick cartoon outline. Full body visible, isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```
- **Prompt (`skrzat_back` — referencja: `skrzat_front.webp`):**
```text
2.5D isometric CRPG monster sprite of the exact same feral Slavic folklore imp (Skrzat) from the reference image, seen from a strict 3/4 rear back view scurrying away toward the upper-right, showing its hunched shaggy dark-brown back, tattered dirty red-ochre hood from behind, pointed ears, and rusty iron nail in its right hand. Same gritty Witcher 3 painterly dark-fantasy style, crisp natural edges, no thick cartoon outline. Isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```

#### 10–11. `utopiec_front.webp` & `utopiec_back.webp` (Utopiec / Topielec Bagienny)
- **Pliki docelowe:** `src/game/assets/actors/utopiec_front.webp`, `src/game/assets/actors/utopiec_back.webp`
- **Prompt (`utopiec_front`):**
```text
2.5D isometric CRPG monster sprite of a terrifying Slavic swamp drowner (Utopiec), gaunt hunched aquatic corpse-monster facing right (3/4 front-right view) in a predatory lurching pose, slick dark blue-green mottled skin, tangled wet reeds and algae clinging to shoulders, webbed clawed hands raised to strike, jagged dark fins along spine. Gritty Witcher 3 dark-fantasy painterly realism, wet specular highlights, strong chiaroscuro, crisp natural edges, no thick cartoon outline. Full body visible, isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```
- **Prompt (`utopiec_back` — referencja: `utopiec_front.webp`):**
```text
2.5D isometric CRPG monster sprite of the exact same Slavic swamp drowner (Utopiec) from the reference image, seen from a strict 3/4 rear back view hunched and lurching away toward the upper-right, showing its slick blue-green spine with jagged dark dorsal fins, tangled swamp reeds across its back, and clawed arms reaching forward-right. Same gritty Witcher 3 painterly style, crisp natural edges, no cartoon outline. Isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```

#### 12–13. `upior_front.webp` & `upior_back.webp` (Upiór Nocy / Zmora)
- **Pliki docelowe:** `src/game/assets/actors/upior_front.webp`, `src/game/assets/actors/upior_back.webp`
- **Uwaga kluczowa:** ciemne, zbutwiałe szaty + kości + nasycony cyjanowy blask w oczach/szczelinach, **bez białych mgiełek** na brzegach!
- **Prompt (`upior_front`):**
```text
2.5D isometric CRPG monster sprite of a dread Slavic night wraith (Upior Nocy), tall hovering spectral undead facing right (3/4 front-right view), draped in heavy dark charcoal-black rotting burial shrouds and tattered funeral veil, exposed yellowed skeletal jaw and gnarled bony claws clutching a rusted notched sickle, vivid cold cyan ghostly glow deep inside the dark hood and ribcage. Gritty Witcher 3 dark-fantasy realism, NO white mist or soft white glow on outer edges—strict dark solid cloth edges for clean cutout. Painterly brushwork, isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```
- **Prompt (`upior_back` — referencja: `upior_front.webp`):**
```text
2.5D isometric CRPG monster sprite of the exact same Slavic night wraith (Upior Nocy) from the reference image, seen from a strict 3/4 rear back view floating away toward the upper-right, showing its tattered charcoal-black burial shroud, hooded back, rusted sickle held on the right side, and subtle cold cyan glow only inside dark inner folds. NO white mist or pale halo on outer edges—keep crisp dark cloth silhouette edges. Painterly dark-fantasy style, isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```

---

## 4. Etap D — 8 archetypów NPC (16 grafik)

### 4.1. Archetypy z referencją portretu olejnego (12 grafik)

#### 14–15. `istota_front.webp` & `istota_back.webp` (Istota zza Gwiazd)
- **Referencja do `_front`:** `src/game/assets/portraits/portret_istota.webp`
- **Referencja do `_back`:** `src/game/assets/actors/istota_front.webp`
- **Prompt (`istota_front`):**
```text
2.5D isometric CRPG character sprite of the enigmatic otherworldly entity from the reference portrait (Istota zza Gwiazd), standing in an eerie motionless statuesque pose facing right (3/4 front-right view). Tall slender silhouette draped in dark obsidian-indigo heavy layered robes with subtle tarnished gold-amber astronomical embroidery, smooth featureless black-glass mask reflecting faint amber starlight, dark elongated hands held still at its sides. Gritty dark-fantasy painterly realism, NO white mist or pale halo on outer edges—crisp dark silhouette edges, no cartoon outline. Full body visible, isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```
- **Prompt (`istota_back`):**
```text
2.5D isometric CRPG character sprite of the exact same otherworldly entity from the reference sprite, seen from a strict 3/4 rear back view facing away toward the upper-right, showing the tall dark obsidian-indigo hooded/high-collared cloak with subtle tarnished gold-amber motifs falling cleanly to the hem. Same statuesque pose and painterly dark-fantasy realism, crisp dark outer edges, no cartoon outline. Isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```

#### 16–17. `wojowniczka_front.webp` & `wojowniczka_back.webp` (Ragnosława / Adeptka Szkoły Ostrzy)
- **Referencja do `_front`:** `src/game/assets/portraits/portret_ragnoslawa.webp`
- **Referencja do `_back`:** `src/game/assets/actors/wojowniczka_front.webp`
- **Prompt (`wojowniczka_front`):**
```text
2.5D isometric CRPG character sprite of the Slavic female warrior adept from the reference portrait (Ragnoslawa), full body standing in a combat-ready martial stance facing right (3/4 front-right view), holding a forged steel sword ready in hand. Matching hair, face, dark leather-and-gambeson school tunic, leather bracers, belt, and sturdy boots from the reference portrait. Gritty realistic dark-fantasy painterly brushwork (Pillars of Eternity / Witcher 3 style), strong chiaroscuro, crisp natural edges, no thick cartoon outline. Full body visible from boots to head, isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```
- **Prompt (`wojowniczka_back`):**
```text
2.5D isometric CRPG character sprite of the exact same Slavic female warrior adept from the reference sprite, seen from a strict 3/4 rear back view facing away toward the upper-right, showing her braided hair, dark leather-and-gambeson back, belt, scabbard, and steel sword held ready on her right side. Identical colors, proportions, and painterly dark-fantasy style, crisp natural edges, no cartoon outline. Isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```

#### 18–19. `mistrz_szkoly_front.webp` & `mistrz_szkoly_back.webp` (Mistrz Gnieworad / Instruktor)
- **Referencja do `_front`:** `src/game/assets/portraits/portret_gnieworad.webp`
- **Referencja do `_back`:** `src/game/assets/actors/mistrz_szkoly_front.webp`
- **Prompt (`mistrz_szkoly_front`):**
```text
2.5D isometric CRPG character sprite of the veteran Slavic swordmaster from the reference portrait (Master Gnieworad), full body standing in a commanding combat-ready stance facing right (3/4 front-right view), resting one hand on a masterwork longsword held upright/ready. Matching silver-streaked beard, weathered face, reinforced dark gambeson with chainmail collar, heavy cloak over shoulders, and leather boots. Gritty realistic dark-fantasy painterly brushwork, strong chiaroscuro, crisp natural edges, no cartoon outline. Full body visible, isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```
- **Prompt (`mistrz_szkoly_back`):**
```text
2.5D isometric CRPG character sprite of the exact same veteran Slavic swordmaster from the reference sprite, seen from a strict 3/4 rear back view facing away toward the upper-right, showing his broad shoulders, heavy cloak, grey hair from behind, sword hilt/blade visible on his right side, and boots. Identical colors, proportions, and painterly dark-fantasy style, no cartoon outline. Isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```

#### 20–21. `straznik_front.webp` & `straznik_back.webp` (Strażnik / Komendant Wszebor)
- **Referencja do `_front`:** `src/game/assets/portraits/portret_wszebor.webp`
- **Referencja do `_back`:** `src/game/assets/actors/straznik_front.webp`
- **Prompt (`straznik_front`):**
```text
2.5D isometric CRPG character sprite of the Slavic borderland guard commander from the reference portrait (Wszebor), full body standing in an alert armed stance facing right (3/4 front-right view), holding a steel spear or broadsword and wooden iron-rimmed shield ready. Matching helmet/hair, weathered chainmail hauberk over muted woolen surcoat, leather belt, and muddy guard boots. Gritty realistic dark-fantasy painterly brushwork, strong chiaroscuro, crisp natural edges, no cartoon outline. Full body visible, isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```
- **Prompt (`straznik_back`):**
```text
2.5D isometric CRPG character sprite of the exact same Slavic guard commander from the reference sprite, seen from a strict 3/4 rear back view facing away toward the upper-right, showing his armored chainmail back, surcoat, shield/weapon silhouette, and sturdy boots. Identical colors, proportions, and painterly dark-fantasy style, no cartoon outline. Isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```

#### 22–23. `kupiec_front.webp` & `kupiec_back.webp` (Kupiec Ostromir)
- **Referencja do `_front`:** `src/game/assets/portraits/portret_ostromir.webp`
- **Referencja do `_back`:** `src/game/assets/actors/kupiec_front.webp`
- **Prompt (`kupiec_front`):**
```text
2.5D isometric CRPG character sprite of the Slavic traveling merchant from the reference portrait (Ostromir), full body standing in a natural civilian pose facing right (3/4 front-right view), holding a heavy leather coin satchel and wooden ledger/walking staff. Matching fur-trimmed woolen caftan, warm ochre-and-burgundy merchant clothing, belt pouches, and travel boots from the reference portrait. Gritty realistic dark-fantasy painterly brushwork, strong chiaroscuro, crisp natural edges, no cartoon outline. Full body visible, isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```
- **Prompt (`kupiec_back`):**
```text
2.5D isometric CRPG character sprite of the exact same Slavic traveling merchant from the reference sprite, seen from a strict 3/4 rear back view facing away toward the upper-right, showing his fur-trimmed woolen caftan from behind, leather travel pack/satchel slung across his back, and boots. Identical colors, proportions, and painterly dark-fantasy style, no cartoon outline. Isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```

#### 24–25. `kobieta_wies_front.webp` & `kobieta_wies_back.webp` (Wieśniaczka / Żona Borka / Zielarka)
- **Referencja do `_front`:** `src/game/assets/portraits/portret_zona_borka.webp`
- **Referencja do `_back`:** `src/game/assets/actors/kobieta_wies_front.webp`
- **Prompt (`kobieta_wies_front`):**
```text
2.5D isometric CRPG character sprite of the medieval Slavic village woman from the reference portrait, full body standing in a natural civilian pose facing right (3/4 front-right view), carrying a woven wicker basket of herbs/provisions on her arm. Matching linen headscarf, muted earth-toned homespun wool dress, apron, and simple leather shoes from the reference portrait. Gritty realistic dark-fantasy painterly brushwork, strong chiaroscuro, crisp natural edges, no cartoon outline. Full body visible, isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```
- **Prompt (`kobieta_wies_back`):**
```text
2.5D isometric CRPG character sprite of the exact same medieval Slavic village woman from the reference sprite, seen from a strict 3/4 rear back view facing away toward the upper-right, showing her linen headscarf from behind, woolen shawl, homespun skirt, and wicker basket at her side. Identical colors, proportions, and painterly dark-fantasy style, no cartoon outline. Isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```

---

### 4.2. Archetypy bez portretu (4 grafiki)

#### 26–27. `bandyta_front.webp` & `bandyta_back.webp` (Bandyta / Maruder / Kłusownik)
- **Pliki docelowe:** `src/game/assets/actors/bandyta_front.webp`, `src/game/assets/actors/bandyta_back.webp`
- **Prompt (`bandyta_front`):**
```text
2.5D isometric CRPG character sprite of a gritty medieval Slavic highwayman bandit, full body in a menacing combat-ready crouch facing right (3/4 front-right view), gripping a notched bearded axe or heavy iron-studded cudgel. Patched dark leather jerkin over worn grey-brown linen tunic, ragged dark hood/scarf partially covering jaw, mismatched leather boots and belt knife. Witcher 3 dark-fantasy painterly realism, strong chiaroscuro, crisp natural edges, no thick cartoon outline. Full body visible, isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```
- **Prompt (`bandyta_back` — referencja: `bandyta_front.webp`):**
```text
2.5D isometric CRPG character sprite of the exact same Slavic highwayman bandit from the reference sprite, seen from a strict 3/4 rear back view facing away toward the upper-right, showing his ragged hood, patched dark leather jerkin back, belt pouch, and axe/cudgel held in his right hand. Identical colors, proportions, and painterly dark-fantasy style, no cartoon outline. Isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```

#### 28–29. `wiesniak_front.webp` & `wiesniak_back.webp` (Wieśniak / Osadnik / Drwal)
- **Pliki docelowe:** `src/game/assets/actors/wiesniak_front.webp`, `src/game/assets/actors/wiesniak_back.webp`
- **Prompt (`wiesniak_front`):**
```text
2.5D isometric CRPG character sprite of a weathered medieval Slavic male peasant settler, full body standing in a natural civilian pose facing right (3/4 front-right view), holding a simple wooden walking staff or bundle over his shoulder. Coarse undyed linen shirt, worn brown woolen vest, rope belt, patched trousers, and muddy leather wraps/boots. Gritty Witcher 3 dark-fantasy painterly realism, strong chiaroscuro, crisp natural edges, no thick cartoon outline. Full body visible, isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```
- **Prompt (`wiesniak_back` — referencja: `wiesniak_front.webp`):**
```text
2.5D isometric CRPG character sprite of the exact same medieval Slavic male peasant from the reference sprite, seen from a strict 3/4 rear back view facing away toward the upper-right, showing his worn woolen vest from behind, unkempt hair, wooden staff/bundle, and muddy boots. Identical colors, proportions, and painterly dark-fantasy style, no cartoon outline. Isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```

---

## 5. Etap E — 6 unikalnych NPC fabularnych Tier 1 (12 grafik)

Wszystkie matchery są już podpięte w `src/game/assets/painterlyActors.ts` (aktywują się automatycznie po wrzuceniu plików do `src/game/assets/actors/`).

#### 30–31. `kurier_front.webp` & `kurier_back.webp` (Kurier w Czerwonym Płaszczu)
- **Referencja do `_front`:** `src/game/assets/portraits/portret_kurier.webp`
- **Referencja do `_back`:** `src/game/assets/actors/kurier_front.webp`
- **Prompt (`kurier_front`):**
```text
2.5D isometric CRPG character sprite of the royal/delegation messenger from the reference portrait (Kurier w Czerwonym Plaszczu), full body standing in a poised urgent pose facing right (3/4 front-right view), holding a wax-sealed parchment scroll tube in hand. Distinct weathered crimson-red hooded travel cloak over dark leather riding doublet, leather dispatch satchel across chest, high riding boots. Gritty realistic dark-fantasy painterly brushwork, strong chiaroscuro, crisp natural edges, no cartoon outline. Full body visible, isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```
- **Prompt (`kurier_back`):**
```text
2.5D isometric CRPG character sprite of the exact same messenger in a crimson-red cloak from the reference sprite, seen from a strict 3/4 rear back view facing away toward the upper-right, showing the draped crimson cloak, hood, leather dispatch satchel strap, and riding boots. Identical colors, proportions, and painterly dark-fantasy style, no cartoon outline. Isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```

#### 32–33. `kowal_front.webp` & `kowal_back.webp` (Kowal Zbych)
- **Referencja do `_front`:** `src/game/assets/portraits/portret_kowal.webp`
- **Referencja do `_back`:** `src/game/assets/actors/kowal_front.webp`
- **Prompt (`kowal_front`):**
```text
2.5D isometric CRPG character sprite of the burly Slavic village blacksmith from the reference portrait (Kowal Zbych), full body standing in a grounded stance facing right (3/4 front-right view), holding a heavy iron forging hammer resting against his shoulder/hand. Matching broad build, beard, soot-stained heavy leather smith's apron over rolled-sleeve coarse linen shirt, sturdy leather gloves and heavy boots. Gritty realistic dark-fantasy painterly brushwork, strong chiaroscuro, crisp natural edges, no cartoon outline. Full body visible, isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```
- **Prompt (`kowal_back`):**
```text
2.5D isometric CRPG character sprite of the exact same burly Slavic blacksmith from the reference sprite, seen from a strict 3/4 rear back view facing away toward the upper-right, showing his broad shoulders, coarse linen shirt, crossed leather apron straps on his back, and forging hammer visible on his right side. Identical colors, proportions, and painterly dark-fantasy style, no cartoon outline. Isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```

#### 34–35. `karczmarz_front.webp` & `karczmarz_back.webp` (Karczmarz Wrzosek)
- **Referencja do `_front`:** `src/game/assets/portraits/portret_wrzosek.webp`
- **Referencja do `_back`:** `src/game/assets/actors/karczmarz_front.webp`
- **Prompt (`karczmarz_front`):**
```text
2.5D isometric CRPG character sprite of the stout Slavic tavern keeper from the reference portrait (Karczmarz Wrzosek), full body standing in a natural welcoming civilian pose facing right (3/4 front-right view), holding a clay ale jug / wooden tankard in hand. Matching face, woolen vest over cream-beige linen shirt, tied cloth apron around his waist, and sturdy indoor leather shoes. Gritty realistic dark-fantasy painterly brushwork, strong chiaroscuro, crisp natural edges, no cartoon outline. Full body visible, isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```
- **Prompt (`karczmarz_back`):**
```text
2.5D isometric CRPG character sprite of the exact same Slavic tavern keeper from the reference sprite, seen from a strict 3/4 rear back view facing away toward the upper-right, showing his stout back, woolen vest, tied apron knot at the waist, and clay jug held on his right side. Identical colors, proportions, and painterly dark-fantasy style, no cartoon outline. Isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```

#### 36–37. `corka_borka_front.webp` & `corka_borka_back.webp` (Córka Borka)
- **Referencja do `_front`:** `src/game/assets/portraits/portret_corka.webp`
- **Referencja do `_back`:** `src/game/assets/actors/corka_borka_front.webp`
- **Prompt (`corka_borka_front`):**
```text
2.5D isometric CRPG character sprite of the young Slavic village girl from the reference portrait (Corka Borka), smaller youthful proportions, full body standing in a gentle cautious civilian pose facing right (3/4 front-right view), clutching a small woven basket or herbal bundle. Matching braided hair, simple muted woolen tunic-dress, light shawl, and worn leather shoes from the reference portrait. Gritty realistic dark-fantasy painterly brushwork, strong chiaroscuro, crisp natural edges, no cartoon outline. Full body visible, isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```
- **Prompt (`corka_borka_back`):**
```text
2.5D isometric CRPG character sprite of the exact same young Slavic village girl from the reference sprite, seen from a strict 3/4 rear back view facing away toward the upper-right, showing her braided hair from behind, woolen shawl, simple homespun dress, and small basket. Identical colors, proportions, and painterly dark-fantasy style, no cartoon outline. Isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```

#### 38–39. `skarimir_front.webp` & `skarimir_back.webp` (Adept Skarimir)
- **Referencja do `_front`:** `src/game/assets/portraits/portret_skarimir.webp`
- **Referencja do `_back`:** `src/game/assets/actors/skarimir_front.webp`
- **Prompt (`skarimir_front`):**
```text
2.5D isometric CRPG character sprite of the confident young Slavic swordsman adept from the reference portrait (Skarimir), full body standing in an assertive combat-ready stance facing right (3/4 front-right view), holding a forged steel arming sword ready in hand. Matching hair, face, padded school gambeson with dark leather shoulder guard, belt, and laced boots from the reference portrait. Gritty realistic dark-fantasy painterly brushwork, strong chiaroscuro, crisp natural edges, no cartoon outline. Full body visible, isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```
- **Prompt (`skarimir_back`):**
```text
2.5D isometric CRPG character sprite of the exact same Slavic swordsman adept from the reference sprite, seen from a strict 3/4 rear back view facing away toward the upper-right, showing his dark hair, padded school gambeson back, leather shoulder strap, empty scabbard at his hip, and sword held on his right side. Identical colors, proportions, and painterly dark-fantasy style, no cartoon outline. Isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```

#### 40–41. `wojmir_front.webp` & `wojmir_back.webp` (Adept Wojmir)
- **Referencja do `_front`:** `src/game/assets/portraits/portret_wojmir.webp`
- **Referencja do `_back`:** `src/game/assets/actors/wojmir_front.webp`
- **Prompt (`wojmir_front`):**
```text
2.5D isometric CRPG character sprite of the slender scholarly Slavic adept from the reference portrait (Wojmir), full body standing in a thoughtful civilian pose facing right (3/4 front-right view), holding a leather-bound chronicle notebook and rolled parchment scroll. Matching face, dark scholar's tunic with muted cloth sash, ink pouch on belt, and simple travel boots from the reference portrait. Gritty realistic dark-fantasy painterly brushwork, strong chiaroscuro, crisp natural edges, no cartoon outline. Full body visible, isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```
- **Prompt (`wojmir_back`):**
```text
2.5D isometric CRPG character sprite of the exact same scholarly Slavic adept from the reference sprite, seen from a strict 3/4 rear back view facing away toward the upper-right, showing his hair, dark scholar's tunic from behind, leather satchel slung across his hip, and travel boots. Identical colors, proportions, and painterly dark-fantasy style, no cartoon outline. Isolated on pure solid flat #FFFFFF white background, zero ground shadow, 1:1 square composition.
```

---

## 6. Po wypaleniu wszystkich 41 plików (checklista domknięcia)

1. Obejrzeć każdy plik w `src/game/assets/actors/*_(front|back).webp` (czy key-out nie zjadł krawędzi i czy `_front` zgadza się z `_back`).
2. Uruchomić weryfikację i zaktualizować paczkę `/dist/`:
   ```powershell
   npx tsc --noEmit; npx vitest run; npm run test:browser; npm run build
   ```
3. Usunąć `AGENTS.md` (zgodnie z instrukcją domknięcia Etapu E) oraz tymczasowy folder `tmp/raw-actors/`.
4. Wypchnąć wszystko przez:
   ```powershell
   node scripts/commit-sync.mjs "art(actors): complete Stage D and Stage E painterly actor sprites (41/41)"
   ```
