import { describe, expect, it } from 'vitest';

const engineSourceModules = import.meta.glob<string>('../engine/src/**/*.ts', {
  query: '?raw',
  import: 'default',
  eager: true
});

/**
 * Patterns representing Ostrze-specific domain leakage that must NOT appear
 * inside the reusable `engine/src/` submodule.
 */
const FORBIDDEN_OSTRZE_PATTERNS: Array<{ id: string; regex: RegExp }> = [
  { id: 'ostrze-css-selector', regex: /\.ostrze-(overlay|mobile-drawer-backdrop)/i },
  { id: 'ostrze-title-credits', regex: /Voided:\s*na przekór gwiazdom|Ostrze 2\.5D/i },
  { id: 'ostrze-location-ids', regex: /\b(wir_lysa_skala|przystan_jarnowo|plac_wiece|brama_wschodnia)\b/i },
  { id: 'ostrze-boss-ids', regex: /\b(setnik_hauk|pełnomocnik|sługa wiru|kustosz|szeptacz)\b/i },
  { id: 'ostrze-asset-ids', regex: /\b(kruk_ostrze|hero_ostrze)\b/i }
];

/**
 * Zero Ostrze leaks are permitted in `engine/src/`.
 */
const KNOWN_BASELINE_LEAKS: Record<string, number> = {};

describe('Engine Purity Boundary (zero Ostrze leaks in engine/src)', () => {
  it('scans all engine/src TypeScript files and forbids any new Ostrze-specific leaks', () => {
    const entries = Object.entries(engineSourceModules);
    expect(entries.length).toBeGreaterThan(20);

    const foundByFile: Record<string, string[]> = {};

    for (const [globPath, content] of entries) {
      const relPath = globPath.replace(/^\.\.\/engine\/src\//, '');
      const lines = content.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        for (const pattern of FORBIDDEN_OSTRZE_PATTERNS) {
          if (pattern.regex.test(line)) {
            if (!foundByFile[relPath]) foundByFile[relPath] = [];
            foundByFile[relPath].push(`L${i + 1}[${pattern.id}]`);
          }
        }
      }
    }

    const violations: string[] = [];
    for (const [relPath, matches] of Object.entries(foundByFile)) {
      const allowed = KNOWN_BASELINE_LEAKS[relPath] ?? 0;
      if (matches.length > allowed) {
        violations.push(`${relPath}: found ${matches.length} leak(s) (allowed ${allowed}) -> ${matches.join(', ')}`);
      }
    }

    expect(violations).toEqual([]);
  });
});
