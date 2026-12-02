import { describe, expect, it, vi } from 'vitest';
import {
  classifyCombatImpact,
  computeActorLocomotionPose,
  computeArcanePulseScale,
  computeAttackLungeTransform,
  computeDeathCollapsePose,
  computeDodgeGhostOffset,
  computeFearTrembleOffset,
  computeFloatingTextMotion,
  computeHitRecoilTransform,
  computeHoverFloatTransform,
  computeIdleBreathingTransform,
  computeIdleSecondarySway,
  computePropReactionTransform,
  computeStopSettleTransform,
  computeTelegraphAnticipationPose,
  computeTurnPivotScaleX,
  computeWalkStrideTransform,
  computeWindSwaySkew,
  isHoveringActor,
  isNpcNameCoveredBySpeechMarker,
  resolveActorMotionArchetype,
  resolveNonOverlappingLabelPosition,
  STOP_SETTLE_DURATION_SEC,
  TURN_PIVOT_DURATION_SEC,
  type LabelRect
} from '@ulf/renderer/sceneMotion';
import {
  IDLE_ALIVE_FRAME_COUNT,
  synthesizeArticulatedActorAtlas,
  synthesizeArticulatedActorFrames,
  synthesizeSpriteNormalMap
} from '@ulf/renderer/painterlySpriteAnimator';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { createBrzezinaYardScene } from '../src/game/maps/prologueMaps';

