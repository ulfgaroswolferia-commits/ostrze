/// <reference types="vite/client" />
import {
  registerAmbientCrow3DSpec,
  registerAmbientFauna3DSpec,
  registerCustomActorSprite,
  type CustomActorSpriteSpec
} from '@ulf/renderer/isoSceneView';
import { resolveBlender3DActorSpec } from './blender3dActors';
import {
  isBlednikRecipe,
  isBoarRecipe,
  isDogRecipe,
  isSkrzatRecipe,
  isViperRecipe,
  isWolfRecipe
} from './beastSprites';

export interface PainterlyActorBlueprint {
  key: string;
  label: string;
  targetHeightPx: number;
  anchorY: number;
  defaultFacing: 'left' | 'right';
  matcher: CustomActorSpriteSpec['matcher'];
}

/**
 * Manifest of all planned 4-directional (front + back, L/R mirrored) painterly actor sprites (Stage D).
 * Drop pre-baked transparent WebPs into `src/game/assets/actors/<key>_front.webp` and `<key>_back.webp`
 * and they will automatically activate with full engine stride/lunge/breathing/recoil animations.
 *
 * Covers 100% of actors across all 21 maps:
 * - 3 hero weapon classes (bohater_miecz, bohater_wlocznia, bohater_luk)
 * - 8 Slavic beasts & supernatural foes (wilk, pies, dzik, zmija, blednik, skrzat, utopiec, upior)
 * - 8 human / unique NPC archetypes (mistrz_szkoly, straznik, bandyta, kupiec, wiesniak, kobieta_wies, wojowniczka, istota)
 */
