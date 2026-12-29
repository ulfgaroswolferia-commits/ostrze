import { describe, expect, it, vi } from 'vitest';
import {
  getBlockingModalSelector,
  clearCustomActorSprites,
  computeAtmosphericShaderParams,
  computeProjectileArcPoint,
  doesPropSpriteOccludeActor,
  getTelegraphThreatTiles,
  isPropHighlightableOnAlt,
  isScreenPointOutsideCameraDeadzone,
  isTallOccludablePropKind,
  keyOutWhiteBackgroundRgba,
  registerCustomActorSprite,
  registerCustomPropSprite,
  resolveActorDecalKind,
  resolveActorSpriteOrientation,
  resolveCombatAttackVfxKind,
  resolveCustomActorSprite,
  resolveCustomPropSprite,
  resolveCustomTerrainTextureUrl,
  stepOcclusionAlpha
} from '@ulf/renderer/isoSceneView';
import {
  clearCustomTerrainBuffers,
  getCustomTerrainPatchIndex,
  sampleCustomTerrainWorldUv,
  setCustomTerrainBuffer
} from '@ulf/assets/customTerrainRegistry';
import { generateTilePbrBuffers } from '@ulf/assets/proceduralForge';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { REQUIRED_PAINTERLY_ACTORS } from '../src/game/assets/painterlyActors';
import {
  clearRuntimePainterlyPortraits,
  registerRuntimePainterlyPortrait,
  REQUIRED_PAINTERLY_PORTRAITS,
  resolveHeroPortraitUrl,
  resolvePainterlyPortraitUrl
} from '../src/game/assets/painterlyPortraits';
import { PAINTERLY_PROP_SPECS } from '../src/game/assets/painterlyProps';
import { PAINTERLY_TERRAIN_SPECS } from '../src/game/assets/painterlyTerrain';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createBrzezinaYardScene } from '../src/game/maps/prologueMaps';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { mapPhenomenonToWeather } from '../src/game/rules/worldCycle';

