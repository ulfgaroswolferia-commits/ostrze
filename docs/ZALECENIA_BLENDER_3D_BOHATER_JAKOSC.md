# Zalecenia dla Blendera — podniesienie jakości wizualnej modelu 3D Bohatera (`hero_ostrze`)

Dokument zawiera konkretne wytyczne artystyczne i techniczne do kolejnej iteracji pliku `docs/assets-3d/beasts/hero_ostrze/hero_ostrze.blend` (Blender `5.3+`), aby wizualnie zrównać model 3D z malarskimi referencjami 2D (`src/game/assets/actors/bohater_miecz_front.webp` i `bohater_miecz_back.webp`), przy zachowaniu obecnego rigu, 8 animacji i lekkiej wagi arkuszy (`<= 8 MB`).

---

## 1. Cel główny: od „czystego 3D” do „Ostrze Hand-Painted 2.5D”

Obecny model 3D świetnie sprawdza się w ruchu (8 kierunków, normal mapy, 8 animacji z `Idle_Combat` i `Stealth_Walk`), ale w porównaniu do 2D referencji jest zbyt gładki i ma za mały kontrast detalu. Aby w skali **`88 px` na ekranie** wyglądał jak ręcznie malowana ilustracja w ruchu, należy wykonać 3 rzeczy:
1. **Dodać rzeźbiony detal bryły** (kaptur, pikowanie przeszywanicy, mankiety butów, karwasze, włosy, rysy twarzy).
2. **Przejść z jednolitych kolorów proceduralnych na tekstury Hand-Painted PBR z UV** (wmalowany AO, gradient góra–dół, przetarcia krawędzi).
3. **Dodać lekki pass malarski (Kuwahara) w Kompozytorze** przed zmniejszeniem klatki do `192×192`.

---

## 2. Poprawki geometrii i rzeźby (Modeling / Sculpt)

### 2.1. Płaszcz i opuszczony kaptur (`plaszcz`)
- **Przerzeźbić opuszczony kaptur na plecach:** usunąć prostą siatkę kaptura z profili bocznych (obecnie tworzy lekkie „poduszkowate” wybrzuszenie z boku) i wyrzeźbić płaski, wielowarstwowo zrolowany kołnierz/kaptur z 3–4 ostrymi fałdami opadającymi na łopatki (dokładnie jak na `bohater_miecz_back.webp`).
- **Głębsze fałdy pionowe i naturalna krawędź:** dodać 5–7 wyraźnych, asymetrycznych fałd rzeźbionych od barków w dół, z lekkim rozszerzeniem ku dołowi i subtelnie postrzępioną/pofalowaną dolną krawędzią.
- **Zapięcie z przodu:** dodać widoczną żelazną klamrę/zapinkę spinającą płaszcz pod szyją (przełamuje ciemną plamę klatki piersiowej w ujęciach przednich).

### 2.2. Przeszywanica, pas, buty i karwasze (`ubranie` / `skora_ciemna`)
- **Przeszywanica (gambeson):** wyrzeźbić (lub wypalić z High-Poly na Normal Mapę) wyraźny **rombowy wzór pikowania** — przeskalowany o ok. `+20%` względem realizmu, żeby romby i szwy były czytelne po pomniejszeniu do `88 px`.
- **Pas i ekwipunek:** wyraźniejszy szeroki pas skórzany z metalową sprzączką z przodu, skórzaną sakwą przy biodrze oraz lekko rozchyloną połą tuniki opadającą na uda.
- **Buty i karwasze:** dodać **wywinięte, grubsze mankiety butów** poniżej kolan oraz wyraźne skórzane karwasze na przedramionach (oddzielić je geometrycznie i tonalnie od spodni oraz rękawów).

### 2.3. Głowa, twarz i włosy (`wlosy` / skóra twarzy)
- **Włosy:** zastąpić gładką bryłę bazy wielowarstwowymi, wyraźnymi kosmykami/pasmami (low-poly hair clumps) opadającymi lekko na czoło, skronie i kark — sylwetka głowy ma być potargana i surowa.
- **Twarz pod kamerę `60°`:** lekko pogłębić łuki brwiowe, grzbiet nosa, kości policzkowe i linię szczęki, aby twarz była czytelna z góry bez zlewania się w płaski owal.

