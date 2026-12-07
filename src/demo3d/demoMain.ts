import { FovGridState } from '@ulf/core/fov';
import {
  IsoSceneView,
  registerCustomActorSprite,
  registerPropVisualTransform
} from '@ulf/renderer/isoSceneView';
import { CrpgGameState, pickNextAttackVariant } from '@ulf/rpg/gameLoop';
import { isWolfRecipe } from '../game/assets/beastSprites';
import { resolveBlender3DActorSpec } from '../game/assets/blender3dActors';
import { getPropVisualTransform } from '../game/assets/buildingScaling';
import { registerOstrzePainterlyProps } from '../game/assets/painterlyProps';
import { registerOstrzePainterlyTerrain } from '../game/assets/painterlyTerrain';
import {
  createShowcaseChoreographyState,
  stepModelShowcaseChoreography
} from '../game/maps/modelShowcaseMap';
import { createDemo3DShowcaseScene } from './demoShowcaseMap';

type HeroClassKey = 'sword' | 'spear';

const HERO_CLASS_CONFIG: Record<
  HeroClassKey,
  { label: string; mainHand: string; title: string; attackDur: number }
> = {
  sword: {
    label: '⚔️ Miecznik [1]',
    mainHand: 'sword_steel',
    title: 'Szermierz · Miecz 3D',
    attackDur: 20 / 24
  },
  spear: {
    label: '🔱 Włóczniczka [2]',
    mainHand: 'spear_ash',
    title: 'Włóczniczka · Włócznia 3D',
    attackDur: 20 / 24
  }
};

function registerOnly3DCharacterModels(): void {
  const wolf3d = resolveBlender3DActorSpec('wolf_ostrze');
  if (wolf3d) {
    registerCustomActorSprite({
      frontUrl: wolf3d.clips.idle?.albedoUrl ?? '',
      spriteSheet3D: wolf3d,
      anchorX: 0.5,
      anchorY: 0.86,
      targetHeightPx: 68,
      defaultFacing: 'right',
      keyOutWhiteBackground: false,
      matcher: (a) => isWolfRecipe(a)
    });
  }

  const spear3d = resolveBlender3DActorSpec('hero_ostrze_spear');
  if (spear3d) {
    registerCustomActorSprite({
      frontUrl: spear3d.clips.idle?.albedoUrl ?? '',
      spriteSheet3D: spear3d,
      anchorX: 0.5,
      anchorY: 0.89,
      targetHeightPx: 88,
      defaultFacing: 'right',
      keyOutWhiteBackground: false,
      matcher: (a) =>
        Boolean(a.isPlayer) &&
        /staff|spear|wloczn|włóczn|drzewc/i.test(`${a.mainHand ?? ''} ${a.title ?? ''}`)
    });
  }

  const sword3d = resolveBlender3DActorSpec('hero_ostrze_sword');
  if (sword3d) {
    registerCustomActorSprite({
      frontUrl: sword3d.clips.idle?.albedoUrl ?? '',
      spriteSheet3D: sword3d,
      anchorX: 0.5,
      anchorY: 0.89,
      targetHeightPx: 88,
      defaultFacing: 'right',
      keyOutWhiteBackground: false,
      matcher: (a) => Boolean(a.isPlayer)
    });
  }
}