describe('Drakensang × Fallout Vertical Slice (Brzezina + Trakt)', () => {
  it('registers painterly 2.5D prop sprites for Brzezina and Trakt landmarks', () => {
    const engine = new OstrzeEngineState();
    expect(engine.enemyCombatMoveSpeed).toBeGreaterThan(4);
    expect(PAINTERLY_PROP_SPECS.length).toBeGreaterThanOrEqual(6);

    expect(resolveCustomPropSprite({ id: 'brzezina_dwor_szkoly', kind: 'slavic_cottage' })?.url).toContain(
      'brzezina_dwor'
    );
    expect(resolveCustomPropSprite({ id: 'brzezina_zbrojownia_szkoly', kind: 'slavic_cottage' })?.url).toContain(
      'brzezina_kuznia'
    );
    expect(resolveCustomPropSprite({ id: 'brzezina_baszta_szkoly', kind: 'watchtower' })?.url).toContain(
      'brzezina_brama'
    );
    expect(resolveCustomPropSprite({ id: 'brzezina_kapliczka', kind: 'slavic_shrine' })?.url).toContain(
      'trakt_kapliczka'
    );
    expect(resolveCustomPropSprite({ id: 'trakt_woz_rozbity', kind: 'dungeon_crate' })?.url).toContain(
      'trakt_woz'
    );
    expect(resolveCustomPropSprite({ id: 'brzezina_dab', kind: 'ancient_oak' })?.url).toContain(
      'drzewo_brzoza'
    );
    expect(resolveCustomPropSprite({ id: 'trakt_martwe_drzewo', kind: 'dead_tree' })?.url).toContain(
      'drzewo_martwe'
    );
  });

  it('registers painterly 2.5D prop sprites across Act I and Act II landmarks', () => {
    new OstrzeEngineState();
    expect(PAINTERLY_PROP_SPECS.length).toBeGreaterThanOrEqual(25);

    // Act I landmarks
    expect(resolveCustomPropSprite({ id: 'wb_karczma', kind: 'slavic_cottage' })?.url).toContain('karczma');
    expect(resolveCustomPropSprite({ id: 'wb_kuznia', kind: 'slavic_cottage' })?.url).toContain('brzezina_kuznia');
    expect(resolveCustomPropSprite({ id: 'wb_koszary_straznicy', kind: 'slavic_cottage' })?.url).toContain(
      'koszary_drewniane'
    );
    expect(resolveCustomPropSprite({ id: 'brzezina_dormitorium_1', kind: 'slavic_cottage' })?.url).toContain(
      'koszary_drewniane'
    );
    expect(resolveCustomPropSprite({ id: 'brzezina_chata', kind: 'slavic_cottage' })?.url).toContain('chata_lesna');
    expect(resolveCustomPropSprite({ id: 'wb_kramik', kind: 'market_stall' })?.url).toContain('stragan_kupiecki');
    expect(resolveCustomPropSprite({ id: 'wb_woz_ostromira', kind: 'market_stall' })?.url).toContain('woz_kupiecki');
    expect(resolveCustomPropSprite({ id: 'wb_studnia', kind: 'slavic_well' })?.url).toContain('studnia_slowianska');
    expect(resolveCustomPropSprite({ id: 'wb_namiot_zwiadowcow', kind: 'ranger_tent' })?.url).toContain(
      'namiot_zwiadowcow'
    );
    expect(resolveCustomPropSprite({ id: 'mlyn_budynek', kind: 'slavic_cottage' })?.url).toContain('stary_mlyn');
    expect(resolveCustomPropSprite({ id: 'lesniczowka_chata', kind: 'slavic_cottage' })?.url).toContain('chata_lesna');
    expect(resolveCustomPropSprite({ id: 'ruiny_mur_znak', kind: 'runic_altar' })?.url).toContain('oltarz_runiczny');
    expect(resolveCustomPropSprite({ id: 'krypta_sarkofag', kind: 'sarcophagus' })?.url).toContain('sarkofag');
    expect(resolveCustomPropSprite({ id: 'trakt_drogowskaz', kind: 'travel_signpost' })?.url).toContain('drogowskaz');
    expect(resolveCustomPropSprite({ id: 'las_sosna', kind: 'pine_tree' })?.url).toContain('drzewo_sosna');
    expect(resolveCustomPropSprite({ id: 'las_sosna', kind: 'pine_tree' })?.allowMirrorX).toBe(true);
    expect(resolveCustomPropSprite({ id: 'skala_1', kind: 'rock_cliff' })?.url).toContain('skala_klif');
    expect(resolveCustomPropSprite({ id: 'skala_1', kind: 'rock_cliff' })?.allowMirrorX).toBe(true);
    expect(resolveCustomPropSprite({ id: 'wb_palisada_s_l1', kind: 'wattle_fence' })?.url).toContain('plot_pleciony');
    expect(resolveCustomPropSprite({ id: 'wb_palisada_s_l1', kind: 'wattle_fence' })?.allowMirrorX).toBeUndefined();

    // Act II landmarks
    expect(resolveCustomPropSprite({ id: 'gluszec_karczma', kind: 'slavic_cottage' })?.url).toContain('karczma');
    expect(resolveCustomPropSprite({ id: 'gluszec_dom_soltysa', kind: 'slavic_cottage' })?.url).toContain(
      'brzezina_dwor'
    );
    expect(resolveCustomPropSprite({ id: 'kapliczka_oltarz', kind: 'travel_signpost' })?.url).toContain(
      'trakt_kapliczka'
    );
    expect(resolveCustomPropSprite({ id: 'spalona_chata_zachod', kind: 'slavic_cottage' })?.url).toContain(
      'ruiny_spalone'
    );
    expect(resolveCustomPropSprite({ id: 'kopalnia_wejscie_glowne', kind: 'rock_cliff' })?.url).toContain(
      'wejscie_kopalni'
    );
    expect(resolveCustomPropSprite({ id: 'kamieniolom_wejscie_sztolni', kind: 'rock_cliff' })?.url).toContain(
      'wejscie_kopalni'
    );
    expect(resolveCustomPropSprite({ id: 'wzgorze_wieza', kind: 'watchtower' })?.url).toContain('wieza_straznicza');

    // Phase 2 global kind painterly props
    expect(resolveCustomPropSprite({ id: 'oboz_ognisko', kind: 'campfire' })?.url).toContain('ognisko');
    expect(resolveCustomPropSprite({ id: 'skrzynia_1', kind: 'chest', isOpen: false })?.url).toContain(
      'skrzynia_zamknieta'
    );
    expect(resolveCustomPropSprite({ id: 'skrzynia_1', kind: 'chest', isOpen: true })?.url).toContain(
      'skrzynia_otwarta'
    );
    expect(resolveCustomPropSprite({ id: 'brzezina_manekin_1', kind: 'training_dummy' })?.url).toContain(
      'manekin_treningowy'
    );
    expect(resolveCustomPropSprite({ id: 'brzezina_sztandar', kind: 'school_banner' })?.url).toContain(
      'sztandar_szkoly'
    );
    expect(resolveCustomPropSprite({ id: 'las_pniak', kind: 'tree_stump' })?.url).toContain('pien_drzewa');
    expect(resolveCustomPropSprite({ id: 'las_pniak', kind: 'tree_stump' })?.allowMirrorX).toBe(true);
    expect(resolveCustomPropSprite({ id: 'las_zwalony', kind: 'fallen_log' })?.url).toContain('zwalony_pien');
    expect(resolveCustomPropSprite({ id: 'las_zwalony', kind: 'fallen_log' })?.allowMirrorX).toBe(true);
    expect(resolveCustomPropSprite({ id: 'las_krzak', kind: 'berry_bush' })?.url).toContain('krzak_jagod');
    expect(resolveCustomPropSprite({ id: 'las_krzak', kind: 'berry_bush' })?.allowMirrorX).toBe(true);
    expect(resolveCustomPropSprite({ id: 'krypta_krysztal', kind: 'arcane_crystal' })?.url).toContain(
      'krysztal_runiczny'
    );
    expect(resolveCustomPropSprite({ id: 'krypta_krysztal', kind: 'arcane_crystal' })?.allowMirrorX).toBe(true);
    expect(resolveCustomPropSprite({ id: 'cmentarz_plot', kind: 'graveyard_fence' })?.url).toContain('plot_cmentarny');

    // Phase 3 global kind painterly props & tactical explosive barrel
    expect(resolveCustomPropSprite({ id: 'brzezina_drogowskaz', kind: 'exit_path' })?.url).toContain('brama_szlaku');
    expect(resolveCustomPropSprite({ id: 'brzezina_skrzynki', kind: 'dungeon_crate' })?.url).toContain(
      'skrzynki_drewniane'
    );
    expect(resolveCustomPropSprite({ id: 'brzezina_beczki', kind: 'dungeon_barrel' })?.url).toContain(
      'beczka_drewniana'
    );
    expect(resolveCustomPropSprite({ id: 'oil_barrel_spalona_1', kind: 'dungeon_barrel' })?.url).toContain(
      'beczka_wybuchowa'
    );
    expect(resolveCustomPropSprite({ id: 'brzezina_stol', kind: 'dungeon_table' })?.url).toContain('stol_drewniany');
    expect(resolveCustomPropSprite({ id: 'brzezina_stol', kind: 'dungeon_table' })?.allowMirrorX).toBe(true);
    expect(resolveCustomPropSprite({ id: 'uroczysko_menhir', kind: 'pillar' })?.url).toContain('filar_kamienny');
    expect(resolveCustomPropSprite({ id: 'uroczysko_menhir', kind: 'pillar' })?.allowMirrorX).toBeUndefined();
    expect(resolveCustomPropSprite({ id: 'brzezina_latarnia', kind: 'torch_sconce' })?.url).toContain('pochodnia_slup');
    expect(resolveCustomPropSprite({ id: 'brzezina_stojak', kind: 'dungeon_support' })?.url).toContain(
      'belka_wspornik'
    );
    expect(resolveCustomPropSprite({ id: 'brzezina_stojak', kind: 'dungeon_support' })?.allowMirrorX).toBe(true);
    expect(resolveCustomPropSprite({ id: 'trakt_sakwa_1', kind: 'ground_loot' })?.url).toContain('sakwa_lup');
    expect(resolveCustomPropSprite({ id: 'trakt_sakwa_1', kind: 'ground_loot' })?.allowMirrorX).toBe(true);
    expect(PAINTERLY_PROP_SPECS.every((s) => s.url.includes('.webp') && s.keyOutWhiteBackground === false)).toBe(true);
  });

  it('registers seamless painterly terrain WebP textures and samples continuous world-space UVs across tile boundaries', () => {
    new OstrzeEngineState();
    expect(PAINTERLY_TERRAIN_SPECS.length).toBeGreaterThanOrEqual(6);
    expect(resolveCustomTerrainTextureUrl('forest_grass')).toContain('teren_trawa.webp');
    expect(resolveCustomTerrainTextureUrl('dirt_path')).toContain('teren_trakt.webp');
    expect(resolveCustomTerrainTextureUrl('forest_soil')).toContain('teren_sciolka.webp');
    expect(resolveCustomTerrainTextureUrl('mossy_cobble')).toContain('teren_bruk.webp');
    expect(resolveCustomTerrainTextureUrl('dungeon_stone')).toContain('teren_lochy.webp');
    expect(resolveCustomTerrainTextureUrl('sanctum_marble')).toContain('teren_marmur.webp');

    // Verify seamless 4x4 world-space UV continuity across adjacent tile edges and wrap-around
    const size = 16;
    const rgba = new Uint8ClampedArray(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4;
        rgba[i] = x * 16;
        rgba[i + 1] = y * 16;
        rgba[i + 2] = 90;
        rgba[i + 3] = 255;
      }
    }
    setCustomTerrainBuffer('forest_grass', rgba, size, size);
    try {
      const buf = { terrain: 'forest_grass' as const, rgba, width: size, height: size };
      const sA = sampleCustomTerrainWorldUv(buf, getCustomTerrainPatchIndex(0, 1), 1.0, 0.5, { r: 0, g: 0, b: 0, nx: 0, ny: 0 });
      const sB = sampleCustomTerrainWorldUv(buf, getCustomTerrainPatchIndex(1, 1), 0.0, 0.5, { r: 0, g: 0, b: 0, nx: 0, ny: 0 });
      expect({ r: sA.r, g: sA.g, b: sA.b }).toEqual({ r: sB.r, g: sB.g, b: sB.b });

      // Wrap-around from tile x=3 edge u=1.0 to tile x=4 (patchX=0) edge u=0.0
      const sWrapA = sampleCustomTerrainWorldUv(buf, getCustomTerrainPatchIndex(3, 2), 1.0, 0.25, { r: 0, g: 0, b: 0, nx: 0, ny: 0 });
      const sWrapB = sampleCustomTerrainWorldUv(buf, getCustomTerrainPatchIndex(4, 2), 0.0, 0.25, { r: 0, g: 0, b: 0, nx: 0, ny: 0 });
      expect({ r: sWrapA.r, g: sWrapA.g, b: sWrapA.b }).toEqual({ r: sWrapB.r, g: sWrapB.g, b: sWrapB.b });

      const tile = generateTilePbrBuffers('forest_grass', 0, getCustomTerrainPatchIndex(2, 1));
      expect(tile.width).toBe(128);
      expect(tile.albedoRGBA[(32 * 128 + 64) * 4 + 2]).toBe(90);
    } finally {
      clearCustomTerrainBuffers();
    }
  });

  it('resolves Stage C painterly WebP portraits by explicit id, speaker pattern, and hero class with fallback', () => {
    expect(REQUIRED_PAINTERLY_PORTRAITS.length).toBeGreaterThanOrEqual(21);
    expect(resolvePainterlyPortraitUrl('Skarimir')).toContain('portret_skarimir.webp');
    expect(resolvePainterlyPortraitUrl('Mistrz Gnieworad')).toContain('portret_gnieworad.webp');
    expect(resolvePainterlyPortraitUrl('Istota zza Gwiazd')).toContain('portret_istota.webp');
    expect(resolveHeroPortraitUrl('miecz')).toContain('hero_miecz.webp');
    expect(resolveHeroPortraitUrl('wlocznia')).toContain('hero_wlocznia.webp');
    expect(resolvePainterlyPortraitUrl('Zupełnie Nieznana Postać')).toBeNull();
    try {
      registerRuntimePainterlyPortrait('portret_skarimir', '/override/portret_skarimir.webp');
      registerRuntimePainterlyPortrait('hero_wlocznia', '/override/hero_wlocznia.webp');

      expect(resolvePainterlyPortraitUrl('Adept Skarimir')).toBe('/override/portret_skarimir.webp');
      expect(resolvePainterlyPortraitUrl('Nieznany', 'portret_skarimir')).toBe(
        '/override/portret_skarimir.webp'
      );
      expect(resolveHeroPortraitUrl('wlocznia')).toBe('/override/hero_wlocznia.webp');
    } finally {
      clearRuntimePainterlyPortraits();
    }
  });

  it('maps 8-way Direction8 into 4-directional painterly actor orientation and matches custom actor sprites', () => {
    expect(REQUIRED_PAINTERLY_ACTORS.length).toBeGreaterThanOrEqual(12);

    // defaultFacing = 'right': N/NE/NW use back view, S/SE/SW/E/W use front view; W/SW/NW mirrorX
    // True 2:1 diamond isometric screen mapping (screenDx = dx - dy, screenDy = dx + dy):
    // 0=N (up-right), 1=NE (right), 2=E (down-right), 3=SE (down),
    // 4=S (down-left), 5=SW (left), 6=W (up-left), 7=NW (up)
    expect(resolveActorSpriteOrientation(0, 'right')).toEqual({ view: 'back', mirrorX: false });
    expect(resolveActorSpriteOrientation(1, 'right')).toEqual({ view: 'front', mirrorX: false });
    expect(resolveActorSpriteOrientation(2, 'right')).toEqual({ view: 'front', mirrorX: false });
    expect(resolveActorSpriteOrientation(3, 'right')).toEqual({ view: 'front', mirrorX: false });
    expect(resolveActorSpriteOrientation(4, 'right')).toEqual({ view: 'front', mirrorX: true });
    expect(resolveActorSpriteOrientation(5, 'right')).toEqual({ view: 'front', mirrorX: true });
    expect(resolveActorSpriteOrientation(6, 'right')).toEqual({ view: 'back', mirrorX: true });
    expect(resolveActorSpriteOrientation(7, 'right')).toEqual({ view: 'back', mirrorX: false });

    try {
      registerCustomActorSprite({
        idPrefix: 'wolf_',
        frontUrl: '/actors/wilk_front.webp',
        backUrl: '/actors/wilk_back.webp',
        defaultFacing: 'right'
      });
      const resolved = resolveCustomActorSprite({ id: 'wolf_alpha', name: 'Szary Basior' });
      expect(resolved?.frontUrl).toBe('/actors/wilk_front.webp');
      expect(resolved?.backUrl).toBe('/actors/wilk_back.webp');
    } finally {
      clearCustomActorSprites();
    }
  });

  it('keys out both outer white margins and enclosed white pockets while preserving warm highlights', () => {
    const w = 9;
    const h = 9;
    const px = new Uint8ClampedArray(w * h * 4);
    const setPx = (x: number, y: number, r: number, g: number, b: number, a = 255) => {
      const i = (y * w + x) * 4;
      px[i] = r;
      px[i + 1] = g;
      px[i + 2] = b;
      px[i + 3] = a;
    };

    // Pure white background everywhere
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) setPx(x, y, 255, 255, 255, 255);
    }
    // Dark outline ring (x=1..7, y=1..7) enclosing an interior pocket (x=2..6, y=2..6)
    for (let i = 1; i <= 7; i++) {
      setPx(i, 1, 35, 30, 25);
      setPx(i, 7, 35, 30, 25);
      setPx(1, i, 35, 30, 25);
      setPx(7, i, 35, 30, 25);
    }
    // Place a warm bright candle/canvas highlight inside the outline (should be preserved)
    setPx(2, 2, 255, 225, 160);
    // Center (4,4) and surrounding (3..5,3..5) remain pure white enclosed pocket (should be keyed out)

    keyOutWhiteBackgroundRgba(px, w, h);

    // Outer corner keyed out
    expect(px[(0 * w + 0) * 4 + 3]).toBe(0);
    // Enclosed white pocket keyed out
    expect(px[(4 * w + 4) * 4 + 3]).toBe(0);
    // Dark outline preserved
    expect(px[(1 * w + 4) * 4 + 3]).toBe(255);
    // Warm highlight preserved
    expect(px[(2 * w + 2) * 4 + 3]).toBe(255);
  });

  it('resolves distinct custom prop sprites for closed vs open states when isOpen is configured', () => {
    registerCustomPropSprite({
      id: 'test_stateful_chest',
      isOpen: false,
      url: 'skrzynia_zamknieta.jpg'
    });
    registerCustomPropSprite({
      id: 'test_stateful_chest',
      isOpen: true,
      url: 'skrzynia_otwarta.jpg'
    });

    expect(
      resolveCustomPropSprite({ id: 'test_stateful_chest', kind: 'chest', isOpen: false })?.url
    ).toBe('skrzynia_zamknieta.jpg');
    expect(
      resolveCustomPropSprite({ id: 'test_stateful_chest', kind: 'chest', isOpen: true })?.url
    ).toBe('skrzynia_otwarta.jpg');
  });

  it('blocks canvas input for all engine and Ostrze modal overlays', () => {
    const selector = getBlockingModalSelector();
    for (const sel of [
      '.credits-modal-backdrop',
      '.character-backdrop',
      '.dialogue-backdrop',
      '.combat-confirm-backdrop',
      '.combat-report-modal-backdrop',
      '.item-details-backdrop',
      '.ostrze-overlay'
    ]) {
      expect(selector).toContain(sel);
    }
  });

  it('computes accurate 2.5D threat zones for telegraphed enemy attacks', () => {
    const cleave = getTelegraphThreatTiles(5, 5, 'heavy_cleave', 12, 12);
    expect(cleave).toHaveLength(8);
    expect(cleave.some((t) => t.x === 5 && t.y === 5)).toBe(false);

    const howl = getTelegraphThreatTiles(5, 5, 'terror_howl', 12, 12);
    expect(howl).toHaveLength(12); // Manhattan radius 2 excluding center
    expect(howl.every((t) => Math.abs(t.x - 5) + Math.abs(t.y - 5) <= 2)).toBe(true);

    // Corner clamping
    const cornerCleave = getTelegraphThreatTiles(0, 0, 'heavy_cleave', 12, 12);
    expect(cornerCleave).toHaveLength(3);
  });

  it('opens combat with a Surprise Attack bonus from real-time exploration while protecting Prologue allies', () => {
    const state = createEmptyOstrzeState(ORIGIN_DATA, 33);
    createCharacter(
      state,
      {
        name: 'Mściwój',
        classId: 'miecz',
        attributes: {
          sila: 7,
          zrecznosc: 6,
          krzepa: 7,
          bystrosc: 5,
          rozum: 8,
          oglada: 4,
          fart: 4
        },
        tagged: ['sieczna', 'skradanie', 'wymowa']
      },
      ORIGIN_DATA
    );

    const engine = new OstrzeEngineState();
    engine.registerCustomScene(createBrzezinaYardScene({ sparingHostile: true }));
    engine.loadCustomScene('brzezina_dziedziniec');
    engine.syncFromOstrzeState(state, ORIGIN_DATA);

    const impactSpy = vi.fn();
    engine.onJuicyImpact = impactSpy;

    // Friendly story NPC (e.g. Gnieworad) cannot be attacked in Prologue
    const ally = engine.npcs.find((n) => !n.combat?.isHostile);
    expect(ally).toBeDefined();
    expect(engine.commandAttackEnemyFromExploration(ally!.id)).toBe(false);

    // Hostile sparring instructor can be initiated with Surprise Attack from exploration
    const hostile = engine.npcs.find((n) => n.combat?.isHostile && n.combat.isAlive);
    expect(hostile).toBeDefined();
    hostile!.combat!.hp = 80;
    hostile!.combat!.maxHp = 80;
    hostile!.tileX = engine.player.tileX + 1;
    hostile!.tileY = engine.player.tileY;
    hostile!.x = hostile!.tileX + 0.5;
    hostile!.y = hostile!.tileY + 0.5;
    engine.isStealthActive = true;

    const ok = engine.commandAttackEnemyFromExploration(hostile!.id);
    expect(ok).toBe(true);
    expect(engine.combatState.active).toBe(true);
    expect(engine.combatLogs.some((l) => l.includes('ATAK Z ZASKOCZENIA'))).toBe(true);
    expect(engine.pendingSurpriseAttack).toBe(false);
  });

  it('fades tall occluding props smoothly only when drawn in front of an actor and detects combat camera deadzone', () => {
    expect(isTallOccludablePropKind('pine_tree')).toBe(true);
    expect(isTallOccludablePropKind('slavic_cottage')).toBe(true);
    expect(isTallOccludablePropKind('watchtower')).toBe(true);
    expect(isTallOccludablePropKind('chest')).toBe(false);
    expect(isTallOccludablePropKind('ground_loot')).toBe(false);

    const treeRect = { left: 100, right: 220, top: 80, bottom: 260 };
    const actorPos = { x: 160, y: 240 };
    // Drawn in front of actor (orderIndex 15 > 10) -> occludes
    expect(doesPropSpriteOccludeActor(treeRect, actorPos, 15, 10)).toBe(true);
    // Drawn behind actor (orderIndex 5 < 10) -> never occludes
    expect(doesPropSpriteOccludeActor(treeRect, actorPos, 5, 10)).toBe(false);
    // Far away -> never occludes
    expect(doesPropSpriteOccludeActor(treeRect, { x: 400, y: 240 }, 15, 10)).toBe(false);

    // Smooth alpha fade down toward 0.36 and back up toward 1.0
    const faded = stepOcclusionAlpha(1.0, true, 0.1, 0.36);
    expect(faded).toBeLessThan(0.75);
    expect(faded).toBeGreaterThan(0.36);
    const settled = stepOcclusionAlpha(0.362, true, 0.1, 0.36);
    expect(settled).toBe(0.36);
    const restored = stepOcclusionAlpha(0.36, false, 0.1, 0.36);
    expect(restored).toBeGreaterThan(0.65);

    // Combat camera deadzone check (1280x720)
    expect(isScreenPointOutsideCameraDeadzone(640, 380, 1280, 720)).toBe(false);
    expect(isScreenPointOutsideCameraDeadzone(1150, 380, 1280, 720)).toBe(true);
    expect(isScreenPointOutsideCameraDeadzone(640, 680, 1280, 720)).toBe(true);
  });

  it('matches all 30 painterly/3D actor archetypes (5 bosses + Stage D + Stage E + Batch 6A) including dynamic hero weapon switching', () => {
    expect(REQUIRED_PAINTERLY_ACTORS).toHaveLength(30);
    const matchKey = (lookup: { id: string; name?: string; title?: string; isPlayer?: boolean; mainHand?: string }) =>
      REQUIRED_PAINTERLY_ACTORS.find((bp) => bp.matcher?.(lookup))?.key;

    expect(matchKey({ id: 'enemy_basior', name: 'Basior z Wąwozu' })).toBe('boss_basior');
    expect(matchKey({ id: 'enemy_bor_herszt', name: 'Herszt Zbójców' })).toBe('boss_herszt');
    expect(matchKey({ id: 'enemy_bagna_boss', name: 'Pradawny Topielec' })).toBe('boss_pradawny_topielec');
    expect(matchKey({ id: 'enemy_oblawa_dowodca', name: 'Herszt Dowódca Obławy' })).toBe('boss_dowodca_oblawy');
    expect(matchKey({ id: 'enemy_kopalnia_zmora_boss', name: 'Zmora z Kopalni' })).toBe('boss_zmora_kopalni');
    expect(matchKey({ id: 'player', isPlayer: true, mainHand: 'weapon_astral_staff' })).toBe('bohater_wlocznia');
    expect(matchKey({ id: 'player', isPlayer: true, mainHand: 'weapon_sunblade_longsword' })).toBe('bohater_miecz');
    expect(matchKey({ id: 'enemy_bagna_utopiec_1', name: 'Utopiec' })).toBe('utopiec');
    expect(matchKey({ id: 'enemy_upior_1', name: 'Upiór Nocy' })).toBe('upior');
    expect(matchKey({ id: 'npc_istota', name: 'Istota zza Gwiazd' })).toBe('istota');
    expect(matchKey({ id: 'npc_ragnoslawa', name: 'Ragnosława' })).toBe('wojowniczka');
    expect(matchKey({ id: 'npc_zona_borka', name: 'Żona Borka' })).toBe('kobieta_wies');
    // Stage E Tier 1 unique story NPCs
    expect(matchKey({ id: 'npc_kurier', name: 'Kurier w Czerwonym Płaszczu' })).toBe('kurier');
    expect(matchKey({ id: 'npc_kowal_zbych', name: 'Kowal Zbych' })).toBe('kowal');
    expect(matchKey({ id: 'npc_wrzosek', name: 'Karczmarz Wrzosek' })).toBe('karczmarz');
    expect(matchKey({ id: 'npc_corka_borka', name: 'Córka Borka' })).toBe('corka_borka');
    expect(matchKey({ id: 'npc_skarimir', name: 'Skarimir' })).toBe('skarimir');
    expect(matchKey({ id: 'npc_wojmir', name: 'Wojmir' })).toBe('wojmir');
    // Batch 6A world archetypes
    expect(matchKey({ id: 'npc_wszebor', name: 'Komendant Wszebor' })).toBe('straznik');
    expect(matchKey({ id: 'enemy_bandyta_1', name: 'Bandyta z Traktu' })).toBe('bandyta');
    expect(matchKey({ id: 'npc_zwiadowca_1', name: 'Zwiadowca Leśny' })).toBe('zwiadowca');
    expect(matchKey({ id: 'npc_ostromir', name: 'Kupiec Ostromir' })).toBe('kupiec');
    expect(matchKey({ id: 'npc_osadnik_1', name: 'Osadnik z Głuszca' })).toBe('wiesniak');
  });

  it('classifies weapon/beast attack VFX styles, grounded battle decal palettes, and ballistic arrow arcs', () => {
    expect(
      resolveCombatAttackVfxKind(
        { id: 'player', mainHand: 'weapon_hunting_bow', x: 2, y: 2 },
        { x: 6, y: 2 }
      )
    ).toBe('projectile');
    expect(
      resolveCombatAttackVfxKind(
        { id: 'player', mainHand: 'weapon_astral_staff', x: 2, y: 2 },
        { x: 3, y: 2 }
      )
    ).toBe('thrust');
    expect(
      resolveCombatAttackVfxKind(
        { id: 'enemy_wilk_1', name: 'Szary Basior', x: 2, y: 2 },
        { x: 3, y: 2 }
      )
    ).toBe('claw');
    expect(
      resolveCombatAttackVfxKind(
        { id: 'player', mainHand: 'weapon_sunblade_longsword', x: 2, y: 2 },
        { x: 3, y: 2 }
      )
    ).toBe('slash');

    expect(resolveActorDecalKind({ id: 'enemy_bandyta_1', name: 'Bandyta' })).toBe('blood');
    expect(resolveActorDecalKind({ id: 'enemy_bagna_utopiec_1', name: 'Utopiec' })).toBe('ichor');
    expect(resolveActorDecalKind({ id: 'enemy_upior_1', name: 'Upiór Nocy' })).toBe('ash');

    const start = computeProjectileArcPoint(0, 100, 200, 100, 0, 20);
    const mid = computeProjectileArcPoint(0, 100, 200, 100, 0.5, 20);
    const end = computeProjectileArcPoint(0, 100, 200, 100, 1, 20);
    expect(start.x).toBe(0);
    expect(start.y).toBe(100);
    expect(mid.x).toBe(100);
    expect(mid.y).toBe(80);
    expect(end.x).toBe(200);
    expect(end.y).toBe(100);
  });

  it('maps Ostrze atmospheric phenomena to 2.5D weather modes and disables outdoor weather indoors', () => {
    expect(mapPhenomenonToWeather('ulewa')).toBe('rain');
    expect(mapPhenomenonToWeather('mgla_poranna')).toBe('fog');
    expect(mapPhenomenonToWeather('mgla_ciszy')).toBe('fog');
    expect(mapPhenomenonToWeather('burza_iskier')).toBe('spark_storm');
    expect(mapPhenomenonToWeather(null)).toBe('clear');

    const clearDay = computeAtmosphericShaderParams({
      weather: 'clear',
      isOutdoor: true,
      isSwamp: false,
      ambient: 0.78,
      lightningFlash: 0.15
    });
    expect(clearDay.cloudShadowStrength).toBeGreaterThan(0);
    expect(clearDay.godRayStrength).toBeGreaterThan(0);
    expect(clearDay.lightningFlash).toBe(0);

    const swampFog = computeAtmosphericShaderParams({
      weather: 'fog',
      isOutdoor: true,
      isSwamp: true,
      ambient: 0.45,
      lightningFlash: 0
    });
    expect(swampFog.mistDensity).toBeGreaterThan(0.09);

    const sparkStorm = computeAtmosphericShaderParams({
      weather: 'spark_storm',
      isOutdoor: true,
      isSwamp: false,
      ambient: 0.35,
      lightningFlash: 0.14
    });
    expect(sparkStorm.lightningFlash).toBeCloseTo(0.14);
    expect(sparkStorm.lightningWarm).toBe(1);

    const indoor = computeAtmosphericShaderParams({
      weather: 'rain',
      isOutdoor: false,
      isSwamp: false,
      ambient: 0.4,
      lightningFlash: 0.16
    });
    expect(indoor.cloudShadowStrength).toBe(0);
    expect(indoor.godRayStrength).toBe(0);
    expect(indoor.lightningFlash).toBe(0);

    // Classic CRPG [Alt] highlight filter
    expect(isPropHighlightableOnAlt({ kind: 'chest' })).toBe(true);
    expect(isPropHighlightableOnAlt({ kind: 'slavic_shrine' })).toBe(true);
    expect(isPropHighlightableOnAlt({ kind: 'ground_loot', isOpen: false })).toBe(true);
    expect(isPropHighlightableOnAlt({ kind: 'ground_loot', isOpen: true })).toBe(false);
    expect(isPropHighlightableOnAlt({ kind: 'pine_tree', interactive: false })).toBe(false);
  });
});