### 2.4. Miecz i pochwa (`stal` / `skora_ciemna`)
- **Głownia:** utrzymać poszerzoną głownię (czytelna w 88 px) i dodać wyraźne zbrocze (fuller) oraz lekko fazowane krawędzie łapiące blik światła.
- **Jelec i głowica:** dodać delikatne zwężenie ramion jelca i wyraźną okrągłą/gruszkowatą głowicę na końcu rękojeści.
- **Pochwa:** dodać metalowy trzewik (końcówkę) i górne okucie (szyjkę) ze stali — natychmiast podnosi czytelność sylwetki z boku i z tyłu.

---

## 3. UV i Teksturowanie „Hand-Painted PBR” (największy skok jakości!)

Obecny `.glb` nie ma rozłożonych UV ani tekstur (`Textures: 0`). Docelowo model powinien mieć **czyste UV i wypalone tekstury `2048×2048`** (`T_Hero_BodyArmor` + `T_Hero_Weapons`):

### 3.1. Zasady malowania BaseColor (Albedo) pod izometrię 88 px
- **Gradient góra–dół (*Top-Down Value Gradient*):** najjaśniejsze i najbardziej kontrastowe partie to **głowa, barki, kołnierz/kaptur i broń**; spodnie i dół płaszcza powinny być o ~15–25% ciemniejsze i lekko przybrudzone błotem/kurzem u dołu. To naturalnie kieruje wzrok gracza na górną połowę postaci.
- **Wmalowany Ambient Occlusion (Baked AO → Multiply w Albedo):** mocny, ciepło-ciemny cień pod kołnierzem, pod kapturem, pod pachami, pod pasem, w zagłębieniach fałd płaszcza oraz na łączeniu butów ze spodniami.
- **Przetarcia krawędzi (*Edge Wear / Curvature*):** delikatne rozjaśnienie krawędzi pasów, mankietów butów, karwaszy, przeszyć przeszywanicy i krawędzi fałd płaszcza — daje natychmiastowy efekt ręcznego malowania pędzlem.
- **Separacja tonalna materiałów (nie zlewać w jeden brąz!):**
  - Płaszcz: ciemny torfowo-oliwkowy grafit (`#2D302B` – `#43463F`)
  - Przeszywanica: głębszy, ciepły brąz skórzany (`#4A3526` – `#664A35`) z ciemnymi szwami (`#261A12`)
  - Spodnie: ciemny, chłodniejszy popiel/brudna zieleń (`#2A2C27`) — kontrastuje z cieplejszą tuniką i butami!
  - Pasy / buty / sakwy: ciemna skóra z ciepłymi przetarciami (`#3A281D` z krawędziami `#6B4C36`)
  - Twarz / dłonie: `#C59B7B` z wyraźnym cieniem pod brwiami i szczęką (`#7E5840`)

### 3.2. Materiały PBR (bez efektu plastiku)
| Materiał | `Metallic` | `Roughness` | Uwagi |
| :--- | :---: | :---: | :--- |
| Płaszcz (wełna) | `0.0` | `0.88–0.96` | Wyraźna mikrofaktura splotu, lekki `Sheen 0.15` |
| Przeszywanica / spodnie | `0.0` | `0.78–0.88` | Mocna normal mapa z pikowania i szwów |
| Skóra (buty, pasy, karwasze) | `0.0` | `0.58–0.74` | Przetarcia krawędzi w Roughness i BaseColor |
| Twarz / dłonie | `0.0` | `0.62–0.72` | Bez plastikowego połysku, delikatny `Subsurface 0.05` |
| Stal (miecz, klamry, okucia) | `0.85–0.90` | `0.30–0.44` | Lekka rysowana faktura kutej stali w Roughness + Bump |

---

## 4. Oświetlenie i Kompozytor „Painterly 2.5D” w Blenderze 5.3

Aby render 3D idealnie wtapiał się w malarskie propy i teren *Ostrza*:
1. **Oświetlenie sceny wypalającej:**
   - Główne światło (`Sun` / `Area`): góra-przód-lewo (`Azimuth ~35°`, `Elevation ~55°`, barwa `#F4F0E8`, energia `2.8–3.2`).
   - **Subtelny Rim-Light (NOWE!):** słabe światło kontrowe z góry-tyłu (barwa lekko chłodna `#C8D4E3`, niska energia `0.6–0.9`) — rysuje delikatną jasną krawędź na ramionach, kapturze i włosach, dzięki czemu postać nie znika na ciemnych mapach (lochy, noc, las).
   - Słabe światło wypełniające (neutralny pochmurny World `Strength 0.40–0.45`).
