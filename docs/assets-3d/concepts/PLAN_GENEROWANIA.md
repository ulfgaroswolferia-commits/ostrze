# Plan generowania konceptów 2D pod Meshy

Źródło opisów i promptów [handoff](../../../HANDOFF_GPT_KONCEPTY_2D_MESHY.md). Identyfikatory w tabelach odpowiadają nagłówkom promptów.

## Wynik generowania

- Zapisano wszystkie 71 ujęć z partii 2–6B. Każdy plik sprawdzono pod kątem formatu PNG i wymiarów 1024 × 1024 px. Cały zestaw przejrzano na wspólnym podglądzie.
- Grafiki wygenerowano w GPT Image z promptów przypisanych w handoffie. W serii użyto przodu szczura jako wzorca fauny, przodu bohatera jako wzorca humanoidów i przodu danego modelu do wygenerowania tyłu. Trzy pierwsze próbki powstały z opisu stylu przed dostarczeniem wzorców.
- Wszystkie dziewięć par z partii 5 oraz pięć par z partii 6A poza bandytą powstało na podstawie opisów i wzorca bohatera. Podobieństwo do wskazanych portretów wymaga porównania po ich dostarczeniu. Młot i łuk z partii 6B powstały na podstawie opisów bez wzorców siekiery i włóczni.
- W projekcie Pradawnego Topielca jasne kostne wypukłości są częścią pancerza piersiowego. Na części grafik pole wokół sylwetki jest lekko złamane i może odbiegać od `#FFFFFF`.

## Materiały wejściowe

- Wzorce stylu są dostępne w `docs/assets-3d/wzorce`: `hero_ostrze_sword/front.png` dla humanoidów oraz `szczur_lochy/front.png` dla fauny. Przód szczura jest też bezpośrednią referencją dla ujęcia 2.2b. Folder zawiera również tył bohatera oraz oba ujęcia kruka.
- Przed partiami 5 i 6A potrzebne są 14 portretów wymienionych w tabelach. Przed ujęciami 6.6c i 6.6d potrzebne są wzorce siekiery i włóczni.
- W udostępnionym katalogu brakuje portretów oraz wzorców siekiery i włóczni. Trzy grafiki z katalogu `actors` są opcjonalne.
- Użyj gotowych grafik z wcześniejszych partii jako wejścia. Zakres generowania obejmuje wyłącznie 71 plików z kolejki.

## Kolejność i odbiór

1. Załaduj oba wzorce stylu i zasady z promptu startowego.
2. Generuj kolejno po jednym ujęciu. Dołącz referencję z tabeli, jeśli jest wymagana. Po sprawdzeniu i zapisaniu przodu użyj tego samego pliku jako referencji tyłu. Przy niezgodności popraw ujęcie przed przejściem dalej.
3. Sprawdź każdy PNG: 1024 × 1024 px, pełna sylwetka z marginesem, białe tło `#FFFFFF`, neutralne oświetlenie, brak cienia pod obiektem. Sprawdź kąt kamery i pozę według promptu danej pozycji. Dla par porównaj proporcje, kolory i elementy stroju lub umaszczenia.
4. Zapisz zaakceptowane ujęcie dokładnie w ścieżce z tabeli. Utwórz folder modelu przy zapisie i zachowaj istniejące pliki referencyjne.

## Kolejka

### Partia 2 — Dokończenie Żywej Fauny Otoczenia (5)

| ID | Ujęcie | Ścieżka wynikowa od katalogu projektu | Referencja dla ujęcia |
| --- | --- | --- | --- |
| 2.2b | Szczur z Lochów — tył | `docs/assets-3d/concepts/szczur_lochy/back.png` | `docs/assets-3d/wzorce/szczur_lochy/front.png` |
| 2.3a | Kura Wiejska — przód 3/4 | `docs/assets-3d/concepts/kura_wies/front.png` | *(brak — styl z promptu startowego)* |
| 2.3b | Kura Wiejska — tył | `docs/assets-3d/concepts/kura_wies/back.png` | `docs/assets-3d/concepts/kura_wies/front.png` |
| 2.4a | Sarna / Jeleń Leśny — przód 3/4 | `docs/assets-3d/concepts/jelonek_las/front.png` | *(brak)* |
| 2.4b | Sarna / Jeleń Leśny — tył | `docs/assets-3d/concepts/jelonek_las/back.png` | `docs/assets-3d/concepts/jelonek_las/front.png` |

### Partia 3 — 8 Bestii i Potworów Podstawowych (16)