class Demo3DGameState extends CrpgGameState {
  public loadDemoScene(): void {
    const scene = createDemo3DShowcaseScene();
    this.resetRuntimeStateForCustomMap();
    this.map = {
      ...scene.map,
      props: scene.map.props.map((p) => ({ ...p })),
      lights: scene.map.lights.map((l) => ({ ...l }))
    };
    this.fov = new FovGridState(this.map.width, this.map.height);
    this.rebuildPropGrid();
    this.bumpMapRevision();

    this.ambientLightIntensity = scene.ambientLightIntensity;
    this.fogOfWarEnabled = false;

    this.player.tileX = scene.spawnX;
    this.player.tileY = scene.spawnY;
    this.player.x = scene.spawnX + 0.5;
    this.player.y = scene.spawnY + 0.5;
    this.player.z = this.map.tiles[scene.spawnY][scene.spawnX].z;
    this.player.path = [];
    this.player.isMoving = false;
    this.player.isFallenCorpse = false;
    this.player.recipe.name = 'Bohater 3D';
    this.player.recipe.title = HERO_CLASS_CONFIG.sword.title;
    this.player.recipe.equipment.mainHand = HERO_CLASS_CONFIG.sword.mainHand;
    this.player.recipe.equipment.offHand = null;
    this.unequipSlotToBackpack('offHand');
    if (this.player.combat) {
      this.player.combat.hp = this.player.combat.maxHp;
      this.player.combat.isAlive = true;
    }

    for (const actor of scene.actors) {
      this.npcs.push({
        ...actor,
        recipe: {
          ...actor.recipe,
          skinTone: { ...actor.recipe.skinTone },
          hairColor: { ...actor.recipe.hairColor },
          equipment: { ...actor.recipe.equipment },
          attributes: { ...actor.recipe.attributes }
        },
        path: [...actor.path],
        combat: actor.combat
          ? { ...actor.combat, proficiencies: { ...actor.combat.proficiencies } }
          : undefined
      });
    }
    this.recomputeFov();
  }
}

