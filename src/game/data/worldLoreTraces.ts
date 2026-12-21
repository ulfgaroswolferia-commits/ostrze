import type { IsometricWorldMap, PropKind } from '@ulf/core/worldMap';
import type { ActorEntity } from '@ulf/rpg/gameLoop';
import type { OriginGameData, OstrzeGameState } from './originTypes';
import { grantXp } from '../rules/character';

export interface WorldLoreTraceDef {
  id: string;
  propId: string;
  sceneId: string;
  title: string;
  propKind: PropKind;
  xpReward: number;
  preferredOffset: { dx: number; dy: number };
  chronicleText: string;
  inspectText: string;
}

/**
 * 12 hand-crafted interactive lore traces across Acts I–VI (2 per stage).
 * Highlighted with [Alt], clickable on the map, awarding +15 XP and a Chronicle entry on first discovery.
 */
export const WORLD_LORE_TRACES: readonly WorldLoreTraceDef[] = [
  // === ACT I ===
  {
    id: 'trakt_kamien_milowy',
    propId: 'lore_trace_trakt_kamien_milowy',
    sceneId: 'wilczy_brod',
    title: 'Kamień Milowy Starego Traktu',
    propKind: 'travel_signpost',
    xpReward: 15,
    preferredOffset: { dx: 3, dy: -2 },
    chronicleText: 'Kamień Milowy w Wilczym Brodzie: „Trzy dni do Ulfgrodu, dzień do Głuszca — dalej tylko las i mgła.”',
    inspectText: 'Zatarty napis wyryty przed dekadami na przydrożnym słupie: „Trzy dni do Ulfgrodu, dzień do Głuszca — dalej tylko las i mgła.” Pod spodem ktoś niedawno wydrapał nożem ostrzeżenie o wilkach.'
  },
  {
    id: 'straznica_przysiega',
    propId: 'lore_trace_straznica_przysiega',
    sceneId: 'ruiny_straznicy',
    title: 'Przysięga Ostatniej Załogi',
    propKind: 'pillar',
    xpReward: 15,
    preferredOffset: { dx: -3, dy: 2 },
    chronicleText: 'Ruiny Strażnicy: na pękniętym filarze widnieje przysięga dawnych wartowników Pogórza, którzy nie opuścili posterunku przed spadającą gwiazdą.',
    inspectText: 'Na okopconym kamieniu filaru ktoś wyrył grotami strzał: „Staliśmy tu, gdy niebo pękło. Kto przyjdzie po nas, niech nie gasi ognia.”'
  },

  // === ACT II ===
  {
    id: 'gluszec_tablica',
    propId: 'lore_trace_gluszec_tablica',
    sceneId: 'gluszec',
    title: 'Stara Tablica Graniczna Głuszca',
    propKind: 'travel_signpost',
    xpReward: 15,
    preferredOffset: { dx: -3, dy: -2 },
    chronicleText: 'Osada Głuszec: stara tablica ostrzega wędrowców, by nie schodzić z grobli na Bagna Szarej Wody po zmroku.',
    inspectText: 'Deska przybita rdzawymi ćwiekami głosi: „Za groblą nie wierz błękitnym światłom. Błędnik prowadzi zawsze w toń, nigdy do domu.”'
  },
  {
    id: 'kopalnia_sztygar',
    propId: 'lore_trace_kopalnia_sztygar',
    sceneId: 'stara_kopalnia',
    title: 'Zapiski Sztygara ze Starego Szybu',
    propKind: 'pillar',
    xpReward: 15,
    preferredOffset: { dx: 3, dy: 2 },
    chronicleText: 'Kopalnia Gwiezdnego Żelaza: sztygar opisał noc, w której czarna ruda zaczęła drżeć pod kilofami i zgasły wszystkie kaganki.',
    inspectText: 'W szczelinie skalnej tkwi zawilgocona tabliczka z notatką sztygara: „Trzecia żyła śpiewa pod kilofem. Rudy nie wolno brać gołymi rękami — mróz idzie od niej do serca.”'
  },

  // === ACT III ===
  {
    id: 'obserwatorium_plyta',
    propId: 'lore_trace_obserwatorium_plyta',
    sceneId: 'obserwatorium',
    title: 'Mosiężna Płyta Obserwatorium',
    propKind: 'pillar',
    xpReward: 15,
    preferredOffset: { dx: 3, dy: -2 },
    chronicleText: 'Obserwatorium na Szklanym Wzgórzu: płyta pamiątkowa wylicza trzy wielkie deszcze żelaza na przestrzeni dwustu lat.',
    inspectText: 'Patynowany mosiądz wciąż odbija światło: „Rok 412, 509 i 618 — za każdym razem, gdy niebo pękało, na ziemi budziła się cisza ze szkła.”'
  },
  {
    id: 'pole_szkla_list',
    propId: 'lore_trace_pole_szkla_list',
    sceneId: 'pole_szkla',
    title: 'Zeszklony Ślad Pielgrzyma',
    propKind: 'pillar',
    xpReward: 15,
    preferredOffset: { dx: -3, dy: 2 },
    chronicleText: 'Pole Szkła: w stopionym piasku zachował się fragment modlitwy pielgrzyma, który szukał w kraterze uzdrowienia.',
    inspectText: 'Przy stopionym kamieniu leży pęknięta blaszka z wyrytymi słowami: „Szukaliśmy gwiazdy, która uleczy zarazę. Znaleźliśmy głos, który pamięta nasze imiona.”'
  },

  // === ACT IVa ===
  {
    id: 'front_rozkaz',
    propId: 'lore_trace_front_rozkaz',
    sceneId: 'oboz_wronia',
    title: 'Rozkaz Dzienny Frontu',
    propKind: 'travel_signpost',
    xpReward: 15,
    preferredOffset: { dx: 3, dy: 2 },
    chronicleText: 'Obóz nad Wronią: rozkaz dzienny zakazuje żołnierzom zbliżania się do czarnych odłamków bez rozkazu oficerów.',
    inspectText: 'Wyblakły afisz przybity do słupa: „Pod karą chłosty zabrania się zbierania czarnego szkła z pobojowisk. Każde znalezisko oddać kwatermistrzowi.”'
  },
  {
    id: 'wisielce_kamien',
    propId: 'lore_trace_wisielce_kamien',
    sceneId: 'wzgorze_wisielcow',
    title: 'Napis na Kamieniu Rozstajnym',
    propKind: 'pillar',
    xpReward: 15,
    preferredOffset: { dx: -3, dy: -2 },
    chronicleText: 'Wzgórze Wisielców: dawni kupcy wyryli tu prośbę o pokój między Cesarstwem a Jarnowem — dziś pokrytą śladami kul.',
    inspectText: 'Kamień rozstajny pokrywają odpryski od rusznic. Pod nimi widać dawny napis: „Jedno morze, jeden chleb — kto mieczem dzieli brzeg, ten głód sieje.”'
  },

  // === ACT IVb–IVc ===
  {
    id: 'ulfgrod_edykt',
    propId: 'lore_trace_ulfgrod_edykt',
    sceneId: 'ulfgrod',
    title: 'Edykt Cesarski przy Bramie',
    propKind: 'travel_signpost',
    xpReward: 15,
    preferredOffset: { dx: -3, dy: 2 },
    chronicleText: 'Ulfgród: edykt cesarski wprowadza godzinę policyjną i nakazuje zgłaszać każdego przybysza niosącego runiczne ostrze.',
    inspectText: 'Pieczęć z dwugłowym orłem widnieje nad ogłoszeniem: „Z woli Cesarza Ragnomira: po zmroku wolno chodzić tylko z latarnią. Wszelkie relikty z Północy podlegają rekwizycji.”'
  },
  {
    id: 'klasztor_fresk',
    propId: 'lore_trace_klasztor_fresk',
    sceneId: 'opuszczony_klasztor',
    title: 'Zatarty Fresk Sióstr Ciszy',
    propKind: 'pillar',
    xpReward: 15,
    preferredOffset: { dx: 3, dy: -2 },
    chronicleText: 'Opuszczony Klasztor: fresk przedstawia pieczęć, którą dawne zakony próbowały uwięzić echo Istoty pod stolicą.',
    inspectText: 'Pod warstwą sadzy wciąż widać kontury siedmiu splecionych kręgów i podpis: „Nie zabijesz tego, co nie ma krwi. Możesz to tylko uciszyć.”'
  },

  // === ACT V–VI ===
  {
    id: 'jarnowo_ksiega',
    propId: 'lore_trace_jarnowo_ksiega',
    sceneId: 'przystan_jarnowo',
    title: 'Tablica Powrotów Przystani',
    propKind: 'travel_signpost',
    xpReward: 15,
    preferredOffset: { dx: 3, dy: -2 },
    chronicleText: 'Przystań w Jarnowie: żeglarze od pokoleń wbijają w dębowy słup gwóźdź za każdy statek, który wrócił znad Łysej Skały.',
    inspectText: 'Słup z drewna wrakowego usiany jest setkami żelaznych gwoździ. Obok ostatnich dat widnieje dopisek kredą: „Trzy łodzie wypłynęły ku Wirowi. Wróciła tylko cisza.”'
  },
  {
    id: 'lysa_skala_runa',
    propId: 'lore_trace_lysa_skala_runa',
    sceneId: 'lysa_skala',
    title: 'Runa Ostrzegawcza Łysej Skały',
    propKind: 'pillar',
    xpReward: 15,
    preferredOffset: { dx: -3, dy: 2 },
    chronicleText: 'Łysa Skała: pradawna runa u progu Wiru przypomina, że ostrze z gwiezdnego żelaza może zarówno zamknąć bramę, jak i ją rozewrzeć.',
    inspectText: 'Głęboko w bazalcie wyryto znak starszy niż Ulfgród i Jarnowo: „Kto staje przed Wirem z ostrzem w dłoni, ten staje przed samym sobą.”'
  }
];