export const REQUIRED_PAINTERLY_ACTORS: readonly PainterlyActorBlueprint[] = [
  // 5 Unique Story Bosses (Batch 4, Tier S 256px — matched before generic enemy archetypes)
  {
    key: 'boss_basior',
    label: 'Basior z Wąwozu (Boss)',
    targetHeightPx: 82,
    anchorY: 0.808,
    defaultFacing: 'right',
    matcher: (a) => !a.isPlayer && /basior/i.test(`${a.id} ${a.name ?? ''}`)
  },
  {
    key: 'boss_dowodca_oblawy',
    label: 'Herszt Dowódca Obławy (Boss)',
    targetHeightPx: 100,
    anchorY: 0.844,
    defaultFacing: 'right',
    matcher: (a) =>
      !a.isPlayer && /dowodca.*oblaw|dowódca.*obław|enemy_oblawa_dowodca/i.test(`${a.id} ${a.name ?? ''}`)
  },
  {
    key: 'boss_herszt',
    label: 'Herszt Zbójców (Boss)',
    targetHeightPx: 98,
    anchorY: 0.84,
    defaultFacing: 'right',
    matcher: (a) => !a.isPlayer && /herszt/i.test(`${a.id} ${a.name ?? ''}`)
  },
  {
    key: 'boss_pradawny_topielec',
    label: 'Pradawny Topielec (Boss)',
    targetHeightPx: 102,
    anchorY: 0.847,
    defaultFacing: 'right',
    matcher: (a) => !a.isPlayer && /pradawny.*(topielec|utopiec)/i.test(`${a.id} ${a.name ?? ''}`)
  },
  {
    key: 'boss_zmora_kopalni',
    label: 'Zmora z Kopalni (Boss)',
    targetHeightPx: 106,
    anchorY: 0.838,
    defaultFacing: 'right',
    matcher: (a) =>
      !a.isPlayer && /zmora.*kopalni|enemy_kopalnia_zmora_boss/i.test(`${a.id} ${a.name ?? ''}`)
  },

  // 8 Slavic Beasts & Supernatural Foes
  {
    key: 'wilk',
    label: 'Wilk / Szary Basior',
    targetHeightPx: 68,
    anchorY: 0.86,
    defaultFacing: 'right',
    matcher: (a) => isWolfRecipe(a)
  },
  {
    key: 'pies',
    label: 'Pies Pasterski / Ogar',
    targetHeightPx: 62,
    anchorY: 0.86,
    defaultFacing: 'right',
    matcher: (a) => isDogRecipe(a)
  },
  {
    key: 'dzik',
    label: 'Dzik / Odyniec',
    targetHeightPx: 66,
    anchorY: 0.87,
    defaultFacing: 'right',
    matcher: (a) => isBoarRecipe(a)
  },
  {
    key: 'zmija',
    label: 'Żmija / Żmij Leśny',
    targetHeightPx: 54,
    anchorY: 0.85,
    defaultFacing: 'right',
    matcher: (a) => isViperRecipe(a)
  },
  {
    key: 'blednik',
    label: 'Błędnik / Ognik Bagienny',
    targetHeightPx: 76,
    anchorY: 0.84,
    defaultFacing: 'right',
    matcher: (a) => isBlednikRecipe(a)
  },
  {
    key: 'skrzat',
    label: 'Skrzat / Biesek Domowy',
    targetHeightPx: 58,
    anchorY: 0.88,
    defaultFacing: 'right',
    matcher: (a) => isSkrzatRecipe(a)
  },
  {
    key: 'utopiec',
    label: 'Utopiec / Topielec Bagienny',
    targetHeightPx: 84,
    anchorY: 0.88,
    defaultFacing: 'right',
    matcher: (a) => /utopiec|topielec|\bwodnik/i.test(`${a.id} ${a.name ?? ''}`)
  },
  {
    key: 'upior',
    label: 'Upiór Nocy / Zmora',
    targetHeightPx: 90,
    anchorY: 0.86,
    defaultFacing: 'right',
    matcher: (a) => /upior|upiór|zmora|zjawa|widmo/i.test(`${a.id} ${a.name ?? ''}`)
  },

  // 2 Hero Weapon Classes (Sword & Spear; bow is a secondary ranged weapon for both classes)
  {
    key: 'bohater_wlocznia',
    label: 'Bohater — Włóczniczka',
    targetHeightPx: 88,
    anchorY: 0.89,
    defaultFacing: 'right',
    matcher: (a) =>
      Boolean(a.isPlayer) &&
      (/staff|spear|wloczn|włóczn|drzewc/i.test(`${a.mainHand ?? ''} ${a.title ?? ''}`))
  },
  {
    key: 'bohater_miecz',
    label: 'Bohater — Szermierz / Miecz',
    targetHeightPx: 88,
    anchorY: 0.89,
    defaultFacing: 'right',
    matcher: (a) => Boolean(a.isPlayer)
  },

  // 6 Stage E Unique Story NPCs (Tier 1 — auto-activate when baked, otherwise fall back to Stage D archetypes below)
  {
    key: 'kurier',
    label: 'Kurier w Czerwonym Płaszczu',
    targetHeightPx: 86,
    anchorY: 0.89,
    defaultFacing: 'right',
    matcher: (a) => /kurier|goniec/i.test(`${a.id} ${a.name ?? ''}`)
  },
  {
    key: 'kowal',
    label: 'Kowal Zbych',
    targetHeightPx: 88,
    anchorY: 0.89,
    defaultFacing: 'right',
    matcher: (a) => !a.id.startsWith('enemy_') && /zbych|kowal_polowy|kowal_wyspy/i.test(`${a.id} ${a.name ?? ''}`)
  },
  {
    key: 'karczmarz',
    label: 'Karczmarz Wrzosek',
    targetHeightPx: 86,
    anchorY: 0.89,
    defaultFacing: 'right',
    matcher: (a) => !a.id.startsWith('enemy_') && /wrzosek|hjalmar/i.test(`${a.id} ${a.name ?? ''}`)
  },
  {
    key: 'corka_borka',
    label: 'Córka Borka',
    targetHeightPx: 72,
    anchorY: 0.89,
    defaultFacing: 'right',
    matcher: (a) =>
      /corka_borka|corka_straznika|córka borka|córka strażnika/i.test(`${a.id} ${a.name ?? ''}`)
  },
  {
    key: 'skarimir',
    label: 'Skarimir (Adept · Miecz)',
    targetHeightPx: 88,
    anchorY: 0.89,
    defaultFacing: 'right',
    matcher: (a) => /skarimir/i.test(`${a.id} ${a.name ?? ''}`)
  },
  {
    key: 'wojmir',
    label: 'Wojmir (Adept · Pisarczyk)',
    targetHeightPx: 84,
    anchorY: 0.89,
    defaultFacing: 'right',
    matcher: (a) => /wojmir/i.test(`${a.id} ${a.name ?? ''}`)
  },

  // 8 Human & Unique NPC Archetypes
  {
    key: 'istota',
    label: 'Istota zza Gwiazd / Pełnomocnik Rdzenia (tymcz. 3D do Partii 8 Meshy)',
    targetHeightPx: 94,
    anchorY: 0.88,
    defaultFacing: 'right',
    matcher: (a) => /istot|pelnomocnik|pełnomocnik|niespiacy|nieśpiący|czarnego_szkla|sługa wiru|sluga_wiru|straznik_wiru/i.test(`${a.id} ${a.name ?? ''}`)
  },
  {
    key: 'wojowniczka',
    label: 'Ragnosława / Adeptka Szkoły Ostrzy',
    targetHeightPx: 86,
    anchorY: 0.89,
    defaultFacing: 'right',
    matcher: (a) => /ragnoslaw|ragnosław/i.test(`${a.id} ${a.name ?? ''}`)
  },
  {
    key: 'kobieta_wies',
    label: 'Żona Borka / Córka / Zielarka / Wieśniaczka',
    targetHeightPx: 82,
    anchorY: 0.89,
    defaultFacing: 'right',
    matcher: (a) =>
      /zona|żona|corka|córka|halina|zielarka|znachorka|wdowa|jaga|kobieta|borkowa|brygid|medyczk|dobromi|przekupk|siostra_ciszy|siostra domu ciszy|kamieniark|mieszczk/i.test(
        `${a.id} ${a.name ?? ''}`
      )
  },
  {
    key: 'mistrz_szkoly',
    label: 'Mistrz Gnieworad / Instruktor Radogost',
    targetHeightPx: 90,
    anchorY: 0.89,
    defaultFacing: 'right',
    matcher: (a) => {
      const sig = `${a.id} ${a.name ?? ''}`;
      if (/kwatermistrz/i.test(sig)) return false;
      return /gnieworad|radogost|instruktor|mistrz|hieronim/i.test(sig);
    }
  },
  {
    key: 'zwiadowca',
    label: 'Zwiadowca / Leśniczy / Gajowy / Smyk / Szyper',
    targetHeightPx: 86,
    anchorY: 0.89,
    defaultFacing: 'right',
    matcher: (a) =>
      /zwiadowc|lesniczy|leśnicz|gajow|trakt_ognisko|smyk|złodziejaszek|zlodziejaszek|przemyt|szyper/i.test(
        `${a.id} ${a.name ?? ''}`
      )
  },
  {
    key: 'straznik',
    label: 'Strażnik / Komendant Wszebor / Wartownik',
    targetHeightPx: 88,
    anchorY: 0.89,
    defaultFacing: 'right',
    matcher: (a) =>
      /straz|straż|wszebor|komendant|wartownik|skarimir|borek|kurier|zolnierz|żołnierz|pikinier|kusznik|kapitan|setnik|hauk|patrol|weszyciel|węszyciel|cesarz|hetman|kapral|gwardzist|sierzant|sierżant/i.test(
        `${a.id} ${a.name ?? ''}`
      )
  },
  {
    key: 'bandyta',
    label: 'Bandyta / Maruder / Kłusownik / Rabuś / Najemnik / Szuler',
    targetHeightPx: 86,
    anchorY: 0.89,
    defaultFacing: 'right',
    matcher: (a) =>
      /bandyt|maruder|rozbój|zbój|herszt|najemnik|rabus|rabuś|klusownik|kłusownik|lucznik|łucznik|oblawa|obława|kustosz|szeptacz|szabrownik|jarnowsk|strzelec|dezerter|rzezimieszek|kieszonkowiec|szuler|wlamywacz|włamywacz|korsarz|bosman/i.test(
        `${a.id} ${a.name ?? ''}`
      )
  },
  {
    key: 'kupiec',
    label: 'Kupiec Ostromir / Karczmarz / Kowal / Kwatermistrz / Pisarz',
    targetHeightPx: 86,
    anchorY: 0.89,
    defaultFacing: 'right',
    matcher: (a) =>
      /ostromir|kupiec|kramarz|wrzosek|karczmarz|kowal|zbych|bogdan|szkarad|dobrogost|soltys|sołtys|dozorca|kwatermistrz|zold_garnizonu|kantyna|kantynier|gospodarz|pisarz|urzednik|urzędnik|skarbnik|piekarz|herold|alchemik|astronom|gwidon/i.test(
        `${a.id} ${a.name ?? ''}`
      )
  },
  {
    key: 'wiesniak',
    label: 'Wieśniak / Osadnik / Pielgrzym / Wojmir / Górnik / Cieśla',
    targetHeightPx: 84,
    anchorY: 0.89,
    defaultFacing: 'right',
    matcher: (a) =>
      /wiesniak|wieśniak|chłop|osadnik|pielgrzym|wędrowiec|drwal|młynarz|mlynarz|wojmir|ostap|czcibor|gniewosz|furman|kopacz|pasterz|pogorzelec|pustelnik|gornik|górnik|stach|slad|szlak|swiadek|ocalały|ocalaly|czeladnik|grabarz|ciesla|cieśla|stocznia_gwozdzie|uczen|uczeń|zbieracz|badacz|poganiacz|rybak|marynarz|tragarz|pomocnik|zlomiarz|złomiarz|niemow|ranni|dluznik|dłużnik|goniec|jaromir/i.test(
        `${a.id} ${a.name ?? ''}`
      )
  }
];

