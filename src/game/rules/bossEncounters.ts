import type { BossTelegraphKind } from './combatAi';

export type BossArchetypeId =
  | 'basior'
  | 'herszt_zbojcow'
  | 'pradawny_topielec'
  | 'dowodca_oblawy'
  | 'zmora_kopalni'
  | 'pelnomocnik_rdzenia'
  | 'kustosz_krypty'
  | 'setnik_hauk'
  | 'kapitan_fortu'
  | 'kapitan_weszycieli'
  | 'niespiacy_straznik'
  | 'straznik_czarnego_szkla'
  | 'korsarz_wrakow'
  | 'istota_wir';

export interface BossTelegraphMeta {
  kind: BossTelegraphKind;
  title: string;
  counterHint: string;
  floatingText: string;
  logMessage: string;
  radiusTiles: number;
  canBreakGuardInPhase2?: boolean;
}

/**
 * Returns true if a telegraphed boss strike shatters the player's Guard [G]
 * (Phase 2 bosses or Challenge difficulty elites/bosses).
 */
export function doesTelegraphBreakPlayerGuard(
  kind: BossTelegraphKind,
  isPhase2: boolean,
  isChallengeDifficulty: boolean
): boolean {
  if (!isPhase2 && !isChallengeDifficulty) return false;
  return kind === 'heavy_cleave' || kind === 'astral_rift' || kind === 'predator_leap';
}

export interface BossProfile {
  id: BossArchetypeId;
  title: string;
  phase2Name: string;
  phase2Bark: string;
  phase2Summary: string;
  primaryTelegraph: BossTelegraphKind;
  phase2Telegraph: BossTelegraphKind;
  phase1CooldownRounds: number;
  phase2CooldownRounds: number;
  summonsKind?: 'wilk' | 'zwiadowca';
}

export const BOSS_TELEGRAPH_META: Readonly<Record<BossTelegraphKind, BossTelegraphMeta>> = {
  predator_leap: {
    kind: 'predator_leap',
    title: 'Skok z Rozszarpaniem (3 k.)',
    counterHint: 'Użyj Gardy [G] na Ripostę albo ogłusz/odepchnij bestię!',
    floatingText: '⚠️ PRZYKUC DO SKOKU!',
    logMessage: '⚠️ Basior przywiera do ziemi przed Skokiem z Rozszarpaniem — postaw Gardę [G] lub ogłusz go!',
    radiusTiles: 3
  },
  heavy_cleave: {
    kind: 'heavy_cleave',
    title: 'Morderczy Zamach (1 k.)',
    counterHint: 'Postaw Gardę [G], odejdź ze strefy albo ogłusz bossa!',
    floatingText: '⚠️ BIERZE ZAMACH!',
    logMessage: '⚠️ Boss bierze potężny zamach — użyj Gardy [G], odejdź lub ogłusz go w swojej turze!',
    radiusTiles: 1
  },
  bog_surge: {
    kind: 'bog_surge',
    title: 'Bagienna Fala (2 k.)',
    counterHint: 'Wyjdź poza promień 2 kafli albo ogłusz Topielca!',
    floatingText: '⚠️ WZBIERA BAGIENNA FALA!',
    logMessage: '⚠️ Pradawny Topielec wzbiera trującą Bagienną Falę (2 k.) — ucieknij ze strefy lub ogłusz go!',
    radiusTiles: 2
  },
  rally_order: {
    kind: 'rally_order',
    title: 'Rozkaz Natarcia (+2 AP obstawie)',
    counterHint: 'Ogłusz Dowódcę, aby przerwać rozkaz, albo wykończ obstawę!',
    floatingText: '⚠️ WYDAJE ROZKAZ!',
    logMessage: '⚠️ Dowódca Obławy szykuje Rozkaz Natarcia (+2 AP dla oddziału) — ogłusz go, by przerwać!',
    radiusTiles: 1
  },
  terror_howl: {
    kind: 'terror_howl',
    title: 'Wycie Otchłani (2 k.)',
    counterHint: 'Ogłusz Zmorę (Garnek Huku / manewr) albo wyjdź poza 2 kafle!',
    floatingText: '⚠️ ZBIERA SIŁY DO WYCIA!',
    logMessage: '⚠️ Zjawa zbiera mroczną energię do Wycia Otchłani (2 k.) — ogłusz ją lub odejdź!',
    radiusTiles: 2
  },
  astral_rift: {
    kind: 'astral_rift',
    title: 'Widmowe Rozdarcie (przebija pancerz)',
    counterHint: 'Ogłusz Zmorę lub postaw Gardę [G] przed uderzeniem!',
    floatingText: '⚠️ ROZDARCIE GWIEZDNEGO ŻELAZA!',
    logMessage: '⚠️ Zmora skupia ostrze Gwiezdnego Żelaza do Widmowego Rozdarcia — ogłusz ją lub postaw Gardę!',
    radiusTiles: 2
  }
};

