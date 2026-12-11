import { describe, expect, it, vi } from 'vitest';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import {
  getNextCampaignChapterId,
  getNextChapterId
} from '../src/game/scenes/chapterPreloader';
import {
  CHAPTER_CHUNK_LOADERS,
  CHAPTER_MANIFEST,
  getChapterDescriptor,
  getChapterOrder,
  getImplementedChapters,
  isChapterImplemented,
  isRegionChronicleOnly,
  resolveChapterFromQuery
} from '../src/game/scenes/chapterRegistry';
import {
  CURRENT_SAVE_VERSION,
  normalizeSavePayload,
  VALID_CHAPTER_IDS
} from '../src/game/state/saveManager';
import { renderPointOfNoReturnView } from '../src/game/ui/views/PointOfNoReturnView';
import { renderWorldMapView } from '../src/game/ui/views/WorldMapView';

function makeTestState() {
  const state = createEmptyOstrzeState(ORIGIN_DATA, 9911);
  createCharacter(
    state,
    {
      name: 'Mściwój',
      classId: 'miecz',
      attributes: {
        sila: 6,
        zrecznosc: 6,
        krzepa: 5,
        bystrosc: 5,
        rozum: 6,
        oglada: 8,
        fart: 5
      },
      tagged: ['sieczna', 'wymowa', 'skradanie']
    },
    ORIGIN_DATA
  );
  return state;
}

