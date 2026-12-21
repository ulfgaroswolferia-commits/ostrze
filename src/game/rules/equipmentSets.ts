import type { OriginGameData, OstrzeGameState } from '../data/originTypes';

export interface EquipmentSetTierDef {
  piecesRequired: number;
  summary: string;
  modifiers: Record<string, number>;
}

export interface EquipmentSetDef {
  id: string;
  name: string;
  flavor: string;
  /** Base item IDs belonging to this set (upgraded _u1/_u2 and +1/+2/+3 variants automatically match). */
  memberBaseIds: readonly string[];
  tiers: readonly EquipmentSetTierDef[];
}

export interface ActiveEquipmentSetStatus {
  set: EquipmentSetDef;
  equippedCount: number;
  matchedItemIds: string[];
  unlockedTiers: EquipmentSetTierDef[];
  nextTier: EquipmentSetTierDef | null;
  combinedModifiers: Record<string, number>;
}

export const EQUIPMENT_SETS: readonly EquipmentSetDef[] = [
  {
    id: 'straz_wilczego_brodu',
    name: 'Rynsztunek Straży Wilczego Brodu',
    flavor: 'Kute w palisadzie żelazo i ciężkie buty wartowników z Pogórza.',
    memberBaseIds: [
      'kolczuga_straznicza',
      'helm_straznika',
      'buty_straznika',
      'miecz_straznika',
      'para_wloczni_strazniczych'
    ],
    tiers: [
      {
        piecesRequired: 2,
        summary: '+1 Pancerz, +8 maks. HP',
        modifiers: { armor: 1, hpMax: 8 }
      },
      {
        piecesRequired: 3,
        summary: '+2 Pancerz, +10 Obrona, +15% odp. Ogłuszenie',
        modifiers: { armor: 2, defense: 10, resist_ogluszenie: 15 }
      }
    ]
  },
  {
    id: 'zwiadowca_pogorza',
    name: 'Strój Zwiadowcy z Pogórza',
    flavor: 'Cichy krok, pewna cięciwa i płaszcz stapiający się z leśnym cieniem.',
    memberBaseIds: [
      'kaptur_mysliwego',
      'rekawice_lucznicze',
      'plaszcz_lowczy',
      'kurta_skorzana',
      'luk_mysliwski',
      'luk_wojenny'
    ],
    tiers: [
      {
        piecesRequired: 2,
        summary: '+8% Kryt, +2 Inicjatywa',
        modifiers: { critChance: 8, initiative: 2 }
      },
      {
        piecesRequired: 3,
        summary: '+10 Strzelecka, +10 Skradanie, +1 PA',
        modifiers: { strzelecka: 10, skradanie: 10, ap: 1 }
      }
    ]
  },
  {
    id: 'weteran_szlaku',
    name: 'Pancerz Weterana Szlaku',
    flavor: 'Ciężka stal sprawdzona w boju na trakcie i w kopalniach Głuszu.',
    memberBaseIds: [
      'polpancerz',
      'kolczuga',
      'helm_zelazny',
      'rekawice_kolcze',
      'nagolenniki',
      'pas_zolnierski'
    ],
    tiers: [
      {
        piecesRequired: 2,
        summary: '+2 Obrażenia, +1 Pancerz',
        modifiers: { damage: 2, armor: 1 }
      },
      {
        piecesRequired: 3,
        summary: '+12 maks. HP, +5% Trafienie wręcz, +15% odp. Strach',
        modifiers: { hpMax: 12, meleeHitChance: 5, resist_strach: 15 }
      }
    ]
  },
  {
    id: 'wedrowiec_szkoly',
    name: 'Odzienie Wędrowca Szkoły Ostrzy',
    flavor: 'Lekki, dopasowany strój absolwenta Brzeziny gotowego na długą drogę.',
    memberBaseIds: [
      'kaftan_przeszywany',
      'kaftan_wlocznika',
      'plaszcz_wedrowca',
      'buty_wedrowca',
      'pas_ladownice',
      'miecz_krotki',
      'para_wloczni'
    ],
    tiers: [
      {
        piecesRequired: 2,
        summary: '+10 Obrona, +10 Udźwig',
        modifiers: { defense: 10, carry: 10 }
      },
      {
        piecesRequired: 3,
        summary: '+1 PA, +2 Inicjatywa, +8% Kryt',
        modifiers: { ap: 1, initiative: 2, critChance: 8 }
      }
    ]
  },
  {
    id: 'gwiezdny_obserwator',
    name: 'Rynsztunek Gwiezdnego Obserwatora',
    flavor: 'Artefakty ze Szklanego Wzgórza i Krypty Astrolabium — rezonują z gwiezdnym metalem.',
    memberBaseIds: [
      'plaszcz_obserwatora',
      'rekawice_szklane',
      'helm_astrolabium',
      'ostrze_gwiazd_bogdana',
      'ostrze_gwiazd_surowe',
      'para_gwiazd_bogdana',
      'para_gwiazd_surowa'
    ],
    tiers: [
      {
        piecesRequired: 2,
        summary: '+12% Kryt, +2 Pancerz, +10 Wiedza tajemna',
        modifiers: { critChance: 12, armor: 2, wiedza_tajemna: 10 }
      },
      {
        piecesRequired: 3,
        summary: '+1 PA, +15 Obrona, +3 Obrażenia, +20% odp. Strach',
        modifiers: { ap: 1, defense: 15, damage: 3, resist_strach: 20 }
      }
    ]
  },
  {
    id: 'weteran_frontu',
    name: 'Rynsztunek Weterana Frontu',
    flavor: 'Stal i woskowana skóra ze strefy wojny nad rzeką Szarą — stworzone pod ogień rusznic.',
    memberBaseIds: [
      'helm_pikiniera',
      'plaszcz_sapera',
      'napiersnik_chorazego',
      'rusznica',
      'pistolet_wojskowy',
      'kusza_cesarska'
    ],
    tiers: [
      {
        piecesRequired: 2,
        summary: '+2 Pancerz, +12 maks. HP, +10 Strzelecka',
        modifiers: { armor: 2, hpMax: 12, strzelecka: 10 }
      },
      {
        piecesRequired: 3,
        summary: '+1 PA, +3 Obrażenia, +15% odp. Ogłuszenie, +15% odp. Strach',
        modifiers: { ap: 1, damage: 3, resist_ogluszenie: 15, resist_strach: 15 }
      }
    ]
  },
  {
    id: 'cien_ulfgrodu',
    name: 'Rynsztunek Cienia Ulfgrodu',
    flavor: 'Cichy strój zaułków, wodociągów i dachów cesarskiej stolicy.',
    memberBaseIds: [
      'kaptur_cienia_ulfgrodu',
      'rekawice_szklarza',
      'plaszcz_wodociagow',
      'sztylet_zbojecki',
      'miecz_mistrza',
      'para_wloczni_kutych'
    ],
    tiers: [
      {
        piecesRequired: 2,
        summary: '+15 Skradanie, +10% Kryt, +2 Inicjatywa',
        modifiers: { skradanie: 15, critChance: 10, initiative: 2 }
      },
      {
        piecesRequired: 3,
        summary: '+1 PA, +15 Obrona, +3 Obrażenia, +15 Wymowa',
        modifiers: { ap: 1, defense: 15, damage: 3, wymowa: 15 }
      }
    ]
  },
  {
    id: 'zeglarz_jarnowa',
    name: 'Rynsztunek Żeglarza z Jarnowa',
    flavor: 'Hartowany sztormem i solą rynsztunek wyspiarzy z Przystani Jarnowo.',
    memberBaseIds: [
      'kurtka_szypra',
      'buty_morskie_jarnowa',
      'pas_kapitana_floty',
      'rusznica',
      'ostrze_gwiazd_bogdana',
      'para_gwiazd_bogdana'
    ],
    tiers: [
      {
        piecesRequired: 2,
        summary: '+2 Pancerz, +12 Obrona, +3 Inicjatywa',
        modifiers: { armor: 2, defense: 12, initiative: 3 }
      },
      {
        piecesRequired: 3,
        summary: '+1 PA, +4 Obrażenia, +15% Kryt, +20% odp. Strach',
        modifiers: { ap: 1, damage: 4, critChance: 15, resist_strach: 20 }
      }
    ]
  }
];