export const BOSS_PROFILES: Readonly<Record<BossArchetypeId, BossProfile>> = {
  basior: {
    id: 'basior',
    title: 'Alfa Watahy',
    phase2Name: 'ZEW WATAHY',
    phase2Bark: 'Głębokie wycie Basiora rozrywa las — z cienia nadbiega wataha!',
    phase2Summary: 'Posiłek wilka w następnej rundzie · +2 AP w kolejnej turze · wataha bez Strachu',
    primaryTelegraph: 'predator_leap',
    phase2Telegraph: 'predator_leap',
    phase1CooldownRounds: 3,
    phase2CooldownRounds: 2,
    summonsKind: 'wilk'
  },
  herszt_zbojcow: {
    id: 'herszt_zbojcow',
    title: 'Wódz Rozbójników',
    phase2Name: 'ŻELAZNA FURIA',
    phase2Bark: '„Dość zabaw! Zobaczysz, jak bije stary żołdak!”',
    phase2Summary: 'Natychmiastowa Garda (użyj [2]/[R] na Przełamanie!) · częstsze zamachy',
    primaryTelegraph: 'heavy_cleave',
    phase2Telegraph: 'heavy_cleave',
    phase1CooldownRounds: 3,
    phase2CooldownRounds: 2
  },
  pradawny_topielec: {
    id: 'pradawny_topielec',
    title: 'Kolos Szarej Wody',
    phase2Name: 'REGENERACJA MUŁU',
    phase2Bark: 'Czarne bagno wciąga rany Topielca, zasklepiając jego cielsko!',
    phase2Summary: 'Jednorazowo odnawia +15% HP (połowa mniej, jeśli Podpalony!)',
    primaryTelegraph: 'bog_surge',
    phase2Telegraph: 'bog_surge',
    phase1CooldownRounds: 3,
    phase2CooldownRounds: 2
  },
  dowodca_oblawy: {
    id: 'dowodca_oblawy',
    title: 'Oficer Cesarskiej Obławy',
    phase2Name: 'SZYK OFICERSKI',
    phase2Bark: '„Zewrzeć szyki! Zwiadowcy, oskrzydlić zbiega!”',
    phase2Summary: 'Posiłek zwiadowcy w następnej rundzie · natychmiastowa Garda · gotowy Rozkaz',
    primaryTelegraph: 'rally_order',
    phase2Telegraph: 'rally_order',
    phase1CooldownRounds: 3,
    phase2CooldownRounds: 2,
    summonsKind: 'zwiadowca'
  },
  zmora_kopalni: {
    id: 'zmora_kopalni',
    title: 'Widmo Gwiezdnego Żelaza',
    phase2Name: 'PRZEBUDZENIE GWIEZDNEGO ŻELAZA',
    phase2Bark: 'Czarne odłamki rozbłyskują zimnym ogniem — Zmora przenika przez cień!',
    phase2Summary: 'Przeskok cienia (zrywa zwarcie) · odblokowane Widmowe Rozdarcie co 2 rundy',
    primaryTelegraph: 'terror_howl',
    phase2Telegraph: 'astral_rift',
    phase1CooldownRounds: 3,
    phase2CooldownRounds: 2
  },
  pelnomocnik_rdzenia: {
    id: 'pelnomocnik_rdzenia',
    title: 'Pełnomocnik Rdzenia',
    phase2Name: 'PRZECIĄŻENIE RDZENIA STACJI',
    phase2Bark: 'Szkło wokół stacji wpada w wysoki rezonans — Pełnomocnik otwiera szczelinę energii!',
    phase2Summary: 'Impuls rezonansu (+25% obr.) · Widmowe Rozdarcie co 2 rundy',
    primaryTelegraph: 'astral_rift',
    phase2Telegraph: 'terror_howl',
    phase1CooldownRounds: 3,
    phase2CooldownRounds: 2
  },
  kustosz_krypty: {
    id: 'kustosz_krypty',
    title: 'Starszy Kustosz Astrolabium',
    phase2Name: 'PRZEPIĘCIE OBWODÓW KRYPTY',
    phase2Bark: 'Kryształy krypty rozjarzają się białym światłem — Kustosz ściąga energię z sarkofagu!',
    phase2Summary: 'Widmowe Rozdarcie co 2 rundy · wzmocniony pancerz szklany',
    primaryTelegraph: 'astral_rift',
    phase2Telegraph: 'astral_rift',
    phase1CooldownRounds: 3,
    phase2CooldownRounds: 2
  },
  setnik_hauk: {
    id: 'setnik_hauk',
    title: 'Setnik Hauk — Dowódca Frontu',
    phase2Name: 'SALWA ZAPOROWA I DYM PROCHOWY',
    phase2Bark: '„Ognia! Zasłonić dymem flankę i dobić włóczęgę!”',
    phase2Summary: 'Wezwanie strzelców · Przełamanie tarczy i salwa co 2 rundy',
    primaryTelegraph: 'heavy_cleave',
    phase2Telegraph: 'rally_order',
    phase1CooldownRounds: 3,
    phase2CooldownRounds: 2,
    summonsKind: 'zwiadowca'
  },
  kapitan_fortu: {
    id: 'kapitan_fortu',
    title: 'Kapitan Garnizonu Fortu',
    phase2Name: 'OBRONA WYŁOMU',
    phase2Bark: '„Nie oddamy ani kamienia! Pikinierzy, zgnieść napastnika!”',
    phase2Summary: 'Wezwanie posiłków · natychmiastowa Garda · Rozkaz Natarcia',
    primaryTelegraph: 'rally_order',
    phase2Telegraph: 'heavy_cleave',
    phase1CooldownRounds: 3,
    phase2CooldownRounds: 2,
    summonsKind: 'zwiadowca'
  },
  kapitan_weszycieli: {
    id: 'kapitan_weszycieli',
    title: 'Naczelnik Węszycieli Ulfgrodu',
    phase2Name: 'OBŁAWA W KANAŁACH',
    phase2Bark: '„Gwizdki w górę! Nikt nie wychodzi z wodociągów żywy!”',
    phase2Summary: 'Wezwanie szpicli · szybkie przełamanie gardy co 2 rundy',
    primaryTelegraph: 'rally_order',
    phase2Telegraph: 'heavy_cleave',
    phase1CooldownRounds: 3,
    phase2CooldownRounds: 2,
    summonsKind: 'zwiadowca'
  },
  niespiacy_straznik: {
    id: 'niespiacy_straznik',
    title: 'Nieśpiący — Strażnik Lochu',
    phase2Name: 'PRZEBUDZENIE CISZY PAŁACOWEJ',
    phase2Bark: 'Loch pod pałacem cichnie do zera — Nieśpiący unosi ciężkie ostrze!',
    phase2Summary: 'Fala strachu · Widmowe Rozdarcie co 2 rundy',
    primaryTelegraph: 'terror_howl',
    phase2Telegraph: 'astral_rift',
    phase1CooldownRounds: 3,
    phase2CooldownRounds: 2
  },
  straznik_czarnego_szkla: {
    id: 'straznik_czarnego_szkla',
    title: 'Strażnik Czarnego Szkła',
    phase2Name: 'ODBICIE CZARNEJ TAFLI',
    phase2Bark: 'Czarne szkło pęka zimnym blaskiem — Strażnik wzywa echo Wiru!',
    phase2Summary: 'Widmowe Rozdarcie co 2 rundy · +20% obrażeń',
    primaryTelegraph: 'astral_rift',
    phase2Telegraph: 'terror_howl',
    phase1CooldownRounds: 3,
    phase2CooldownRounds: 2
  },
  korsarz_wrakow: {
    id: 'korsarz_wrakow',
    title: 'Bosman Wraków — Król Szabrowników',
    phase2Name: 'ABORDŻ NA MIELIŹNIE',
    phase2Bark: '„Wszystko z tej floty jest moje! Brać go na haki!”',
    phase2Summary: 'Morderczy Zamach co 2 rundy · natychmiastowa Garda',
    primaryTelegraph: 'heavy_cleave',
    phase2Telegraph: 'heavy_cleave',
    phase1CooldownRounds: 3,
    phase2CooldownRounds: 2
  },
  istota_wir: {
    id: 'istota_wir',
    title: 'Istota zza Gwiazd — Serce Wiru',
    phase2Name: 'ROZDARCIE BRAMY WIRU',
    phase2Bark: '„Dług miał trwać wiecznie. Zobacz więc, co kryje się za drzwiami!”',
    phase2Summary: 'Widmowe Rozdarcie i Fala Ciszy co 2 rundy · ostateczna próba Woli',
    primaryTelegraph: 'astral_rift',
    phase2Telegraph: 'terror_howl',
    phase1CooldownRounds: 2,
    phase2CooldownRounds: 2
  }
};

