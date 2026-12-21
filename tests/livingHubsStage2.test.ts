import { describe, expect, it } from 'vitest';
import type { ActorEntity } from '@ulf/rpg/gameLoop';
import {
  tryTriggerAmbientBark,
  tryTriggerPairedAmbientExchange
} from '../src/game/rules/ambientBarks';
import { pickHubSpatialAccent } from '../src/game/rules/hubRoutines';

function makeNpc(id: string, x: number, y: number, z = 0): ActorEntity {
  return {
    id,
    recipe: { id, name: id } as ActorEntity['recipe'],
    x: x + 0.5,
    y: y + 0.5,
    z,
    tileX: x,
    tileY: y,
    direction: 4,
    isMoving: false,
    animFrame: 0,
    animTimer: 0,
    path: [{ x: x + 1, y, z }]
  } as ActorEntity;
}

describe('Living Hubs 2.0 — Reactive World Barks, Paired Exchanges & Craft Sparks', () => {
  it('triggers reactive story/boss barks in Acts I–V hubs when matching flags are active', () => {
    const cases: Array<{ sceneId: string; npcId: string; flag: string; keyword: RegExp }> = [
      { sceneId: 'wilczy_brod', npcId: 'npc_wszebor', flag: 'nora_wykonana', keyword: /Wilczej Norze|Basior/i },
      { sceneId: 'gluszec', npcId: 'npc_kowal_bogdan', flag: 'bogdan_gwiezdne_ostrze', keyword: /gwiezdnego żelaza|ostrze/i },
      { sceneId: 'obserwatorium', npcId: 'npc_hieronim', flag: 'akt3b_koniec', keyword: /Pełnomocnik|Ruin Stacji|Hieronim/i },
      { sceneId: 'oboz_wronia', npcId: 'npc_kapitan_front', flag: 'akt4a_koniec', keyword: /Hauk|Dobromiła/i },
      { sceneId: 'ulfgrod', npcId: 'npc_hjalmar', flag: 'wodociagi_oczyszczone', keyword: /Wodociągów|podziemiach|podziemi/i },
      { sceneId: 'przystan_jarnowo', npcId: 'npc_kapitan_przystani', flag: 'straznik_szkla_pokonany', keyword: /Czarnego Szkła|Domu Szkła|Wirem/i }
    ];

    for (const c of cases) {
      const npc = makeNpc(c.npcId, 10, 10);
      const res = tryTriggerAmbientBark({
        sceneId: c.sceneId,
        playerX: 11,
        playerY: 10,
        npcs: [npc],
        combatActive: false,
        modalOpen: false,
        flags: { [c.flag]: true },
        randomFn: () => 0.1 // < 0.45 triggers priority reactive pool
      });
      expect(res).not.toBeNull();
      expect(res?.reactive).toBe(true);
      expect(res?.text).toMatch(c.keyword);
      expect(npc.speechBubbleText).toBe(res?.text);
    }
  });

  it('includes weather barks for all atmospheric phenomena (noc_bez_gwiazd, wichura, przymrozek, grad, zorza_gwiazd, zloty_swit)', () => {
    const phenomena = [
      { id: 'noc_bez_gwiazd', match: /gwiazd|nieba/i },
      { id: 'wichura', match: /Wichura|wietrze/i },
      { id: 'przymrozek', match: /Szron|Zimno/i },
      { id: 'grad', match: /Grad|lód/i },
      { id: 'zorza_gwiazd', match: /niebo pali|zorza/i },
      { id: 'zloty_swit', match: /Złoty świt|świcie/i }
    ];

    for (const p of phenomena) {
      const npc = makeNpc('npc_wszebor', 10, 10);
      const res = tryTriggerAmbientBark({
        sceneId: 'wilczy_brod',
        playerX: 11,
        playerY: 10,
        npcs: [npc],
        combatActive: false,
        modalOpen: false,
        phenomenonId: p.id,
        // Pick the last element of the combined lines array (where weather barks are appended)
        randomFn: () => 0.99
      });
      expect(res).not.toBeNull();
      expect(res?.text).toMatch(p.match);
    }
  });

  it('triggers a 2-line paired exchange, turns both NPCs to face each other, and pauses their patrols', () => {
    const zbych = makeNpc('npc_kowal_zbych', 10, 10);
    const szkarad = makeNpc('npc_szkarad', 15, 10); // 5 tiles apart (within <= 7 tile pair radius)
    const res = tryTriggerPairedAmbientExchange({
      sceneId: 'wilczy_brod',
      playerX: 12,
      playerY: 12,
      npcs: [zbych, szkarad],
      combatActive: false,
      modalOpen: false,
      randomFn: () => 0.0
    });

    expect(res).not.toBeNull();
    expect(res?.speakerAId).toBe('npc_kowal_zbych');
    expect(res?.speakerBId).toBe('npc_szkarad');
    expect(res?.replyDelayMs).toBe(2600);
    expect(zbych.speechBubbleText).toBe(res?.lineA);
    expect(zbych.path).toHaveLength(0);
    expect(szkarad.path).toHaveLength(0);
    // Facing East (2) vs West (6)
    expect(zbych.direction).toBe(2);
    expect(szkarad.direction).toBe(6);
  });

  it('skips paired exchange when NPCs are too far apart or combat/modal is active', () => {
    const a = makeNpc('npc_hieronim', 5, 5);
    const b = makeNpc('npc_brygida', 20, 20); // > 7 tiles apart
    expect(
      tryTriggerPairedAmbientExchange({
        sceneId: 'obserwatorium',
        playerX: 6,
        playerY: 6,
        npcs: [a, b],
        combatActive: false,
        modalOpen: false
      })
    ).toBeNull();

    const nearB = makeNpc('npc_brygida', 8, 5);
    expect(
      tryTriggerPairedAmbientExchange({
        sceneId: 'obserwatorium',
        playerX: 6,
        playerY: 6,
        npcs: [a, nearB],
        combatActive: true,
        modalOpen: false
      })
    ).toBeNull();
  });

  it('returns NPC world coordinates from pickHubSpatialAccent and supports Kowal Ragnar in Act V kuznie', () => {
    const ragnar = makeNpc('npc_kowal_wyspy', 19, 14, 0.2);
    const match = pickHubSpatialAccent({
      sceneId: 'kuznie',
      playerX: 18,
      playerY: 14,
      npcs: [ragnar],
      timeOfDayId: 'dzien'
    });
    expect(match).not.toBeNull();
    expect(match?.kind).toBe('anvil');
    expect(match?.npcId).toBe('npc_kowal_wyspy');
    expect(match?.npcX).toBe(ragnar.x);
    expect(match?.npcY).toBe(ragnar.y);
    expect(match?.npcZ).toBe(0.2);

    // Blacksmith anvil accents stay quiet at night
    expect(
      pickHubSpatialAccent({
        sceneId: 'kuznie',
        playerX: 18,
        playerY: 14,
        npcs: [ragnar],
        timeOfDayId: 'noc'
      })
    ).toBeNull();
  });
});