describe('2.5D Living World & Combat Game Feel (sceneMotion)', () => {
  it('applies organic wind sway only to foliage/banners with spatial phase and respects reducedMotion', () => {
    const oakA = computeWindSwaySkew('ancient_oak', 4, 6, 1.2, false);
    const oakB = computeWindSwaySkew('ancient_oak', 12, 10, 1.2, false);
    const banner = computeWindSwaySkew('school_banner', 4, 6, 0.7, false);

    expect(Math.abs(oakA)).toBeGreaterThan(0);
    expect(Math.abs(oakA)).toBeLessThan(0.06);
    expect(oakA).not.toBeCloseTo(oakB, 4);
    expect(Math.abs(banner)).toBeGreaterThan(0);

    // Rigid structures never sway
    expect(computeWindSwaySkew('slavic_cottage', 4, 6, 1.2, false)).toBe(0);
    expect(computeWindSwaySkew('chest', 4, 6, 1.2, false)).toBe(0);
    expect(computeWindSwaySkew('rock_cliff', 4, 6, 1.2, false)).toBe(0);

    // Reduced motion disables wind sway completely
    expect(computeWindSwaySkew('pine_tree', 4, 6, 1.2, true)).toBe(0);
    expect(computeWindSwaySkew('school_banner', 4, 6, 0.7, true)).toBe(0);
  });

  it('pulses arcane crystals subtly while keeping non-arcane props neutral', () => {
    const pulse1 = computeArcanePulseScale('arcane_crystal', 3, 5, 0.2, false);
    const pulse2 = computeArcanePulseScale('arcane_crystal', 3, 5, 1.1, false);
    expect(pulse1.glowAlpha).toBeGreaterThan(0.1);
    expect(pulse1.scale).not.toBeCloseTo(pulse2.scale, 4);

    const reduced = computeArcanePulseScale('arcane_crystal', 3, 5, 1.1, true);
    expect(reduced.scale).toBe(1);
    expect(reduced.glowAlpha).toBeGreaterThan(0);

    expect(computeArcanePulseScale('campfire', 3, 5, 1.1, false)).toEqual({
      scale: 1,
      glowAlpha: 0
    });
  });

  it('computes reactive prop transforms for training dummy rock and chest pop', () => {
    const rockMid = computePropReactionTransform('rock', 0.15, false);
    expect(Math.abs(rockMid.skewX)).toBeGreaterThan(0.05);
    expect(rockMid.offsetY).toBe(0);

    const popMid = computePropReactionTransform('pop', 0.5, false);
    expect(popMid.offsetY).toBeLessThan(-4);

    expect(computePropReactionTransform('rock', 0.2, true)).toEqual({
      offsetY: 0,
      skewX: 0,
      scaleX: 1,
      scaleY: 1
    });
    expect(computePropReactionTransform('pop', 1.0, false)).toEqual({
      offsetY: 0,
      skewX: 0,
      scaleX: 1,
      scaleY: 1
    });
  });

  it('computes idle breathing, stealth crouch, and suppresses bob while moving or reducedMotion', () => {
    const calm = computeIdleBreathingTransform('hero', 0.8, false, false, false, false);
    const stealth = computeIdleBreathingTransform('hero', 0.8, false, false, true, false);
    const moving = computeIdleBreathingTransform('hero', 0.8, false, true, false, false);
    const reduced = computeIdleBreathingTransform('hero', 0.8, true, false, false, true);

    expect(calm.scaleY).not.toBe(1);
    expect(stealth.scaleY).toBeLessThan(calm.scaleY);
    expect(moving).toEqual({ offsetY: 0, scaleX: 1, scaleY: 1 });
    expect(reduced).toEqual({ offsetY: 0, scaleX: 1, scaleY: 1 });
  });

  it('classifies combat attack outcomes into dodge, parry, hit, and critical categories', () => {
    expect(
      classifyCombatImpact({
        hit: false,
        critical: false,
        rawDamage: 10,
        mitigatedByArmor: 0,
        damageDealt: 0
      })
    ).toBe('dodge');

    expect(
      classifyCombatImpact({
        hit: true,
        critical: false,
        rawDamage: 10,
        mitigatedByArmor: 7,
        damageDealt: 3
      })
    ).toBe('parry');

    expect(
      classifyCombatImpact({
        hit: true,
        critical: false,
        rawDamage: 10,
        mitigatedByArmor: 2,
        damageDealt: 8
      })
    ).toBe('hit');

    expect(
      classifyCombatImpact({
        hit: true,
        critical: true,
        rawDamage: 18,
        mitigatedByArmor: 2,
        damageDealt: 16
      })
    ).toBe('critical');
  });

  it('interpolates death collapse smoothly and snaps immediately under reducedMotion', () => {
    const start = computeDeathCollapsePose(0, false);
    const mid = computeDeathCollapsePose(0.5, false);
    const end = computeDeathCollapsePose(1, false);
    const reduced = computeDeathCollapsePose(0.1, true);

    expect(start.scaleY).toBe(1);
    expect(start.rotation).toBe(0);
    expect(mid.scaleY).toBeLessThan(start.scaleY);
    expect(mid.scaleY).toBeGreaterThan(end.scaleY);
    expect(mid.bloodPoolScale).toBeGreaterThan(start.bloodPoolScale);
    expect(end.scaleY).toBeCloseTo(0.38, 2);
    expect(end.rotation).toBeCloseTo(0.42, 2);
    expect(reduced).toEqual(end);
  });

  it('computes dodge sidestep ghost offset and fear tremble with reducedMotion gating', () => {
    const dodge = computeDodgeGhostOffset(0.5, 1, 0, false);
    expect(Math.hypot(dodge.offsetX, dodge.offsetY)).toBeGreaterThan(4);
    expect(dodge.ghostAlpha).toBeGreaterThan(0.15);
    expect(computeDodgeGhostOffset(0.5, 1, 0, true)).toEqual({
      offsetX: 0,
      offsetY: 0,
      ghostAlpha: 0
    });

    expect(Math.abs(computeFearTrembleOffset('hero', 0.25, false))).toBeGreaterThan(0);
    expect(computeFearTrembleOffset('hero', 0.25, true)).toBe(0);
  });

  it('exposes visual statuses and triggers prop reactions from OstrzeEngineState', () => {
    const engine = new OstrzeEngineState();
    engine.registerCustomScene(createBrzezinaYardScene({ sparingHostile: false }));
    engine.loadCustomScene('brzezina_dziedziniec');

    const reactionSpy = vi.fn();
    engine.onPropReaction = reactionSpy;

    const dummy = engine.map.props.find((p) => p.kind === 'training_dummy');
    const chest = engine.map.props.find((p) => p.kind === 'chest');
    expect(dummy).toBeDefined();
    expect(chest).toBeDefined();

    engine.togglePropInteraction(dummy!.id);
    expect(reactionSpy).toHaveBeenCalledWith(dummy!.id, 'rock');

    engine.togglePropInteraction(chest!.id);
    expect(reactionSpy).toHaveBeenCalledWith(chest!.id, 'pop');

    engine.applyEnemyBurn('enemy_1', 2);
    expect(engine.getActorVisualStatuses('enemy_1')).toEqual(['podpalenie']);
    expect(engine.getActorVisualStatuses(engine.player.id)).toEqual([]);
  });

  it('de-overlaps adjacent prop and NPC labels (e.g. SKARIMIR next to Obozowe Ognisko)', () => {
    const placed: LabelRect[] = [];
    const propPos = resolveNonOverlappingLabelPosition(
      200,
      300,
      110,
      16,
      [
        { x: 0, y: -42 },
        { x: 0, y: -64 }
      ],
      placed
    );
    const npcPos = resolveNonOverlappingLabelPosition(
      195,
      335,
      80,
      16,
      [
        { x: 0, y: -79 },
        { x: 0, y: -105 }
      ],
      placed
    );

    expect(propPos).toEqual({ x: 200, y: 258 });
    // First NPC candidate (335 - 79 = 256) collides with prop label (258), so it shifts cleanly upward
    expect(npcPos).toEqual({ x: 195, y: 230 });
    expect(placed).toHaveLength(2);
  });

  it('punches floating combat numbers with pop-in scale, late fade, and reducedMotion safety', () => {
    const critPeak = computeFloatingTextMotion(0.11, 1.0, true, false);
    const hitPeak = computeFloatingTextMotion(0.11, 1.0, false, false);
    const lateFade = computeFloatingTextMotion(0.9, 1.0, false, false);
    const reduced = computeFloatingTextMotion(0.11, 1.0, true, true);

    expect(critPeak.scale).toBeGreaterThan(hitPeak.scale);
    expect(critPeak.alpha).toBe(1);
    expect(lateFade.alpha).toBeLessThan(0.5);
    expect(lateFade.offsetY).toBeLessThan(-10);
    expect(reduced.offsetY).toBe(0);
    expect(reduced.scale).toBeCloseTo(1.12, 2);
  });

  it('deduplicates NPC nameplates when persistent speech markers already show the NPC name', () => {
    expect(isNpcNameCoveredBySpeechMarker('💬 Czcibor', 'Wartownik Czcibor')).toBe(true);
    expect(isNpcNameCoveredBySpeechMarker('🌿 Zielarka', 'Bagienna Zielarka')).toBe(true);
    expect(isNpcNameCoveredBySpeechMarker('💬 Pustelnik Rudy', 'Pustelnik Rudy (Pielgrzym)')).toBe(true);
    expect(isNpcNameCoveredBySpeechMarker('❗ Mistrz Gnieworad', 'Mistrz Gnieworad')).toBe(true);
    // Pure icon markers or unrelated barks must NOT hide the nameplate
    expect(isNpcNameCoveredBySpeechMarker('❗', 'Kupiec Ostromir')).toBe(false);
    expect(isNpcNameCoveredBySpeechMarker('Dzisiaj chłodno w lesie.', 'Wojmir Cienki')).toBe(false);
  });

  it('produces organic continuous walk stride bounce, squash/stretch, and sway while moving', () => {
    const plant = computeWalkStrideTransform(0, false, false);
    const leftApex = computeWalkStrideTransform(1, false, false);
    const rightApex = computeWalkStrideTransform(3, false, false);
    const stealthApex = computeWalkStrideTransform(1, true, false);
    const reduced = computeWalkStrideTransform(1, false, true);

    expect(plant.offsetY).toBeCloseTo(0, 3);
    expect(leftApex.offsetY).toBeLessThan(-2.5);
    expect(leftApex.rotation).toBeGreaterThan(0.02);
    expect(rightApex.rotation).toBeLessThan(-0.02);
    expect(Math.abs(stealthApex.rotation)).toBeLessThan(Math.abs(leftApex.rotation));
    expect(reduced).toEqual({ offsetY: 0, scaleX: 1, scaleY: 1, rotation: 0 });
  });

  it('animates hovering wisps, asymmetric attack lunges, hit recoil, and boss telegraph poses', () => {
    expect(isHoveringActor('enemy_blednik_1', 'Błędnik Bagienny')).toBe(true);
    expect(isHoveringActor('enemy_upior', 'Upiór z Krypty')).toBe(true);
    expect(isHoveringActor('enemy_wilk_1', 'Dziki Wilk')).toBe(false);

    const wisp = computeHoverFloatTransform('enemy_blednik_1', 0.9, false, false);
    expect(wisp.offsetY).toBeLessThan(-1);

    // Attack lunge: wind-up pulls back (< 0), strike snaps forward (> 1)
    const windup = computeAttackLungeTransform(0.15, false);
    const strike = computeAttackLungeTransform(0.45, false);
    expect(windup.distFactor).toBeLessThan(0);
    expect(strike.distFactor).toBeGreaterThan(1.0);

    // Hit recoil: quick peak knockback and squash
    const recoilPeak = computeHitRecoilTransform(0.2, false);
    expect(recoilPeak.distFactor).toBeGreaterThan(0.9);
    expect(recoilPeak.scaleY).toBeLessThan(0.95);

    // Boss telegraph anticipation: heavy_cleave coils down, terror_howl swells up
    const cleave = computeTelegraphAnticipationPose('heavy_cleave', 0.5, false);
    const howl = computeTelegraphAnticipationPose('terror_howl', 0.5, false);
    expect(cleave.scaleY).toBeLessThan(0.96);
    expect(howl.scaleY).toBeGreaterThan(1.04);
  });

  it('computes fluid 2.5D locomotion pose with forward lean, stop-settle, turn-pivot, and idle sway', () => {
    // Walking right -> negative skewX leans upper body forward (+X)
    const walkRight = computeActorLocomotionPose(1.0, 1.0, 1.0, false, true, false);
    const walkLeft = computeActorLocomotionPose(1.0, -1.0, 1.0, false, true, false);
    const walkBlendHalf = computeActorLocomotionPose(1.0, 1.0, 0.5, false, true, false);
    const walkReduced = computeActorLocomotionPose(1.0, 1.0, 1.0, false, true, true);

    expect(walkRight.skewX).toBeLessThan(0);
    expect(walkLeft.skewX).toBeGreaterThan(0);
    expect(Math.abs(walkRight.offsetX)).toBeGreaterThan(0.5);
    expect(walkRight.offsetY).toBeLessThan(-2.5);
    expect(Math.abs(walkBlendHalf.offsetY)).toBeLessThan(Math.abs(walkRight.offsetY));
    expect(walkReduced).toEqual({
      offsetX: 0,
      offsetY: 0,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      skewX: 0
    });

    // Stop-settle applies landing knee squash & forward inertia, then settles cleanly to neutral
    const settleMid = computeStopSettleTransform(STOP_SETTLE_DURATION_SEC * 0.35, 1.0, false);
    const settleDone = computeStopSettleTransform(STOP_SETTLE_DURATION_SEC, 1.0, false);
    const settleReduced = computeStopSettleTransform(STOP_SETTLE_DURATION_SEC * 0.35, 1.0, true);
    expect(settleMid.scaleY).toBeLessThan(0.99);
    expect(settleMid.scaleX).toBeGreaterThan(1.01);
    expect(settleMid.skewX).toBeLessThan(0);
    expect(settleDone).toEqual({ offsetY: 0, scaleX: 1, scaleY: 1, skewX: 0 });
    expect(settleReduced).toEqual({ offsetY: 0, scaleX: 1, scaleY: 1, skewX: 0 });

    // Turn pivot squeezes horizontally on facing flip, settles to 1.0
    const pivotStart = computeTurnPivotScaleX(0, false);
    const pivotMid = computeTurnPivotScaleX(TURN_PIVOT_DURATION_SEC * 0.5, false);
    const pivotDone = computeTurnPivotScaleX(TURN_PIVOT_DURATION_SEC, false);
    expect(pivotStart).toBeCloseTo(0.64, 2);
    expect(pivotMid).toBeGreaterThan(pivotStart);
    expect(pivotDone).toBe(1.0);
    expect(computeTurnPivotScaleX(0, true)).toBe(1.0);

    // Idle secondary sway: alive weight shift in exploration, forward lean in combat/stealth
    const idleCalm = computeIdleSecondarySway('hero', 0.9, false, false, 1, false);
    const idleCombat = computeIdleSecondarySway('hero', 0.9, true, false, 1, false);
    const idleStealth = computeIdleSecondarySway('hero', 0.9, false, true, 1, false);
    expect(Math.abs(idleCalm.skewX)).toBeGreaterThan(0);
    expect(idleCombat.skewX).toBeLessThan(0);
    expect(idleStealth.skewX).toBeLessThan(-0.03);
    expect(computeIdleSecondarySway('hero', 0.9, true, false, 1, true)).toEqual({
      skewX: 0,
      rotation: 0
    });
  });

  it('carries step distance smoothly across tile boundaries with momentum ramp-up', () => {
    const engine = new OstrzeEngineState();
    engine.registerCustomScene(createBrzezinaYardScene({ sparingHostile: false }));
    engine.loadCustomScene('brzezina_dziedziniec');

    const startX = engine.player.tileX;
    const startY = engine.player.tileY;
    const targetX = startX + 3;
    const targetY = startY;
    const moved = engine.commandPlayerMoveTo(targetX, targetY);
    expect(moved).toBe(true);
    expect(engine.player.isMoving).toBe(true);

    // Advance in realistic 60fps steps and verify momentum ramps up and reaches exact destination cleanly
    let sawPartialMomentum = false;
    let sawFullMomentum = false;
    for (let i = 0; i < 120 && engine.player.isMoving; i++) {
      engine.update(1 / 60);
      const m = engine.player.moveMomentum ?? 0;
      if (m > 0.5 && m < 0.95) sawPartialMomentum = true;
      if (m >= 0.99) sawFullMomentum = true;
    }

    expect(sawPartialMomentum).toBe(true);
    expect(sawFullMomentum).toBe(true);
    expect(engine.player.isMoving).toBe(false);
    expect(engine.player.tileX).toBe(targetX);
    expect(engine.player.tileY).toBe(targetY);
  });

  it('classifies NPCs, beasts, monsters, spirits, and bosses into distinct locomotion archetypes', () => {
    expect(resolveActorMotionArchetype('enemy_wilk_1', 'Dziki Wilk')).toBe('quadruped');
    expect(resolveActorMotionArchetype('enemy_dzik_1', 'Odyniec')).toBe('quadruped');
    expect(resolveActorMotionArchetype('npc_pies_burek', 'Burek')).toBe('quadruped');
    expect(resolveActorMotionArchetype('enemy_zmija_1', 'Żmija Leśna')).toBe('slither');
    expect(resolveActorMotionArchetype('enemy_skrzat_1', 'Skrzat Bagienny')).toBe('skitter');
    expect(resolveActorMotionArchetype('enemy_utopiec_1', 'Utopiec')).toBe('shamble');
    expect(resolveActorMotionArchetype('enemy_blednik_1', 'Błędnik')).toBe('hover');
    expect(resolveActorMotionArchetype('npc_istota', 'Istota zza Gwiazd')).toBe('hover');
    expect(
      resolveActorMotionArchetype('enemy_herszt', 'Herszt Zbójów', { isBossOrElite: true })
    ).toBe('heavy_boss');
    expect(resolveActorMotionArchetype('npc_ostromir', 'Kupiec Ostromir')).toBe('humanoid');

    // Slither stays glued to ground (offsetY === 0) with strong lateral wave
    const viper = computeActorLocomotionPose(0.7, 1, 1, false, true, false, 'slither');
    expect(viper.offsetY).toBe(0);
    expect(Math.abs(viper.offsetX)).toBeGreaterThan(1.5);

    // Skitter hops higher than heavy boss march
    const skrzat = computeActorLocomotionPose(0.74, 1, 1, false, true, false, 'skitter');
    const boss = computeActorLocomotionPose(1.25, 1, 1, false, true, false, 'heavy_boss');
    expect(skrzat.offsetY).toBeLessThan(boss.offsetY);

    // Heavy boss has heavier stop-settle squash than humanoid; slither has zero vertical squash
    const bossSettle = computeStopSettleTransform(STOP_SETTLE_DURATION_SEC * 0.35, 1, false, 'heavy_boss');
    const humanSettle = computeStopSettleTransform(STOP_SETTLE_DURATION_SEC * 0.35, 1, false, 'humanoid');
    const viperSettle = computeStopSettleTransform(STOP_SETTLE_DURATION_SEC * 0.35, 1, false, 'slither');
    expect(bossSettle.scaleY).toBeLessThan(humanSettle.scaleY);
    expect(viperSettle.offsetY).toBe(0);

    // Hovering spirits lean smoothly into their glide direction
    const wispMovingRight = computeHoverFloatTransform('enemy_blednik_1', 0.9, true, false, 1);
    expect(wispMovingRight.skewX).toBeLessThan(-0.05);
  });

  it('synthesizes 4 articulated limb-deformed animation frames for painterly sprites with untouched idle frame 0', () => {
    const w = 32;
    const h = 32;
    const src = new Uint8ClampedArray(w * h * 4);
    // Paint a solid body + front leg (lower-right) + hind leg (lower-left)
    for (let y = 8; y < 30; y++) {
      for (let x = 6; x < 26; x++) {
        const i = (y * w + x) * 4;
        src[i] = 140;
        src[i + 1] = 120;
        src[i + 2] = 100;
        src[i + 3] = 255;
      }
    }

    const quadFrames = synthesizeArticulatedActorFrames(src, w, h, 'quadruped');
    expect(quadFrames).toHaveLength(12);
    expect(quadFrames[0]).toEqual(src);

    // Frame 3 (+π/2 extended leap) and Frame 9 (-π/2 compressed gather) must differ visibly in the leg region
    let diff39 = 0;
    for (let y = 18; y < 30; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4 + 3;
        diff39 += Math.abs(quadFrames[3][idx] - quadFrames[9][idx]);
      }
    }
    expect(diff39).toBeGreaterThan(2000);

    const humanFrames = synthesizeArticulatedActorFrames(src, w, h, 'humanoid');
    expect(humanFrames).toHaveLength(12);
    expect(humanFrames[0]).toEqual(src);

    const normal = synthesizeSpriteNormalMap(quadFrames[1], w, h);
    expect(normal.length).toBe(src.length);
  });

  it('synthesizes layered living-idle and combat poses (wind-up, strike, hit recoil) for quadrupeds and humanoids', () => {
    const w = 40;
    const h = 40;
    const src = new Uint8ClampedArray(w * h * 4);
    for (let y = 8; y < 34; y++) {
      for (let x = 8; x < 32; x++) {
        const i = (y * w + x) * 4;
        src[i] = 150;
        src[i + 1] = 125;
        src[i + 2] = 105;
        src[i + 3] = 255;
      }
    }

    const diffBuffers = (a: Uint8ClampedArray, b: Uint8ClampedArray): number => {
      let sum = 0;
      for (let i = 3; i < a.length; i += 4) {
        sum += Math.abs(a[i] - b[i]);
      }
      return sum;
    };

    for (const archetype of ['quadruped', 'humanoid', 'slither', 'hover'] as const) {
      const atlas = synthesizeArticulatedActorAtlas(src, w, h, archetype);
      expect(atlas.walkFrames).toHaveLength(12);
      expect(atlas.idleFrames).toHaveLength(IDLE_ALIVE_FRAME_COUNT);
      expect(atlas.idleFrames[0]).toEqual(src);
      expect(atlas.attackWindup.length).toBe(src.length);
      expect(atlas.attackStrike.length).toBe(src.length);
      expect(atlas.attackFollowThrough.length).toBe(src.length);
      expect(atlas.hitRecoil.length).toBe(src.length);

      // Combat poses must visibly articulate away from neutral idle and from each other
      expect(diffBuffers(atlas.attackWindup, src)).toBeGreaterThan(500);
      expect(diffBuffers(atlas.attackStrike, src)).toBeGreaterThan(500);
      expect(diffBuffers(atlas.attackFollowThrough, src)).toBeGreaterThan(250);
      expect(diffBuffers(atlas.hitRecoil, src)).toBeGreaterThan(500);
      expect(diffBuffers(atlas.attackWindup, atlas.attackStrike)).toBeGreaterThan(500);
      expect(diffBuffers(atlas.attackStrike, atlas.attackFollowThrough)).toBeGreaterThan(250);
    }
  });
});