async function bootDemo(): Promise<void> {
  const viewport = document.getElementById('demo-viewport');
  const hudRoot = document.getElementById('demo-hud');
  const loadingEl = document.getElementById('demo-loading');
  if (!viewport || !hudRoot) return;

  // Register ONLY painterly terrains, painterly props, and 3D character models (zero 2D actors)
  registerPropVisualTransform(getPropVisualTransform);
  registerOstrzePainterlyTerrain();
  registerOstrzePainterlyProps();
  registerOnly3DCharacterModels();

  const game = new Demo3DGameState();
  game.loadDemoScene();

  let activeClass: HeroClassKey = 'sword';
  const choreography = createShowcaseChoreographyState();

  let renderHud = (): void => {};

  const sceneView = new IsoSceneView(game, () => renderHud());
  sceneView.organicTerrainBlending = true;
  sceneView.showGridInExploration = false;
  sceneView.zoom = 0.92;
  sceneView.targetZoom = 0.92;
  sceneView.timeOfDay = 'dzien';

  await sceneView.mount(viewport);
  sceneView.centerCameraOnPlayer();

  // Hide boot curtain smoothly
  if (loadingEl) {
    loadingEl.classList.add('is-hidden');
    window.setTimeout(() => loadingEl.remove(), 400);
  }

  // Live wolf choreography loop (dueling wolves + blood & claw VFX)
  let lastTs = performance.now();
  const tickChoreography = (now: number): void => {
    const dtSec = Math.min(0.1, Math.max(0, (now - lastTs) / 1000));
    lastTs = now;
    stepModelShowcaseChoreography(game.npcs, dtSec, choreography, (attacker, defender) => {
      sceneView.spawnCombatHitVfx(
        defender.x,
        defender.y,
        defender.z + 0.72,
        false,
        false,
        defender.x - attacker.x,
        defender.y - attacker.y
      );
      sceneView.spawnSlashArc(
        attacker.x,
        attacker.y,
        defender.x,
        defender.y,
        0xd6c7b2,
        attacker.z + 0.55,
        defender.z + 0.55,
        0.85,
        'claw'
      );
      sceneView.spawnGroundDecal(defender.x, defender.y, defender.z, 'blood', 0.65);
    });
    requestAnimationFrame(tickChoreography);
  };
  requestAnimationFrame(tickChoreography);

  // Actions
  const setHeroClass = (cls: HeroClassKey): void => {
    activeClass = cls;
    const cfg = HERO_CLASS_CONFIG[cls];
    game.player.recipe.equipment.mainHand = cfg.mainHand;
    game.player.recipe.title = cfg.title;
    renderHud();
  };

  const toggleCombatStance = (): void => {
    game.combatState.active = !game.combatState.active;
    if (game.combatState.active && game.isStealthActive) {
      game.isStealthActive = false;
    }
    renderHud();
  };

  const toggleStealth = (): void => {
    game.isStealthActive = !game.isStealthActive;
    if (game.isStealthActive && game.combatState.active) {
      game.combatState.active = false;
    }
    renderHud();
  };

  const triggerHeroAttack = (): void => {
    if (game.player.isFallenCorpse) return;
    const cfg = HERO_CLASS_CONFIG[activeClass];
    const dirAngles = [
      [0, -1],
      [1, -1],
      [1, 0],
      [1, 1],
      [0, 1],
      [-1, 1],
      [-1, 0],
      [-1, -1]
    ];
    const [dx, dy] = dirAngles[game.player.direction] ?? [1, 0];
    const tx = game.player.x + dx * 1.25;
    const ty = game.player.y + dy * 1.25;

    const nextVariant = pickNextAttackVariant(game.player.attackVariant);
    game.player.attackVariant = nextVariant;
    game.player.attackAnimMaxTimer = cfg.attackDur;
    game.player.attackAnimTimer = cfg.attackDur;
    game.player.attackTargetX = tx;
    game.player.attackTargetY = ty;

    const vfxStyle = activeClass === 'sword' ? 'slash' : 'thrust';
    const vfxColor = activeClass === 'spear' ? 0xcfdce8 : 0xe4eaf2;
    sceneView.spawnSlashArc(
      game.player.x,
      game.player.y,
      tx,
      ty,
      vfxColor,
      game.player.z + 0.95,
      game.player.z + 0.85,
      0.95,
      vfxStyle
    );
  };

  const triggerHeroHit = (): void => {
    if (game.player.isFallenCorpse) return;
    game.player.hitRecoilMaxTimer = 0.5;
    game.player.hitRecoilTimer = 0.5;
    game.player.damageFlashTimer = 0.22;
    sceneView.spawnCombatHitVfx(
      game.player.x,
      game.player.y,
      game.player.z + 0.95,
      false,
      false,
      0.5,
      0.5
    );
  };

  const toggleHeroDeath = (): void => {
    const fallen = !game.player.isFallenCorpse;
    game.player.isFallenCorpse = fallen;
    if (game.player.combat) {
      game.player.combat.isAlive = !fallen;
      game.player.combat.hp = fallen ? 0 : game.player.combat.maxHp;
    }
    game.player.path = [];
    game.player.isMoving = false;
    renderHud();
  };

  // Build minimal model-switcher HUD (ONLY Miecznik / Włóczniczka 3D showcase)
  const makeBtn = (label: string, title: string, active: boolean, onClick: () => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = active ? 'demo-btn is-active' : 'demo-btn';
    b.textContent = label;
    b.title = title;
    b.addEventListener('click', onClick);
    return b;
  };

  renderHud = (): void => {
    hudRoot.innerHTML = '';

    const bar = document.createElement('div');
    bar.className = 'demo-bar';
    bar.setAttribute('data-testid', 'showcase3d-model-bar');

    (['sword', 'spear'] as HeroClassKey[]).forEach((cls) => {
      bar.appendChild(
        makeBtn(
          HERO_CLASS_CONFIG[cls].label,
          `Przełącz model 3D postaci: ${HERO_CLASS_CONFIG[cls].title}`,
          activeClass === cls,
          () => setHeroClass(cls)
        )
      );
    });

    hudRoot.appendChild(bar);
  };

  renderHud();

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === '1') setHeroClass('sword');
    else if (k === '2') setHeroClass('spear');
    else if (k === 'g') toggleCombatStance();
    else if (k === 'c') toggleStealth();
    else if (k === ' ' || e.code === 'Space') {
      e.preventDefault();
      triggerHeroAttack();
    } else if (k === 'h') triggerHeroHit();
    else if (k === 'x') toggleHeroDeath();
    else if (k === 'q') sceneView.rotateCamera(-1);
    else if (k === 'e') sceneView.rotateCamera(1);
  });
}

void bootDemo();
