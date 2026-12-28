import { describe, expect, it } from 'vitest';
import { CHAPTER2_DIALOGUES } from '../src/game/data/chapter2Data';
import { CHAPTER4BC_DIALOGUES } from '../src/game/data/chapter4bcData';
import { CHAPTER5_DIALOGUES } from '../src/game/data/chapter5Data';
import { ORIGIN_DATA } from '../src/game/data/originData';
import ch2Src from '../src/game/scenes/Chapter2Director.ts?raw';
import ch4bSrc from '../src/game/scenes/Chapter4bDirector.ts?raw';
import ch4cSrc from '../src/game/scenes/Chapter4cDirector.ts?raw';
import ch6Src from '../src/game/scenes/Chapter6Director.ts?raw';

describe('Pass 15 — Canonical origin dialogues wiring', () => {
  it('registers all 5 previously unimported canonical dialogues', () => {
    expect(CHAPTER2_DIALOGUES.trzcinowisko).toBeDefined();
    expect(CHAPTER2_DIALOGUES.trzcinowisko.nodes.zbieraj).toBeDefined();

    expect(CHAPTER4BC_DIALOGUES.istota_dlug_wola).toBeDefined();
    expect(CHAPTER4BC_DIALOGUES.istota_dlug_dlug).toBeDefined();
    expect(CHAPTER4BC_DIALOGUES.istota_dlug_krotko).toBeDefined();

    expect(CHAPTER5_DIALOGUES.istota_bez_maski).toBeDefined();
    expect(Object.keys(CHAPTER5_DIALOGUES.istota_bez_maski.nodes).length).toBe(10);
  });

  it('wires echo_istoty, trzcinowisko, and oblawa in Chapter2Director', () => {
    expect(ORIGIN_DATA.prologueDialogues.echo_istoty).toBeDefined();
    expect(CHAPTER2_DIALOGUES.oblawa).toBeDefined();
    expect(ch2Src).toContain("this.runDialogue('echo_istoty'");
    expect(ch2Src).toContain("this.runDialogue('trzcinowisko'");
    expect(ch2Src).toContain("this.runDialogue('oblawa'");
  });

  it('wires zasadzka_karczma in Chapter4bDirector and istota_dlug_* in Chapter4cDirector', () => {
    expect(CHAPTER4BC_DIALOGUES.zasadzka_karczma).toBeDefined();
    expect(ch4bSrc).toContain("startOstrzeDialogue('zasadzka_karczma'");
    expect(ch4cSrc).toContain("'istota_dlug_wola'");
    expect(ch4cSrc).toContain("'istota_dlug_dlug'");
    expect(ch4cSrc).toContain("'istota_dlug_krotko'");
  });

  it('uses canonical 10-node istota_bez_maski in Chapter6Director while keeping both endings', () => {
    expect(ch6Src).toContain('istota_bez_maski.json');
    expect(ch6Src).toContain('akt6_wybor_walka');
    expect(ch6Src).toContain('akt6_wybor_cisza');
  });
});
