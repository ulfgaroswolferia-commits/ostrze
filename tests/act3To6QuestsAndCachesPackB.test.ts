import { describe, expect, it } from 'vitest';
import { REQUIRED_PAINTERLY_ACTORS } from '../src/game/assets/painterlyActors';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { RELIKTY_ITEMS, SECRET_CACHES, tryOpenSecretCache } from '../src/game/data/secretCachesAndRelics';
import {
  createKraterGwiazdyScene,
  createObserwatoriumScene,
  createPoleSzklaScene,
  createRozbitaLodzScene,
  createWrakMaszynyScene
} from '../src/game/maps/chapter3Maps';
import {
  createObozWroniaScene,
  createPrzeprawaSzarejScene,
  createRuinyFortuScene,
  createWzgorzeWisielcowScene
} from '../src/game/maps/chapter4aMaps';
import {
  createKoszaryScene,
  createOpuszczonyKlasztorScene,
  createStareWodociagiScene,
  createTargPodMuremScene,
  createUlfgrodScene,
  createZaulekSzklarzyScene
} from '../src/game/maps/chapter4bcMaps';
import {
  createCmentarzLodziScene,
  createKuznieScene,
  createPrzystanJarnowoScene,
  createWrakiFlotyScene
} from '../src/game/maps/chapter5Maps';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';

describe('Act III–V Pack B (8 Secret Caches, 13 Orphaned Side Quests & 3D AA Coverage)', () => {
  it('registers all 8 Act III–V secret caches + relics and places interactive chests on maps', () => {
    const cacheChecks: Array<[string, ReturnType<typeof createWrakMaszynyScene>]> = [
      ['skrytka_wrak_maszyny', createWrakMaszynyScene()],
      ['skrytka_rozbita_lodz', createRozbitaLodzScene()],
      ['skrytka_ruiny_fortu', createRuinyFortuScene()],
      ['skrytka_wzgorze_wisielcow', createWzgorzeWisielcowScene()],
      ['skrytka_stare_wodociagi', createStareWodociagiScene()],
      ['skrytka_opuszczony_klasztor', createOpuszczonyKlasztorScene()],
      ['skrytka_cmentarz_lodzi', createCmentarzLodziScene()],
      ['skrytka_wraki_floty', createWrakiFlotyScene()]
    ];

    for (const [propId, scene] of cacheChecks) {
      const def = SECRET_CACHES[propId];
      expect(def, `Missing SECRET_CACHES[${propId}]`).toBeDefined();
      expect(RELIKTY_ITEMS.some((i) => i.id === def.relicId)).toBe(true);
      expect(scene.map.props.find((p) => p.id === propId)?.interactive).toBe(true);
    }

    const state = createEmptyOstrzeState(ORIGIN_DATA, 2026);
    createCharacter(
      state,
      {
        name: 'Badacz',
        classId: 'miecz',
        attributes: { sila: 6, zrecznosc: 7, krzepa: 6, bystrosc: 7, rozum: 5, oglada: 5, fart: 5 },
        tagged: ['sieczna', 'skradanie', 'wiedza_tajemna']
      },
      ORIGIN_DATA
    );

    const opened = tryOpenSecretCache('skrytka_wrak_maszyny', state, ORIGIN_DATA);
    expect(opened.opened).toBe(true);
    expect(state.flags.cache_opened_wrak_maszyny).toBe(true);
    expect(state.inventory.items.some((i) => i.id === 'relikt_soczewka_astrolabium')).toBe(true);
  });

  it('places all 13 previously orphaned side-quest NPCs on Act III–V maps with 3D AA coverage', () => {
    const allActors = [
      ...(createObserwatoriumScene().actors ?? []),
      ...(createPoleSzklaScene().actors ?? []),
      ...(createKraterGwiazdyScene().actors ?? []),
      ...(createObozWroniaScene().actors ?? []),
      ...(createPrzeprawaSzarejScene().actors ?? []),
      ...(createUlfgrodScene().actors ?? []),
      ...(createTargPodMuremScene().actors ?? []),
      ...(createZaulekSzklarzyScene().actors ?? []),
      ...(createKoszaryScene().actors ?? []),
      ...(createPrzystanJarnowoScene().actors ?? []),
      ...(createKuznieScene().actors ?? []),
      ...(createCmentarzLodziScene().actors ?? [])
    ];

    const expectedIds = [
      'npc_uczen_hieronima',
      'npc_zbieracz_szkla',
      'npc_sluchacz_krateru',
      'npc_wartownik_butow',
      'npc_furman_front',
      'npc_mul_cesarz',
      'npc_urzednik_skarbu',
      'npc_piekarz_muru',
      'npc_poslaniec_smyka',
      'npc_kapral_koszar',
      'npc_smyk_jarnowo',
      'npc_czeladnik_ragnara',
      'npc_rybak_wrakow'
    ];

    for (const id of expectedIds) {
      const actor = allActors.find((a) => a.id === id);
      expect(actor, `Expected NPC ${id} on Act III–V map`).toBeDefined();
      expect(actor?.dialogueId).toBeTruthy();
      const match = REQUIRED_PAINTERLY_ACTORS.find((spec) =>
        spec.matcher?.({ id: actor!.id, name: actor!.recipe.name })
      );
      expect(match, `Expected 3D AA match for ${id} (${actor?.recipe.name})`).toBeDefined();
    }
  });
});
