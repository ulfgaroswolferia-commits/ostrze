import { describe, expect, it } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import {
  authenticateWithEmailAccount,
  authenticateWithGatePassword,
  isServerAuthGateRequired
} from '../src/game/auth/authService';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createBrzezinaYardScene } from '../src/game/maps/prologueMaps';
import { createCharacter } from '../src/game/rules/character';
import { PrologueDirector } from '../src/game/scenes/PrologueDirector';
import { renderCreditsLicenseView } from '../src/game/ui/views/CreditsLicenseView';
import { renderLoginGateView } from '../src/game/ui/views/LoginGateView';

function makeFakeRoot(): HTMLElement {
  return {
    innerHTML: '',
    querySelector: () => null,
    querySelectorAll: () => []
  } as unknown as HTMLElement;
}

describe('Server Login Gate, License & Credits, and Prologue Showcase', () => {
  it('validates the server gate password ("ostrze") and rejects invalid inputs', async () => {
    const emptyRes = await authenticateWithGatePassword('   ');
    expect(emptyRes.ok).toBe(false);

    const wrongRes = await authenticateWithGatePassword('zlehaslo');
    expect(wrongRes.ok).toBe(false);

    const okRes = await authenticateWithGatePassword('ostrze');
    expect(okRes.ok).toBe(true);
    expect(okRes.session?.mode).toBe('password_gate');

    const emailStub = await authenticateWithEmailAccount({
      email: 'test@example.com',
      password: 'secret',
      mode: 'register'
    });
    expect(emailStub.ok).toBe(false);
    expect(emailStub.error).toContain('e-mail');
  });

  it('requires auth gate in production builds or ?auth=1, respects VITE_SERVER_GATE, and bypasses ?dev=1 only outside prod', () => {
    expect(isServerAuthGateRequired({ isProd: true, search: '' })).toBe(true);
    expect(isServerAuthGateRequired({ isProd: false, search: '' })).toBe(false);
    expect(isServerAuthGateRequired({ isProd: false, search: '?auth=1' })).toBe(true);
    expect(isServerAuthGateRequired({ isProd: true, search: '?dev=1' })).toBe(true);
    expect(isServerAuthGateRequired({ isProd: true, search: '', gateEnv: 'false' })).toBe(false);
    expect(isServerAuthGateRequired({ isProd: true, search: '', gateEnv: '0' })).toBe(false);
    expect(isServerAuthGateRequired({ isProd: false, search: '', gateEnv: 'true' })).toBe(true);
    expect(isServerAuthGateRequired({ isProd: true, search: '?auth=1', gateEnv: 'false' })).toBe(true);
    expect(isServerAuthGateRequired({ isProd: false, search: '?dev=1', gateEnv: 'true' })).toBe(false);
  });

  it('renders LoginGateView with password tab and future e-mail account tab', () => {
    const root = makeFakeRoot();
    renderLoginGateView({
      root,
      onAuthenticated: () => undefined,
      onOpenCredits: () => undefined
    });

    expect(root.innerHTML).toContain('data-auth-gate="true"');
    expect(root.innerHTML).toContain('ostrze-auth-password');
    expect(root.innerHTML).toContain('Konto e-mail');
    expect(root.innerHTML).toContain('Wkrótce');
  });

  it('renders authors inside CreditsLicenseView and license info on license tab', () => {
    const rootCredits = makeFakeRoot();
    renderCreditsLicenseView({
      root: rootCredits,
      initialTab: 'credits',
      onClose: () => undefined
    });
    expect(rootCredits.innerHTML).toContain('Twiist');
    expect(rootCredits.innerHTML).toContain('Ulfgaros');

    const rootLicense = makeFakeRoot();
    renderCreditsLicenseView({
      root: rootLicense,
      initialTab: 'license',
      onClose: () => undefined
    });
    expect(rootLicense.innerHTML).toContain('PixiJS');
    expect(rootLicense.innerHTML).toContain('MIT');
  });

  it('exposes interactive shrine, campfire, dummy, chest, herbs, and berries in Brzezina Prologue', () => {
    const scene = createBrzezinaYardScene();
    const byId = new Map(scene.map.props.map((p) => [p.id, p]));

    expect(byId.get('brzezina_kapliczka')?.interactive).toBe(true);
    expect(byId.get('brzezina_kukla_1')?.interactive).toBe(true);
    expect(byId.get('brzezina_skrzynia_adepta')?.interactive).toBe(true);
    expect(byId.get('brzezina_kwiaty')?.interactive).toBe(true);
    expect(byId.get('brzezina_jagody')?.interactive).toBe(true);
    expect(byId.get('brzezina_sztandar_l')?.kind).toBe('school_banner');
    expect(byId.get('brzezina_sztandar_p')?.kind).toBe('school_banner');

    const engine = new OstrzeEngineState();
    const director = new PrologueDirector({ engine, seed: 42 });
    createCharacter(
      director.state,
      {
        name: 'Mściwój',
        classId: 'miecz',
        attributes: {
          sila: 8,
          zrecznosc: 7,
          krzepa: 5,
          bystrosc: 5,
          rozum: 6,
          oglada: 5,
          fart: 5
        },
        tagged: ['sieczna', 'wymowa', 'skradanie']
      },
      ORIGIN_DATA
    );
    director.enterBrzezinaSparingPhase();

    const moneyBefore = director.state.character!.money;
    expect(director.handlePropInteract('brzezina_kukla_1')).toBe(true);
    expect(director.state.vars.brzezina_manekin_hits).toBe(1);

    expect(director.handlePropInteract('brzezina_skrzynia_adepta')).toBe(true);
    expect(director.state.flags.brzezina_skrzynia_otwarta).toBe(true);
    expect(director.state.character!.money).toBe(moneyBefore + 6);
    expect(director.state.inventory.items.some((i) => i.id === 'opatrunek' && i.qty >= 1)).toBe(true);
    expect(director.state.inventory.items.some((i) => i.id === 'ziola_lesne' && i.qty >= 2)).toBe(true);

    // Second click on chest does not duplicate loot
    expect(director.handlePropInteract('brzezina_skrzynia_adepta')).toBe(true);
    expect(director.state.character!.money).toBe(moneyBefore + 6);
  });
});