const LORE_TRACE_BY_PROP_ID: ReadonlyMap<string, WorldLoreTraceDef> = new Map(
  WORLD_LORE_TRACES.map((t) => [t.propId, t])
);

export function getLoreTracesForScene(sceneId: string | null | undefined): WorldLoreTraceDef[] {
  if (!sceneId) return [];
  return WORLD_LORE_TRACES.filter((t) => t.sceneId === sceneId);
}

export function getLoreTraceFlagId(traceId: string): string {
  return `lore_trace_${traceId}`;
}

/**
 * Safely injects interactive lore trace props into a loaded map without overlapping
 * spawn, NPCs, existing props, or unwalkable tiles.
 */
export function injectLoreTracesForScene(
  sceneId: string,
  map: IsometricWorldMap,
  spawnX: number,
  spawnY: number,
  npcs: readonly ActorEntity[]
): number {
  const traces = getLoreTracesForScene(sceneId);
  if (traces.length === 0) return 0;

  let injected = 0;
  for (const trace of traces) {
    if (map.props.some((p) => p.id === trace.propId)) continue;

    const targetX = Math.max(2, Math.min(map.width - 3, spawnX + trace.preferredOffset.dx));
    const targetY = Math.max(2, Math.min(map.height - 3, spawnY + trace.preferredOffset.dy));

    let chosen: { x: number; y: number } | null = null;
    for (let radius = 0; radius <= 6 && !chosen; radius += 1) {
      for (let dy = -radius; dy <= radius && !chosen; dy += 1) {
        for (let dx = -radius; dx <= radius && !chosen; dx += 1) {
          if (Math.abs(dx) !== radius && Math.abs(dy) !== radius) continue;
          const x = targetX + dx;
          const y = targetY + dy;
          if (x < 2 || y < 2 || x >= map.width - 2 || y >= map.height - 2) continue;
          if (x === spawnX && y === spawnY) continue;
          const tile = map.tiles[y]?.[x];
          if (!tile || !tile.walkable || tile.terrain === 'sewer_water') continue;
          const blocksActor = npcs.some((n) => n.tileX === x && n.tileY === y);
          if (blocksActor) continue;
          const overlapsProp = map.props.some(
            (p) => x >= p.x && x < p.x + Math.max(1, p.sizeX) && y >= p.y && y < p.y + Math.max(1, p.sizeY)
          );
          if (overlapsProp) continue;
          chosen = { x, y };
        }
      }
    }

    if (!chosen) continue;
    const chosenZ = map.tiles[chosen.y]?.[chosen.x]?.z ?? 0;
    map.props.push({
      id: trace.propId,
      name: `📜 ${trace.title}`,
      kind: trace.propKind,
      x: chosen.x,
      y: chosen.y,
      z: chosenZ,
      sizeX: 1,
      sizeY: 1,
      heightZ: 1.4,
      blocksMovement: false,
      blocksSight: false,
      interactive: true
    });
    injected += 1;
  }
  return injected;
}