describe('Milestone 0 — Chapter Registry, Lazy-Loading, Point of No Return & Chronicle Map', () => {
  it('registers full campaign Prolog + Acts I–VI while gating playable chapters via implemented flag', () => {
    expect(VALID_CHAPTER_IDS).toEqual([
      'prologue',
      'chapter1',
      'chapter2',
      'chapter3',
      'chapter4a',
      'chapter4b',
      'chapter4c',
      'chapter5',
      'chapter6'
    ]);
    expect(CHAPTER_MANIFEST).toHaveLength(9);
    expect(getImplementedChapters().map((c) => c.id)).toEqual([
      'prologue',
      'chapter1',
      'chapter2',
      'chapter3',
      'chapter4a',
      'chapter4b',
      'chapter4c',
      'chapter5',
      'chapter6'
    ]);
    expect(isChapterImplemented('chapter2')).toBe(true);
    expect(isChapterImplemented('chapter3')).toBe(true);
    expect(isChapterImplemented('chapter4a')).toBe(true);
    expect(isChapterImplemented('chapter4b')).toBe(true);
    expect(isChapterImplemented('chapter4c')).toBe(true);
    expect(isChapterImplemented('chapter5')).toBe(true);
    expect(isChapterImplemented('chapter6')).toBe(true);
    expect(resolveChapterFromQuery('3')).toBe('chapter3');
    expect(resolveChapterFromQuery('chapter3')).toBe('chapter3');
    expect(resolveChapterFromQuery('4a')).toBe('chapter4a');
    expect(resolveChapterFromQuery('4b')).toBe('chapter4b');
    expect(resolveChapterFromQuery('4c')).toBe('chapter4c');
    expect(resolveChapterFromQuery('5')).toBe('chapter5');
    expect(resolveChapterFromQuery('6')).toBe('chapter6');
    expect(resolveChapterFromQuery('2')).toBe('chapter2');
    expect(getChapterDescriptor('chapter3').defaultSceneId).toBe('obserwatorium');
    expect(getChapterDescriptor('chapter6').defaultSceneId).toBe('wir_lysa_skala');
    expect(typeof CHAPTER_CHUNK_LOADERS.chapter1).toBe('function');
    expect(typeof CHAPTER_CHUNK_LOADERS.chapter2).toBe('function');
  });

  it('distinguishes playable next chapter (preloader) from canonical next campaign chapter', () => {
    expect(getNextChapterId('prologue')).toBe('chapter1');
    expect(getNextChapterId('chapter1')).toBe('chapter2');
    expect(getNextChapterId('chapter2')).toBe('chapter3');
    expect(getNextChapterId('chapter3')).toBe('chapter4a');
    expect(getNextChapterId('chapter4a')).toBe('chapter4b');
    expect(getNextChapterId('chapter4b')).toBe('chapter4c');
    expect(getNextChapterId('chapter4c')).toBe('chapter5');
    expect(getNextChapterId('chapter5')).toBe('chapter6');
    expect(getNextChapterId('chapter6')).toBeNull();
    expect(getNextCampaignChapterId('chapter2')).toBe('chapter3');
    expect(getNextCampaignChapterId('chapter3')).toBe('chapter4a');
    expect(getNextCampaignChapterId('chapter5')).toBe('chapter6');
    expect(getNextCampaignChapterId('chapter6')).toBeNull();
  });

  it('computes Chronicle-only regions cleanly after one-way Point of No Return boundaries', () => {
    expect(getChapterOrder('chapter1')).toBeLessThan(getChapterOrder('chapter2'));
    expect(isRegionChronicleOnly('pogorze', 'chapter1')).toBe(false);
    expect(isRegionChronicleOnly('pogorze', 'chapter2')).toBe(true);
    expect(isRegionChronicleOnly('glusz', 'chapter2')).toBe(false);
    expect(isRegionChronicleOnly('glusz', 'chapter3')).toBe(true);
    expect(isRegionChronicleOnly('gwiazdy', 'chapter3')).toBe(false);
  });

  it('keeps v1 save normalization backward compatible for Act II and future Acts III–VI', () => {
    const state = makeTestState();
    const act2Save = normalizeSavePayload({
      version: CURRENT_SAVE_VERSION,
      savedAt: '2026-12-11T10:00:00.000Z',
      chapter: 'chapter2',
      sceneId: 'gluszec',
      state
    });
    expect(act2Save?.chapter).toBe('chapter2');

    const act3Save = normalizeSavePayload({
      version: CURRENT_SAVE_VERSION,
      savedAt: '2026-12-11T10:00:00.000Z',
      chapter: 'chapter3',
      sceneId: 'obserwatorium',
      state
    });
    expect(act3Save?.chapter).toBe('chapter3');
    expect(act3Save?.sceneId).toBe('obserwatorium');
  });

  it('renders PointOfNoReturnView with active quest reminder and wires confirm/cancel buttons', () => {
    const clickHandlers = new Map<string, () => void>();
    const root = {
      innerHTML: '',
      style: { display: '' },
      querySelector: (selector: string) => ({
        addEventListener: (_evt: string, fn: () => void) => {
          clickHandlers.set(selector, fn);
        }
      })
    } as unknown as HTMLElement;
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    renderPointOfNoReturnView({
      root,
      options: {
        title: 'Przekroczenie Kamiennej Przełęczy',
        destinationLabel: 'Akt II — Głusz (Osada Głuszec)',
        warningText: 'Nie wrócisz już na Pogórze.',
        confirmLabel: 'Przekrocz przełęcz (Akt II)',
        activeQuestTitles: ['Wilcza Nora', 'Stary Młyn'],
        onConfirm,
        onCancel
      },
      onConfirm,
      onCancel
    });

    expect(root.innerHTML).toContain('Punkt bez powrotu');
    expect(root.innerHTML).toContain('Wilcza Nora');
    expect(root.innerHTML).toContain('Stary Młyn');

    clickHandlers.get('[data-ponr-cancel]')?.();
    expect(onCancel).toHaveBeenCalledTimes(1);

    clickHandlers.get('[data-ponr-confirm]')?.();
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('marks Pogórze as a Chronicle region on WorldMapView when the player is in Akt II (Głuszec)', () => {
    const root = {
      innerHTML: '',
      style: { display: '' },
      querySelector: () => null,
      querySelectorAll: () => []
    } as unknown as HTMLElement;
    const state = makeTestState();
    state.world.location = 'gluszec';
    state.world.knownPlaces = ['wilczy_brod', 'gluszec'];

    renderWorldMapView({
      root,
      state,
      data: ORIGIN_DATA,
      destinations: [],
      currentLocationId: 'gluszec',
      initialRegion: 'pogorze',
      onSelectDestination: () => undefined,
      onClose: () => undefined
    });

    expect(root.innerHTML).toContain('data-map-region="pogorze"');
    expect(root.innerHTML).toContain('data-map-region-chronicle="true"');
    expect(root.innerHTML).toContain('data-worldmap-chronicle="true"');
    expect(root.innerHTML).toContain('Kronika odwiedzonego regionu');
  });
});