2. **Supersampling + Filtr malarski w Kompozytorze (TYLKO na Albedo!):**
   - Renderować pojedynczą klatkę w **`384×384 px`** (`2×` docelowego `192×192`), `EEVEE`, `16–32` próbek, `Film → Transparent = ON`.
   - Na gałęzi **Albedo (`Image`)** dodać w Compositorze węzeł **`Kuwahara` (typ `Anisotropic`, `Size = 2.0–2.5 px`, `Uniformity = 2.5`, `Sharpness = 0.5`)**, a następnie zmniejszyć wynik do **`192×192`** (Lanczos/Bicubic). Nadaje to subtelny efekt pociągnięć pędzla identyczny z propami 2D, bez rozmywania sylwetki.
   - Na gałęzi **Normal (`Normal` pass)** **NIE nakładać Kuwahary** — wypalać czyste normalne w przestrzeni kamery (`N_cam * 0.5 + 0.5`) z maską alfa z `Image`.

---

## 5. Kontrakt techniczny — czego NIE zmieniać (zgodność z silnikiem)

Aby ponowne wypalenie zadziałało w grze metodą „wrzuć i graj” bez psucia kalibracji:
- **Szkielet:** zachować obecny obiekt `hero_ostrze` (40 kości, `root` w `(0, 0, 0)`, przód w `-Y`, wzrost `~1.80 m`, stopy na `Z = 0`).
- **8 obowiązkowych akcji NLA (wszystkie *In-Place*, bez przesuwania `root`):**
  1. `Idle_Explore` — 24 kl. @ `12 FPS` (pętla, `columns: 12, rowsPerDirection: 2`)
  2. `Idle_Combat` — 16 kl. @ `12 FPS` (pętla, `columns: 16, rowsPerDirection: 1`)
  3. `Walk` — 24 kl. @ `24 FPS` (pętla, `columns: 12, rowsPerDirection: 2`)
  4. `Stealth_Walk` — 24 kl. @ `20 FPS` (pętla, `columns: 12, rowsPerDirection: 2`)
  5. `Run` — 16 kl. @ `24 FPS` (pętla, `columns: 16, rowsPerDirection: 1`)
  6. `Attack_Sword` — 20 kl. @ `24 FPS` (jednorazowa, `columns: 10, rowsPerDirection: 2`)
  7. `Hit_Recoil` — 12 kl. @ `24 FPS` (jednorazowa, `columns: 12, rowsPerDirection: 1`)
  8. `Death_Collapse` — 24 kl. @ `24 FPS` (jednorazowa, `columns: 12, rowsPerDirection: 2`)
- **Budżet tekstur i plików:**
  - Rozmiar klatki: **`192×192 px`** (wszystkie arkusze `<= 3072×3072 px`, 100% bezpieczne dla WebGL na mobile).
  - Kompresja WebP: Albedo `quality = 86`, Normal `quality = 80` (łączna waga 8 klipów `<= 9 MB`).
  - Pliki wynikowe trafiają wyłącznie do `src/game/assets/actors3d/hero_ostrze_sword/` (bez duplikatu w `docs/`).
  - Po wypaleniu zaktualizować `docs/assets-3d/beasts/hero_ostrze/preview/contact_sheet.png` oraz `docs/assets-3d/beasts/hero_ostrze/hero_ostrze_sword.glb`.

---

## 6. Checklista odbioru jakości (QA przed wrzuceniem do gry)

- [ ] **Test skali `88 px`:** postawić render `Idle_Explore` (kierunek 1 i 6) zmniejszony do `88 px` obok `bohater_miecz_front.webp` i `bohater_miecz_back.webp` — czy pikowanie tuniki, pas, kaptur, buty i miecz są równie wyraźne?
- [ ] **Test ciemnego tła:** sprawdzić sylwetkę na ciemnym tle lochów (`#181A1E`) — czy delikatny rim-light oddziela barki, głowę i płaszcz od tła?
- [ ] **Test profilu bocznego (kierunki 0 i 4):** sprawdzić, czy opuszczony kaptur przylega naturalnie do pleców i nie tworzy „garbu”.
- [ ] **Test normal mapy:** brak kolorowych artefaktów na krawędziach alfa, czyste czarne tło poza sylwetką.
- [ ] **Test GLB:** `hero_ostrze_sword.glb` zawiera tekstury PBR, ma `Metallic > 0.8` na stali i wszystkie 8 akcji NLA.
