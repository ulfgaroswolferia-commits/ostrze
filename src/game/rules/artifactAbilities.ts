import type { OstrzeGameState } from '../data/originTypes';

export type ArtifactAbilityId =
  | 'iskry'
  | 'powrot_do_reki'
  | 'rozblysk_gwiazd'
  | 'plonace_ostrze'
  | 'zaslona_zmierzchu';

export interface ArtifactAbilityDef {
  id: ArtifactAbilityId;
  sourceItemId: string;
  name: string;
  shortLabel: string;
  icon: string;
  description: string;
  apCost: number;
  cooldownRounds: number;
  targetMode: 'self' | 'enemy';
  rangeTiles?: number;
  damage?: [number, number];
  damageType?: 'gwiezdne';
  ignoresArmor?: boolean;
  selfEffectId?: 'ostrze_ognia' | 'zaslona' | 'wracajacy_grot';
  selfEffectDuration?: number;
  enemyStatusId?: 'ogluszenie' | 'krwawienie';
  enemyStatusChance?: number;
}

export const ARTIFACT_ABILITIES: Readonly<Record<ArtifactAbilityId, ArtifactAbilityDef>> = {
  iskry: {
    id: 'iskry',
    sourceItemId: 'para_gwiazd_bogdana',
    name: 'Iskry Gwiazd',
    shortLabel: 'Iskry',
    icon: '✨',
    description:
      'Groty sypią iskrami w wybranego wroga: 6–10 obrażeń gwiezdnych (zawsze trafia, omija pancerz, 35% ogłuszenia).',
    apCost: 3,
    cooldownRounds: 3,
    targetMode: 'enemy',
    rangeTiles: 5.0,
    damage: [6, 10],
    damageType: 'gwiezdne',
    ignoresArmor: true,
    enemyStatusId: 'ogluszenie',
    enemyStatusChance: 35
  },
  powrot_do_reki: {
    id: 'powrot_do_reki',
    sourceItemId: 'para_gwiazd_bogdana',
    name: 'Powrót do ręki',
    shortLabel: 'Powrót',
    icon: '🌀',
    description: 'Włócznia wraca w locie i zasłania cię przed ciosem: +15 Obrony na 1 turę.',
    apCost: 1,
    cooldownRounds: 3,
    targetMode: 'self',
    selfEffectId: 'wracajacy_grot',
    selfEffectDuration: 1
  },
  rozblysk_gwiazd: {
    id: 'rozblysk_gwiazd',
    sourceItemId: 'ostrze_gwiazd_bogdana',
    name: 'Rozbłysk Gwiazd',
    shortLabel: 'Rozbłysk',
    icon: '🌟',
    description:
      'Gwiezdna klinga wyzwala impuls energii: 7–11 obrażeń gwiezdnych (zawsze trafia, omija pancerz, 35% krwawienia).',
    apCost: 3,
    cooldownRounds: 3,
    targetMode: 'enemy',
    rangeTiles: 2.5,
    damage: [7, 11],
    damageType: 'gwiezdne',
    ignoresArmor: true,
    enemyStatusId: 'krwawienie',
    enemyStatusChance: 35
  },
  plonace_ostrze: {
    id: 'plonace_ostrze',
    sourceItemId: 'kamien_zmierzchu',
    name: 'Płonące Ostrze',
    shortLabel: 'Płomień',
    icon: '🔥',
    description: 'Kamień Zmierzchu rozpala broń: +3 obrażenia od ognia przez 3 tury.',
    apCost: 2,
    cooldownRounds: 3,
    targetMode: 'self',
    selfEffectId: 'ostrze_ognia',
    selfEffectDuration: 3
  },
  zaslona_zmierzchu: {
    id: 'zaslona_zmierzchu',
    sourceItemId: 'kamien_zmierzchu',
    name: 'Zasłona Zmierzchu',
    shortLabel: 'Zasłona',
    icon: '🌑',
    description: 'Mroczna zasłona tłumi każdy cios: -40% otrzymywanych obrażeń przez 3 tury.',
    apCost: 4,
    cooldownRounds: 3,
    targetMode: 'self',
    selfEffectId: 'zaslona',
    selfEffectDuration: 3
  }
};

/**
 * Resolves up to 2 active artifact maneuvers for the combat bar ([8] and [9]),
 * combining equipped Star-Iron weapon abilities with Kamień Zmierzchu talisman abilities.
 */
export function resolveEquippedArtifactAbilities(
  state: OstrzeGameState | null
): ArtifactAbilityDef[] {
  const eq = state?.inventory?.equipped;
  if (!eq) return [];

  const weaponAbilities: ArtifactAbilityDef[] = [];
  if (eq.bron === 'para_gwiazd_bogdana') {
    weaponAbilities.push(ARTIFACT_ABILITIES.iskry, ARTIFACT_ABILITIES.powrot_do_reki);
  } else if (eq.bron === 'ostrze_gwiazd_bogdana') {
    weaponAbilities.push(ARTIFACT_ABILITIES.rozblysk_gwiazd);
  }

  const talismanAbilities: ArtifactAbilityDef[] = [];
  if (eq.talizman === 'kamien_zmierzchu') {
    talismanAbilities.push(ARTIFACT_ABILITIES.plonace_ostrze, ARTIFACT_ABILITIES.zaslona_zmierzchu);
  }

  if (weaponAbilities.length > 0 && talismanAbilities.length > 0) {
    // Pair weapon signature strike with Kamień Zmierzchu's defensive Zasłona Zmierzchu
    return [weaponAbilities[0], ARTIFACT_ABILITIES.zaslona_zmierzchu];
  }
  return weaponAbilities.length > 0 ? weaponAbilities.slice(0, 2) : talismanAbilities.slice(0, 2);
}