export interface LoreTraceInspectResult {
  handled: boolean;
  discoveredNew: boolean;
  title: string;
  inspectText: string;
  xpAwarded: number;
  message: string;
}

export function tryInspectLoreTrace(
  propId: string,
  state: OstrzeGameState,
  data: OriginGameData
): LoreTraceInspectResult {
  const def = LORE_TRACE_BY_PROP_ID.get(propId);
  if (!def) {
    return {
      handled: false,
      discoveredNew: false,
      title: '',
      inspectText: '',
      xpAwarded: 0,
      message: ''
    };
  }

  const flagId = getLoreTraceFlagId(def.id);
  const alreadyFound = Boolean(state.flags[flagId]);
  if (!alreadyFound) {
    state.flags[flagId] = true;
    if (state.character) {
      grantXp(state, def.xpReward, data);
    }
    return {
      handled: true,
      discoveredNew: true,
      title: def.title,
      inspectText: def.inspectText,
      xpAwarded: def.xpReward,
      message: `📜 Odkryto ślad dziejów: ${def.title} (+${def.xpReward} XP) — ${def.chronicleText}`
    };
  }

  return {
    handled: true,
    discoveredNew: false,
    title: def.title,
    inspectText: def.inspectText,
    xpAwarded: 0,
    message: `📜 ${def.title}: ${def.inspectText}`
  };
}

export function listDiscoveredLoreTraces(state: OstrzeGameState): WorldLoreTraceDef[] {
  return WORLD_LORE_TRACES.filter((t) => Boolean(state.flags[getLoreTraceFlagId(t.id)]));
}