export function normalizeBaseItemId(itemId: string): string {
  return itemId.replace(/_u[12]$/, '');
}

export function findEquipmentSetForItem(itemId: string): EquipmentSetDef | null {
  const baseId = normalizeBaseItemId(itemId);
  return EQUIPMENT_SETS.find((s) => s.memberBaseIds.includes(baseId)) ?? null;
}

export function findEquipmentSetsForItem(itemId: string): EquipmentSetDef[] {
  const baseId = normalizeBaseItemId(itemId);
  return EQUIPMENT_SETS.filter((s) => s.memberBaseIds.includes(baseId));
}

export function getActiveEquipmentSets(
  state: OstrzeGameState,
  _data?: OriginGameData
): ActiveEquipmentSetStatus[] {
  const equipped = state.inventory?.equipped ?? {};
  const activeItemIds = Object.entries(equipped)
    .filter(([slot, id]) => Boolean(id) && slot !== 'bron_zapas' && slot !== 'bron_druga')
    .map(([, id]) => id as string);

  const results: ActiveEquipmentSetStatus[] = [];

  for (const set of EQUIPMENT_SETS) {
    const matchedItemIds: string[] = [];
    const seenBase = new Set<string>();
    for (const itemId of activeItemIds) {
      const baseId = normalizeBaseItemId(itemId);
      if (set.memberBaseIds.includes(baseId) && !seenBase.has(baseId)) {
        seenBase.add(baseId);
        matchedItemIds.push(itemId);
      }
    }
    if (matchedItemIds.length === 0) continue;

    const unlockedTiers = set.tiers.filter((t) => matchedItemIds.length >= t.piecesRequired);
    const nextTier = set.tiers.find((t) => matchedItemIds.length < t.piecesRequired) ?? null;
    const combinedModifiers: Record<string, number> = {};
    for (const tier of unlockedTiers) {
      for (const [k, v] of Object.entries(tier.modifiers)) {
        combinedModifiers[k] = (combinedModifiers[k] ?? 0) + v;
      }
    }

    results.push({
      set,
      equippedCount: matchedItemIds.length,
      matchedItemIds,
      unlockedTiers,
      nextTier,
      combinedModifiers
    });
  }

  return results;
}

/**
 * Aggregates all active set tier modifiers plus the 'mistrz_rynsztunku' perk synergy
 * (+1 armor, +6 hpMax when any set bonus is active).
 */
export function getEquipmentSetSummaryModifiers(
  state: OstrzeGameState,
  data?: OriginGameData
): Record<string, number> {
  const activeSets = getActiveEquipmentSets(state, data);
  const total: Record<string, number> = {};
  let hasAnyActiveTier = false;

  for (const status of activeSets) {
    if (status.unlockedTiers.length > 0) {
      hasAnyActiveTier = true;
      for (const [k, v] of Object.entries(status.combinedModifiers)) {
        total[k] = (total[k] ?? 0) + v;
      }
    }
  }

  if (hasAnyActiveTier && state.character?.perks.includes('mistrz_rynsztunku')) {
    total.armor = (total.armor ?? 0) + 1;
    total.hpMax = (total.hpMax ?? 0) + 6;
  }

  return total;
}