const BLENDER_3D_MODEL_BY_ACTOR_KEY: Record<string, string> = {
  boss_basior: 'boss_basior',
  boss_herszt: 'boss_herszt',
  boss_pradawny_topielec: 'boss_pradawny_topielec',
  boss_dowodca_oblawy: 'boss_dowodca_oblawy',
  boss_zmora_kopalni: 'boss_zmora_kopalni',
  wilk: 'wilk_aa',
  pies: 'pies_aa',
  dzik: 'dzik_aa',
  zmija: 'zmija_aa',
  skrzat: 'skrzat_aa',
  utopiec: 'utopiec_aa',
  blednik: 'blednik_aa',
  upior: 'upior_aa',
  bohater_miecz: 'hero_ostrze_sword',
  bohater_wlocznia: 'hero_ostrze_spear',
  istota: 'istota_aa',
  wojowniczka: 'wojowniczka_aa',
  mistrz_szkoly: 'mistrz_szkoly_aa',
  skarimir: 'skarimir_aa',
  wojmir: 'wojmir_aa',
  kurier: 'kurier_aa',
  kowal: 'kowal_aa',
  karczmarz: 'karczmarz_aa',
  corka_borka: 'corka_borka_aa',
  straznik: 'straznik_aa',
  bandyta: 'bandyta_aa',
  zwiadowca: 'zwiadowca_aa',
  kupiec: 'kupiec_aa',
  kobieta_wies: 'kobieta_wies_aa',
  wiesniak: 'wiesniak_aa'
};

