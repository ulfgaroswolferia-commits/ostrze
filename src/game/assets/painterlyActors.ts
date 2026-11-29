/// <reference types="vite/client" />
import {
  registerCustomActorSprite,
  type CustomActorSpriteSpec
} from '@ulf/renderer/isoSceneView';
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
 */
export const REQUIRED_PAINTERLY_ACTORS: readonly PainterlyActorBlueprint[] = [
  // 6 Slavic Beasts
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

  // Human Archetypes (Player + Companions + NPCs + Bandits)
  {
    key: 'bohater_ostrze',
    label: 'Główny Bohater (Adept Szkoły Ostrzy)',
    targetHeightPx: 88,
    anchorY: 0.89,
    defaultFacing: 'right',
    matcher: (a) => Boolean(a.isPlayer)
  },
  {
    key: 'mistrz_szkoly',
    label: 'Mistrz Gnieworad / Instruktor Radogost',
    targetHeightPx: 90,
    anchorY: 0.89,
    defaultFacing: 'right',
    matcher: (a) => /gnieworad|radogost|instruktor|mistrz/i.test(`${a.id} ${a.name ?? ''}`)
  },
  {
    key: 'straznik',
    label: 'Strażnik / Komendant Wszebor',
    targetHeightPx: 88,
    anchorY: 0.89,
    defaultFacing: 'right',
    matcher: (a) => /straz|straż|wszebor|komendant|wartownik/i.test(`${a.id} ${a.name ?? ''}`)
  },
  {
    key: 'bandyta',
    label: 'Bandyta / Maruder / Rozbójnik',
    targetHeightPx: 86,
    anchorY: 0.89,
    defaultFacing: 'right',
    matcher: (a) => /bandyt|maruder|rozbój|zbój|herszt|najemnik/i.test(`${a.id} ${a.name ?? ''}`)
  },
  {
    key: 'kupiec',
    label: 'Kupiec Ostromir / Karczmarz / Rzemieślnik',
    targetHeightPx: 86,
    anchorY: 0.89,
    defaultFacing: 'right',
    matcher: (a) => /ostromir|kupiec|wrzosek|karczmarz|kowal|zbych|szkarad|dobrogost/i.test(`${a.id} ${a.name ?? ''}`)
  },
  {
    key: 'wiesniak',
    label: 'Wieśniak / Osadnik / Pielgrzym',
    targetHeightPx: 84,
    anchorY: 0.89,
    defaultFacing: 'right',
    matcher: (a) => /wiesniak|wieśniak|chłop|osadnik|pielgrzym|wędrowiec|drwal|młynarz/i.test(`${a.id} ${a.name ?? ''}`)
  }
];

// Auto-discover any baked 4-directional actor WebPs in src/game/assets/actors/*_(front|back).webp
const ACTOR_WEBP_MODULES = import.meta.glob<string>('./actors/*.webp', {
  eager: true,
  import: 'default'
});

const ACTOR_URLS_BY_FILE: Record<string, string> = {};
for (const [filePath, url] of Object.entries(ACTOR_WEBP_MODULES)) {
  const fileName = filePath.split(/[\\/]/).pop() ?? '';
  const stem = fileName.replace(/\.webp$/i, '');
  if (stem) {
    ACTOR_URLS_BY_FILE[stem] = url;
  }
}

export function registerOstrzePainterlyActors(): void {
  for (const bp of REQUIRED_PAINTERLY_ACTORS) {
    const frontUrl = ACTOR_URLS_BY_FILE[`${bp.key}_front`];
    if (!frontUrl) continue;
    const backUrl = ACTOR_URLS_BY_FILE[`${bp.key}_back`];
    registerCustomActorSprite({
      frontUrl,
      backUrl,
      anchorX: 0.5,
      anchorY: bp.anchorY,
      targetHeightPx: bp.targetHeightPx,
      defaultFacing: bp.defaultFacing,
      keyOutWhiteBackground: false,
      matcher: bp.matcher
    });
  }
}