| ID | Ujęcie | Ścieżka wynikowa od katalogu projektu | Referencja dla ujęcia |
| --- | --- | --- | --- |
| 3.1a | Wilk Leśny — przód 3/4 | `docs/assets-3d/concepts/wilk_aa/front.png` | `src/game/assets/actors/wilk_front.webp` *(opcjonalnie dla palety)* |
| 3.1b | Wilk Leśny — tył | `docs/assets-3d/concepts/wilk_aa/back.png` | `docs/assets-3d/concepts/wilk_aa/front.png` |
| 3.2a | Pies Pasterski / Ogar — przód 3/4 | `docs/assets-3d/concepts/pies_aa/front.png` | `src/game/assets/actors/pies_front.webp` *(opcjonalnie)* |
| 3.2b | Pies Pasterski / Ogar — tył | `docs/assets-3d/concepts/pies_aa/back.png` | `docs/assets-3d/concepts/pies_aa/front.png` |
| 3.3a | Dzik / Odyniec — przód 3/4 | `docs/assets-3d/concepts/dzik_aa/front.png` | `src/game/assets/actors/dzik_front.webp` *(opcjonalnie)* |
| 3.3b | Dzik / Odyniec — tył | `docs/assets-3d/concepts/dzik_aa/back.png` | `docs/assets-3d/concepts/dzik_aa/front.png` |
| 3.4a | Żmija Leśna — przód 3/4 | `docs/assets-3d/concepts/zmija_aa/front.png` | *(brak)* |
| 3.4b | Żmija Leśna — tył | `docs/assets-3d/concepts/zmija_aa/back.png` | `docs/assets-3d/concepts/zmija_aa/front.png` |
| 3.5a | Skrzat / Biesek Domowy — przód A-pose | `docs/assets-3d/concepts/skrzat_aa/front.png` | *(brak)* |
| 3.5b | Skrzat / Biesek Domowy — tył A-pose | `docs/assets-3d/concepts/skrzat_aa/back.png` | `docs/assets-3d/concepts/skrzat_aa/front.png` |
| 3.6a | Utopiec / Topielec Bagienny — przód A-pose | `docs/assets-3d/concepts/utopiec_aa/front.png` | *(brak)* |
| 3.6b | Utopiec / Topielec Bagienny — tył A-pose | `docs/assets-3d/concepts/utopiec_aa/back.png` | `docs/assets-3d/concepts/utopiec_aa/front.png` |
| 3.7a | Błędnik / Ognik Bagienny — przód | `docs/assets-3d/concepts/blednik_aa/front.png` | *(brak)* |
| 3.7b | Błędnik / Ognik Bagienny — tył | `docs/assets-3d/concepts/blednik_aa/back.png` | `docs/assets-3d/concepts/blednik_aa/front.png` |
| 3.8a | Upiór Nocy / Zmora — przód A-pose | `docs/assets-3d/concepts/upior_aa/front.png` | *(brak)* |
| 3.8b | Upiór Nocy / Zmora — tył A-pose | `docs/assets-3d/concepts/upior_aa/back.png` | `docs/assets-3d/concepts/upior_aa/front.png` |

### Partia 4 — 5 Unikalnych Bossów Fabularnych (10)

| ID | Ujęcie | Ścieżka wynikowa od katalogu projektu | Referencja dla ujęcia |
| --- | --- | --- | --- |
| 4.1a | Boss: Basior z Wąwozu — przód 3/4 | `docs/assets-3d/concepts/boss_basior/front.png` | *(brak)* |
| 4.1b | Boss: Basior z Wąwozu — tył | `docs/assets-3d/concepts/boss_basior/back.png` | `docs/assets-3d/concepts/boss_basior/front.png` |
| 4.2a | Boss: Herszt Zbójców — przód A-pose | `docs/assets-3d/concepts/boss_herszt/front.png` | *(brak)* |
| 4.2b | Boss: Herszt Zbójców — tył A-pose | `docs/assets-3d/concepts/boss_herszt/back.png` | `docs/assets-3d/concepts/boss_herszt/front.png` |
| 4.3a | Boss: Pradawny Topielec — przód A-pose | `docs/assets-3d/concepts/boss_pradawny_topielec/front.png` | *(brak)* |
| 4.3b | Boss: Pradawny Topielec — tył A-pose | `docs/assets-3d/concepts/boss_pradawny_topielec/back.png` | `docs/assets-3d/concepts/boss_pradawny_topielec/front.png` |
| 4.4a | Boss: Dowódca Cesarskiej Obławy — przód A-pose | `docs/assets-3d/concepts/boss_dowodca_oblawy/front.png` | *(brak)* |
| 4.4b | Boss: Dowódca Cesarskiej Obławy — tył A-pose | `docs/assets-3d/concepts/boss_dowodca_oblawy/back.png` | `docs/assets-3d/concepts/boss_dowodca_oblawy/front.png` |
| 4.5a | Boss: Zmora z Kopalni — przód A-pose | `docs/assets-3d/concepts/boss_zmora_kopalni/front.png` | *(brak)* |
| 4.5b | Boss: Zmora z Kopalni — tył A-pose | `docs/assets-3d/concepts/boss_zmora_kopalni/back.png` | `docs/assets-3d/concepts/boss_zmora_kopalni/front.png` |