export const BOSS_PHASE2_HP_THRESHOLD = 0.5;
export const BOSS_REINFORCEMENT_HP_RATIO = 0.65;

export function resolveBossArchetypeId(
  actorId: string,
  actorName: string,
  originId?: string | null
): BossArchetypeId | null {
  const low = `${actorId} ${actorName} ${originId ?? ''}`.toLowerCase();
  if (low.includes('istota_wir') || low.includes('istota_szklanna') || low.includes('serce wiru')) {
    return 'istota_wir';
  }
  if (low.includes('czarnego_szkla') || low.includes('czarnego szkła')) {
    return 'straznik_czarnego_szkla';
  }
  if (low.includes('niespiacy') || low.includes('nieśpiący')) {
    return 'niespiacy_straznik';
  }
  if (low.includes('setnik_hauk') || low.includes('hauk')) {
    return 'setnik_hauk';
  }
  if (low.includes('korsarz_wrakow') || low.includes('bosman wraków')) {
    return 'korsarz_wrakow';
  }
  if (low.includes('kapitan_weszycieli') || low.includes('naczelnik węszycieli')) {
    return 'kapitan_weszycieli';
  }
  if (low.includes('kapitan_fortu') || low.includes('kapitan garnizonu')) {
    return 'kapitan_fortu';
  }
  if (low.includes('kustosz_krypty') || low.includes('starszy kustosz')) {
    return 'kustosz_krypty';
  }
  if (low.includes('pelnomocnik') || low.includes('pełnomocnik')) {
    return 'pelnomocnik_rdzenia';
  }
  if (low.includes('zmora') || low.includes('upior_nocy') || low.includes('upiór nocy')) {
    return 'zmora_kopalni';
  }
  if (low.includes('dowodca') || low.includes('dowódca') || low.includes('oblawa_dowodca')) {
    return 'dowodca_oblawy';
  }
  if (low.includes('pradawny') || (low.includes('topielec') && low.includes('boss'))) {
    return 'pradawny_topielec';
  }
  if (low.includes('basior')) {
    return 'basior';
  }
  if (low.includes('herszt')) {
    return 'herszt_zbojcow';
  }
  return null;
}

