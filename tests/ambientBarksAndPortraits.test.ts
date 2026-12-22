import { describe, expect, it } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { REQUIRED_PAINTERLY_ACTORS } from '../src/game/assets/painterlyActors';
import { resolvePainterlyPortraitUrl } from '../src/game/assets/painterlyPortraits';
import { PAINTERLY_PROP_SPECS } from '../src/game/assets/painterlyProps';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createWilczyBrodScene } from '../src/game/maps/chapter1Maps';
import { createGluszecScene } from '../src/game/maps/chapter2Maps';
import { createBrzezinaYardScene } from '../src/game/maps/prologueMaps';
import { tryTriggerAmbientBark } from '../src/game/rules/ambientBarks';
import { createEmptyOstrzeState } from '../src/game/rules/character';
import { createRng } from '../src/game/rules/dice';
import { Chapter1Director } from '../src/game/scenes/Chapter1Director';
import { Chapter2Director } from '../src/game/scenes/Chapter2Director';
import { resolveDialoguePortraitId } from '../src/game/ui/views/DialogueView';

describe('Drakensang Hub Life (Ambient Barks) & Dialogue Portraits', () => {
  it('triggers ambient barks for nearby hub NPCs without overwriting quest markers or firing in combat', () => {
    const gluszec = createGluszecScene();
    const npcs = gluszec.actors ?? [];

    // Silenced during combat or open modal
    expect(
      tryTriggerAmbientBark({
        sceneId: 'gluszec',
        playerX: 13,
        playerY: 14,
        npcs,
        combatActive: true,
        modalOpen: false
      })
    ).toBeNull();

    expect(
      tryTriggerAmbientBark({
        sceneId: 'gluszec',
        playerX: 13,
        playerY: 14,
        npcs,
        combatActive: false,
        modalOpen: true
      })
    ).toBeNull();

    // Protect existing quest marker bubbles
    const bogdan = npcs.find((n) => n.id === 'npc_kowal_bogdan')!;
    bogdan.speechBubbleText = '⚒️';
    const res = tryTriggerAmbientBark({
      sceneId: 'gluszec',
      playerX: bogdan.tileX,
      playerY: bogdan.tileY,
      npcs: [bogdan],
      combatActive: false,
      modalOpen: false
    });
    expect(res).toBeNull();
    expect(bogdan.speechBubbleText).toBe('⚒️');

    // Fires cleanly when NPC has no active marker/bark
    bogdan.speechBubbleText = null;
    const triggered = tryTriggerAmbientBark({
      sceneId: 'gluszec',
      playerX: bogdan.tileX - 2,
      playerY: bogdan.tileY,
      npcs: [bogdan],
      combatActive: false,
      modalOpen: false,
      randomFn: () => 0
    });
    expect(triggered).not.toBeNull();
    expect(triggered!.npcId).toBe('npc_kowal_bogdan');
    expect(bogdan.speechBubbleText).toBe(triggered!.text);
    expect(bogdan.speechBubbleTimer).toBeGreaterThan(3);

    // Also works in Brzezina and Wilczy Bród
    const brzezina = createBrzezinaYardScene();
    const brzezinaBark = tryTriggerAmbientBark({
      sceneId: 'brzezina_dziedziniec',
      playerX: 12,
      playerY: 12,
      npcs: brzezina.actors ?? [],
      combatActive: false,
      modalOpen: false,
      randomFn: () => 0
    });
    expect(brzezinaBark).not.toBeNull();

    const wb = createWilczyBrodScene();
    const wbBark = tryTriggerAmbientBark({
      sceneId: 'wilczy_brod',
      playerX: 13,
      playerY: 15,
      npcs: wb.actors ?? [],
      combatActive: false,
      modalOpen: false,
      randomFn: () => 0
    });
    expect(wbBark).not.toBeNull();
  });

  it('maps Prologue, Act I, and Act II speakers to fitting Slavic portraits (never king-in-ermine fallback)', () => {
    const speakers: Array<[string, string]> = [
      ['Mistrz Gnieworad', 'npc_radogost'],
      ['Komendant Wszebor', 'npc_milosz_patrol'],
      ['Kowal Zbych', 'npc_bozydar'],
      ['Kowal Bogdan', 'npc_bozydar'],
      ['Rusznikarz Szkarad', 'npc_gniewosz'],
      ['Karczmarz Wrzosek', 'npc_dobromir'],
      ['Kupiec Ostromir', 'npc_dobromir'],
      ['Sołtys Głuszca', 'npc_radogost'],
      ['Znachorka (Zielarka)', 'npc_wislawa'],
      ['Siostra Halina (Zielarka)', 'npc_wislawa'],
      ['Wdowa Jaga', 'npc_wislawa'],
      ['Gajowy (Strażnik Boru)', 'npc_bogusz'],
      ['Kopacz Jerzy', 'npc_sambor'],
      ['Młynarz Radosz', 'npc_sambor'],
      ['Furman Sieciech', 'npc_sambor'],
      ['Dozorca Wincenty', 'npc_milosz_patrol'],
      ['Pogorzelec Chwalisław', 'npc_sambor'],
      ['Zmora z Kopalni', 'npc_lyra']
    ];

    for (const [speaker, expectedPortrait] of speakers) {
      const actual = resolveDialoguePortraitId(speaker);
      expect(actual, `Portrait for ${speaker}`).toBe(expectedPortrait);
      expect(actual).not.toBe('npc_gniewko');
    }
  });

  it('resolves oil-painted WebP portraits for previously unmatched secondary NPCs and binds Act III–V key props', () => {
    const portraitCases: Array<[string, string | undefined, string]> = [
      ['Kowal Gudrun', undefined, 'portret_kowal'],
      ['Kowal Ragnar', undefined, 'portret_kowal_wyspy'],
      ['Szklanna', undefined, 'portret_istota'],
      ['Węszyciel', undefined, 'portret_wszebor'],
      ['Pomocnik z Latarnią (i Kot Kometa)', undefined, 'portret_pielgrzym'],
      ['Niemowa z Zapadliska', undefined, 'portret_pielgrzym']
    ];
    for (const [speaker, explicitId, expectedFragment] of portraitCases) {
      const url = resolvePainterlyPortraitUrl(speaker, explicitId);
      expect(url, `Painterly portrait for ${speaker}`).not.toBeNull();
      expect(url).toContain(expectedFragment);
    }

    const propCases: Array<[string, string]> = [
      ['dcs_monolit', 'monolit_czarnego_szkla'],
      ['zs_crys', 'monolit_czarnego_szkla'],
      ['psz_crys', 'szklana_iglica'],
      ['obs_kuznia_brygidy', 'brzezina_kuznia'],
      ['sk_chata_2', 'ruiny_spalone'],
      ['wr_beczka_proch_1', 'beczka_wybuchowa'],
      ['jar_beczki', 'beczka_wybuchowa'],
      ['st_proch', 'beczka_wybuchowa']
    ];
    for (const [propId, expectedAsset] of propCases) {
      const spec = PAINTERLY_PROP_SPECS.find((s) => s.id === propId);
      expect(spec, `Painterly prop spec for ${propId}`).toBeDefined();
      expect(spec!.url).toContain(expectedAsset);
    }
  });

  it('prevents utopiec matcher from hijacking Przewodnik NPCs and matches sierzant_pogranicza to straznik', () => {
    const matchActor = (id: string, name: string) =>
      REQUIRED_PAINTERLY_ACTORS.find((spec) => spec.matcher?.({ id, name } as any))?.key ?? null;

    expect(matchActor('npc_smyk_jarnowo', 'Smyk (Przewodnik po Wyspie)')).toBe('zwiadowca');
    expect(matchActor('npc_pobojowisko_slad', 'Porzucony Tobół Przewodnika')).not.toBe('utopiec');
    expect(matchActor('enemy_utopiec_1', 'Utopiec')).toBe('utopiec');
    expect(matchActor('enemy_wodnik', 'Wodnik bagienny')).toBe('utopiec');
    expect(matchActor('road_enemy_sierzant_pogranicza_1', 'Sierżant pogranicza')).toBe('straznik');
  });

  it('wires all 6 Act I–II road delivery turn-in dialogues to their map NPCs and props', () => {
    const data = ORIGIN_DATA;
    const openedDialogues: string[] = [];
    const mockUi = {
      showDialogue: (session: { dialogueId: string }) => {
        openedDialogues.push(session.dialogueId);
      },
      showToast: () => {},
      showNarrative: () => {},
      showShop: () => {},
      updateHubPanel: () => {}
    } as any;

    // Act I deliveries
    const st1 = createEmptyOstrzeState(data, 2026);
    st1.inventory.items.push(
      { id: 'paczka_kupca', qty: 1 },
      { id: 'list_gonca', qty: 1 },
      { id: 'naprawione_siodlo', qty: 1 }
    );
    const dir1 = new Chapter1Director({
      engine: new OstrzeEngineState(),
      state: st1,
      rng: createRng(2026),
      ui: mockUi,
      data
    });
    dir1.handleNpcInteract('npc_zona_mlynarza');
    dir1.handlePropInteract('las_stary_dab');
    dir1.handleNpcInteract('npc_trakt_zwiadowcy');

    // Act II deliveries
    const st2 = createEmptyOstrzeState(data, 2026);
    st2.inventory.items.push(
      { id: 'list_zolnierza', qty: 1 },
      { id: 'swiece_woskowe', qty: 1 },
      { id: 'kobialka_ziol', qty: 1 }
    );
    const dir2 = new Chapter2Director({
      engine: new OstrzeEngineState(),
      state: st2,
      rng: createRng(2026),
      ui: mockUi,
      data
    });
    dir2.handlePropInteract('kapliczka_oltarz');
    dir2.handlePropInteract('kapliczka_skrzynka');
    dir2.handleNpcInteract('npc_zielarka_bagna');

    expect(openedDialogues).toEqual([
      'dostawa_paczka_dla_mlynarki',
      'dostawa_list_od_gonca',
      'dostawa_siodlo_dla_zwiadowcow',
      'dostawa_ostatni_list_zolnierza',
      'dostawa_swiece_na_kapliczke',
      'dostawa_kobialka_dla_zielarki'
    ]);
  });
});