export function registerOstrzePainterlyActors(): void {
  for (const bp of REQUIRED_PAINTERLY_ACTORS) {
    const blenderModelId = BLENDER_3D_MODEL_BY_ACTOR_KEY[bp.key];
    const spriteSheet3D = blenderModelId ? resolveBlender3DActorSpec(blenderModelId) : null;
    if (!spriteSheet3D) continue;
    registerCustomActorSprite({
      frontUrl: spriteSheet3D.clips.idle?.albedoUrl ?? '',
      spriteSheet3D,
      anchorX: 0.5,
      anchorY: bp.anchorY,
      targetHeightPx: bp.targetHeightPx,
      defaultFacing: bp.defaultFacing,
      keyOutWhiteBackground: false,
      matcher: bp.matcher
    });
  }

  // Automatically upgrade ambient perched fence crows & living ground fauna to 3D packs (Batch 2)
  registerAmbientCrow3DSpec(resolveBlender3DActorSpec('kruk_ostrze'));
  registerAmbientFauna3DSpec('rat', resolveBlender3DActorSpec('szczur_lochy'));
  registerAmbientFauna3DSpec('chicken', resolveBlender3DActorSpec('kura_wies'));
  registerAmbientFauna3DSpec('deer', resolveBlender3DActorSpec('jelonek_las'));
}