export function shouldTriggerBossPhase2(params: {
  bossId: BossArchetypeId | null;
  hp: number;
  maxHp: number;
  alreadyTriggered: boolean;
}): boolean {
  if (!params.bossId || params.alreadyTriggered) return false;
  if (params.hp <= 0 || params.maxHp <= 0) return false;
  return params.hp / params.maxHp <= BOSS_PHASE2_HP_THRESHOLD;
}

export function computeTopielecPhase2Heal(maxHp: number, isBurning: boolean): number {
  const baseHeal = Math.max(4, Math.round(maxHp * 0.15));
  return isBurning ? Math.max(2, Math.round(baseHeal * 0.5)) : baseHeal;
}

export function getReinforcementSpawnCount(difficulty: string): number {
  return difficulty === 'challenge' || difficulty === 'hard' ? 2 : 1;
}

/**
 * Finds fair reinforcement spawn tiles 3..5 tiles away from the player
 * (preferring behind/flanking the boss, never adjacent to the player).
 */
export function findBossReinforcementTiles(params: {
  count: number;
  bossPos: { x: number; y: number };
  playerPos: { x: number; y: number };
  mapWidth: number;
  mapHeight: number;
  isWalkable: (x: number, y: number) => boolean;
}): Array<{ x: number; y: number }> {
  const candidates: Array<{ x: number; y: number; score: number }> = [];
  const minX = Math.max(1, params.bossPos.x - 6);
  const maxX = Math.min(params.mapWidth - 2, params.bossPos.x + 6);
  const minY = Math.max(1, params.bossPos.y - 6);
  const maxY = Math.min(params.mapHeight - 2, params.bossPos.y + 6);

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (!params.isWalkable(x, y)) continue;
      const distPlayer = Math.hypot(x - params.playerPos.x, y - params.playerPos.y);
      const distBoss = Math.hypot(x - params.bossPos.x, y - params.bossPos.y);
      if (distPlayer < 3.0 || distPlayer > 6.5) continue;
      if (distBoss < 1.5 || distBoss > 5.5) continue;
      const idealPlayerPenalty = Math.abs(distPlayer - 4.2);
      const score = -idealPlayerPenalty * 1.4 - distBoss * 0.5;
      candidates.push({ x, y, score });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const picked: Array<{ x: number; y: number }> = [];
  for (const cand of candidates) {
    if (picked.length >= params.count) break;
    if (picked.some((p) => Math.hypot(p.x - cand.x, p.y - cand.y) < 1.5)) continue;
    picked.push({ x: cand.x, y: cand.y });
  }
  return picked;
}