### Partia 5 — 9 Kluczowych NPC Fabularnych Tier 1 & Istota (18)

| ID | Ujęcie | Ścieżka wynikowa od katalogu projektu | Referencja dla ujęcia |
| --- | --- | --- | --- |
| 5.1a | Istota zza Gwiazd — przód A-pose | `docs/assets-3d/concepts/istota_aa/front.png` | `src/game/assets/portraits/portret_istota.webp` |
| 5.1b | Istota zza Gwiazd — tył A-pose | `docs/assets-3d/concepts/istota_aa/back.png` | `docs/assets-3d/concepts/istota_aa/front.png` |
| 5.2a | Ragnosława — przód A-pose | `docs/assets-3d/concepts/wojowniczka_aa/front.png` | `src/game/assets/portraits/portret_ragnoslawa.webp` |
| 5.2b | Ragnosława — tył A-pose | `docs/assets-3d/concepts/wojowniczka_aa/back.png` | `docs/assets-3d/concepts/wojowniczka_aa/front.png` |
| 5.3a | Mistrz Gnieworad — przód A-pose | `docs/assets-3d/concepts/mistrz_szkoly_aa/front.png` | `src/game/assets/portraits/portret_gnieworad.webp` |
| 5.3b | Mistrz Gnieworad — tył A-pose | `docs/assets-3d/concepts/mistrz_szkoly_aa/back.png` | `docs/assets-3d/concepts/mistrz_szkoly_aa/front.png` |
| 5.4a | Skarimir — przód A-pose | `docs/assets-3d/concepts/skarimir_aa/front.png` | `src/game/assets/portraits/portret_skarimir.webp` |
| 5.4b | Skarimir — tył A-pose | `docs/assets-3d/concepts/skarimir_aa/back.png` | `docs/assets-3d/concepts/skarimir_aa/front.png` |
| 5.5a | Wojmir — przód A-pose | `docs/assets-3d/concepts/wojmir_aa/front.png` | `src/game/assets/portraits/portret_wojmir.webp` |
| 5.5b | Wojmir — tył A-pose | `docs/assets-3d/concepts/wojmir_aa/back.png` | `docs/assets-3d/concepts/wojmir_aa/front.png` |
| 5.6a | Kurier w Czerwonym Płaszczu — przód A-pose | `docs/assets-3d/concepts/kurier_aa/front.png` | `src/game/assets/portraits/portret_kurier.webp` |
| 5.6b | Kurier w Czerwonym Płaszczu — tył A-pose | `docs/assets-3d/concepts/kurier_aa/back.png` | `docs/assets-3d/concepts/kurier_aa/front.png` |
| 5.7a | Kowal Zbych — przód A-pose | `docs/assets-3d/concepts/kowal_aa/front.png` | `src/game/assets/portraits/portret_kowal.webp` |
| 5.7b | Kowal Zbych — tył A-pose | `docs/assets-3d/concepts/kowal_aa/back.png` | `docs/assets-3d/concepts/kowal_aa/front.png` |
| 5.8a | Karczmarz Wrzosek — przód A-pose | `docs/assets-3d/concepts/karczmarz_aa/front.png` | `src/game/assets/portraits/portret_wrzosek.webp` |
| 5.8b | Karczmarz Wrzosek — tył A-pose | `docs/assets-3d/concepts/karczmarz_aa/back.png` | `docs/assets-3d/concepts/karczmarz_aa/front.png` |
| 5.9a | Córka Borka — przód A-pose | `docs/assets-3d/concepts/corka_borka_aa/front.png` | `src/game/assets/portraits/portret_corka.webp` |
| 5.9b | Córka Borka — tył A-pose | `docs/assets-3d/concepts/corka_borka_aa/back.png` | `docs/assets-3d/concepts/corka_borka_aa/front.png` |

### Partia 6A — 6 Archetypów NPC Świata (12)

| ID | Ujęcie | Ścieżka wynikowa od katalogu projektu | Referencja dla ujęcia |
| --- | --- | --- | --- |
| 6.1a | Strażnik / Komendant Wszebor — przód A-pose | `docs/assets-3d/concepts/straznik_aa/front.png` | `src/game/assets/portraits/portret_wszebor.webp` |
| 6.1b | Strażnik / Komendant Wszebor — tył A-pose | `docs/assets-3d/concepts/straznik_aa/back.png` | `docs/assets-3d/concepts/straznik_aa/front.png` |
| 6.2a | Bandyta / Maruder / Kłusownik — przód A-pose | `docs/assets-3d/concepts/bandyta_aa/front.png` | `docs/assets-3d/wzorce/hero_ostrze_sword/front.png` *(wzorzec stylu)* |
| 6.2b | Bandyta / Maruder / Kłusownik — tył A-pose | `docs/assets-3d/concepts/bandyta_aa/back.png` | `docs/assets-3d/concepts/bandyta_aa/front.png` |
| 6.3a | Kupiec Ostromir / Kwatermistrz — przód A-pose | `docs/assets-3d/concepts/kupiec_aa/front.png` | `src/game/assets/portraits/portret_ostromir.webp` |
| 6.3b | Kupiec Ostromir / Kwatermistrz — tył A-pose | `docs/assets-3d/concepts/kupiec_aa/back.png` | `docs/assets-3d/concepts/kupiec_aa/front.png` |
| 6.4a | Żona Borka / Zielarka / Wieśniaczka — przód A-pose | `docs/assets-3d/concepts/kobieta_wies_aa/front.png` | `src/game/assets/portraits/portret_zona_borka.webp` |
| 6.4b | Żona Borka / Zielarka / Wieśniaczka — tył A-pose | `docs/assets-3d/concepts/kobieta_wies_aa/back.png` | `docs/assets-3d/concepts/kobieta_wies_aa/front.png` |
| 6.5a | Wieśniak / Osadnik / Pielgrzym / Górnik — przód A-pose | `docs/assets-3d/concepts/wiesniak_aa/front.png` | `src/game/assets/portraits/portret_pielgrzym.webp` |
| 6.5b | Wieśniak / Osadnik / Pielgrzym / Górnik — tył A-pose | `docs/assets-3d/concepts/wiesniak_aa/back.png` | `docs/assets-3d/concepts/wiesniak_aa/front.png` |
| 6.6a | Zwiadowca / Leśniczy / Wędrowiec — przód A-pose | `docs/assets-3d/concepts/zwiadowca_aa/front.png` | `src/game/assets/portraits/portret_zwiadowcy.webp` |
| 6.6b | Zwiadowca / Leśniczy / Wędrowiec — tył A-pose | `docs/assets-3d/concepts/zwiadowca_aa/back.png` | `docs/assets-3d/concepts/zwiadowca_aa/front.png` |

### Partia 6B — 2 Dodatkowe Bronie + 4 Hero Props 3D (10)

| ID | Ujęcie | Ścieżka wynikowa od katalogu projektu | Referencja dla ujęcia |
| --- | --- | --- | --- |
| 6.6c | Młot Kowalski Zbycha | `docs/assets-3d/concepts/weapon_hammer_smith/front.png` | `docs/assets-3d/concepts/weapon_axe_slavic/front.png` *(wzorzec stylu)* |
| 6.6d | Słowiański Łuk Myśliwski | `docs/assets-3d/concepts/weapon_bow_hunter/front.png` | `docs/assets-3d/concepts/weapon_spear_aiel/front.png` *(wzorzec stylu)* |
| 6.7a | Ołtarz Gwiezdnego Żelaza — przód | `docs/assets-3d/concepts/prop_oltarz_runiczny/front.png` | *(brak)* |
| 6.7b | Ołtarz Gwiezdnego Żelaza — tył | `docs/assets-3d/concepts/prop_oltarz_runiczny/back.png` | `docs/assets-3d/concepts/prop_oltarz_runiczny/front.png` |
| 6.8a | Brama / Słup Graniczny Szlaku — przód | `docs/assets-3d/concepts/prop_brama_szlaku/front.png` | *(brak)* |
| 6.8b | Brama / Słup Graniczny Szlaku — tył | `docs/assets-3d/concepts/prop_brama_szlaku/back.png` | `docs/assets-3d/concepts/prop_brama_szlaku/front.png` |
| 6.9a | Manekin Treningowy Szkoły Ostrzy — przód | `docs/assets-3d/concepts/prop_manekin_treningowy/front.png` | *(brak)* |
| 6.9b | Manekin Treningowy Szkoły Ostrzy — tył | `docs/assets-3d/concepts/prop_manekin_treningowy/back.png` | `docs/assets-3d/concepts/prop_manekin_treningowy/front.png` |
| 6.10a | Wóz Kupiecki — 3/4 przód | `docs/assets-3d/concepts/prop_woz_kupiecki/front.png` | *(brak)* |
| 6.10b | Wóz Kupiecki — tył | `docs/assets-3d/concepts/prop_woz_kupiecki/back.png` | `docs/assets-3d/concepts/prop_woz_kupiecki/front.png` |