/**
 * Finds a phase-shift tile 2..3 tiles away from the player for Zmora's Phase II blink.
 */
export function findBossPhaseShiftTile(params: {
  bossPos: { x: number; y: number };
  playerPos: { x: number; y: number };
  mapWidth: number;
  mapHeight: number;
  isWalkable: (x: number, y: number) => boolean;
}): { x: number; y: number } | null {
  let best: { x: number; y: number; score: number } | null = null;
  const minX = Math.max(1, params.bossPos.x - 4);
  const maxX = Math.min(params.mapWidth - 2, params.bossPos.x + 4);
  const minY = Math.max(1, params.bossPos.y - 4);
  const maxY = Math.min(params.mapHeight - 2, params.bossPos.y + 4);

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (x === params.bossPos.x && y === params.bossPos.y) continue;
      if (!params.isWalkable(x, y)) continue;
      const distPlayer = Math.hypot(x - params.playerPos.x, y - params.playerPos.y);
      const distBoss = Math.hypot(x - params.bossPos.x, y - params.bossPos.y);
      if (distPlayer < 2.1 || distPlayer > 4.2) continue;
      if (distBoss < 1.8 || distBoss > 3.8) continue;
      const score = -Math.abs(distPlayer - 3.0) * 1.5 - Math.abs(distBoss - 2.6);
      if (!best || score > best.score) {
        best = { x, y, score };
      }
    }
  }
  return best ? { x: best.x, y: best.y } : null;
}
