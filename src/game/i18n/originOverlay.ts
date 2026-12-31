import type { DialogueFileDef, OriginGameData } from '../data/originTypes';

export type OstrzeLanguage = 'pl' | 'en';

const LANG_STORAGE_KEY = 'ostrze_lang_v1';

const TEXT_KEYS = new Set([
  'name',
  'nameAcc',
  'description',
  'text',
  'title',
  'label',
  'doneLabel',
  'speaker',
  'hint',
  'short',
  'client',
  'clientGen',
  'reportTo',
  'throwName',
  'listName',
  'noun'
]);

const CASE_KEYS = new Set(['nameAcc', 'clientGen']);
const ACTION_LISTS = new Set(['actions', 'onComplete', 'onStart']);

interface OverlayEntry {
  t: string;
  h?: string;
}

type OverlayMap = Record<string, OverlayEntry>;

const isEntry = (e: unknown): e is OverlayEntry =>
  e !== null && typeof e === 'object' && typeof (e as OverlayEntry).t === 'string';

const joinPath = (base: string, seg: string): string => (base === '' ? seg : `${base}.${seg}`);
const caseBase = (key: string): string => key.replace(/[A-Z][a-z]*$/, '');

function elementSegment(item: unknown, i: number): string {
  const id =
    item !== null && typeof item === 'object' && !Array.isArray(item)
      ? (item as { id?: unknown }).id
      : undefined;
  return typeof id === 'string' || typeof id === 'number' ? `[${id}]` : `#${i}`;
}

/**
 * Browser-safe port of `origin/src/i18n/overlay.js:applyOverlay`.
 * Applies a canonical `origin/data/lang/en/*.json` translation overlay onto a cloned JSON object.
 */
export function applyOriginOverlay<T>(file: string, json: T, overlay: OverlayMap | null | undefined): T {
  const out = structuredClone(json);
  const ov = overlay ?? {};
  const isUi = file.replace(/\\/g, '/') === 'ui.json';

  if (isUi && out && typeof out === 'object' && !Array.isArray(out)) {
    const rec = out as Record<string, unknown>;
    for (const [k, v] of Object.entries(rec)) {
      if (typeof v === 'string' && Object.prototype.hasOwnProperty.call(ov, k) && isEntry(ov[k])) {
        rec[k] = ov[k].t;
      }
    }
    return out;
  }

  const walk = (v: unknown, path: string, inAction: boolean): void => {
    if (Array.isArray(v)) {
      v.forEach((item, idx) => {
        walk(item, joinPath(path, elementSegment(item, idx)), inAction);
      });
      return;
    }
    if (v !== null && typeof v === 'object') {
      const holder = v as Record<string, unknown>;
      for (const [key, child] of Object.entries(holder)) {
        const p = joinPath(path, key);
        const isText = !inAction && typeof child === 'string' && TEXT_KEYS.has(key);
        if (isText) {
          const entry = Object.prototype.hasOwnProperty.call(ov, p) ? ov[p] : undefined;
          if (isEntry(entry)) {
            holder[key] = entry.t;
          } else if (CASE_KEYS.has(key)) {
            const baseKey = caseBase(key);
            const basePath = joinPath(path, baseKey);
            const baseEntry = Object.prototype.hasOwnProperty.call(ov, basePath)
              ? ov[basePath]
              : undefined;
            if (isEntry(baseEntry) && typeof holder[baseKey] === 'string') {
              holder[key] = baseEntry.t;
            }
          }
        }
        walk(child, p, inAction || ACTION_LISTS.has(key));
      }
    }
  };

  walk(out, '', false);
  return out;
}

const EN_OVERLAY_LOADERS = import.meta.glob<{ default: OverlayMap }>(
  '../../../origin/data/lang/en/**/*.json'
);

const overlayCache = new Map<string, OverlayMap | null>();

export async function loadEnOverlay(relativeFile: string): Promise<OverlayMap | null> {
  const normalized = relativeFile.replace(/\\/g, '/').replace(/^\/+/, '');
  if (overlayCache.has(normalized)) {
    return overlayCache.get(normalized) ?? null;
  }
  const suffix = `/origin/data/lang/en/${normalized}`;
  const key = Object.keys(EN_OVERLAY_LOADERS).find(
    (k) => k.replace(/\\/g, '/').endsWith(suffix)
  );
  if (!key) {
    overlayCache.set(normalized, null);
    return null;
  }
  try {
    const mod = await EN_OVERLAY_LOADERS[key]();
    const map = mod?.default ?? (mod as unknown as OverlayMap);
    overlayCache.set(normalized, map);
    return map;
  } catch {
    overlayCache.set(normalized, null);
    return null;
  }
}

let activeLanguage: OstrzeLanguage = 'pl';

export function getActiveLanguage(): OstrzeLanguage {
  if (typeof window !== 'undefined' && window.localStorage) {
    const stored = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (stored === 'en' || stored === 'pl') {
      activeLanguage = stored;
    }
  }
  return activeLanguage;
}

export function setActiveLanguage(lang: OstrzeLanguage): void {
  activeLanguage = lang;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore storage quota errors
    }
  }
}

export function getLanguageDisplayLabel(lang: OstrzeLanguage): string {
  return lang === 'en' ? 'English (EN)' : 'Polski (PL)';
}

interface PolishBackup {
  attributes: OriginGameData['attributes'];
  classes: OriginGameData['classes'];
  skills: OriginGameData['skills'];
  perks: OriginGameData['perks'];
  effects: OriginGameData['effects'];
  phenomena: OriginGameData['phenomena'];
  items: OriginGameData['items'];
  enemies: OriginGameData['enemies'];
  quests: OriginGameData['quests'];
  shops: OriginGameData['shops'];
  story: OriginGameData['story'];
  travelEvents: OriginGameData['travelEvents'];
  dialogues: Record<string, DialogueFileDef>;
}

const polishBackupByData = new WeakMap<OriginGameData, PolishBackup>();

function ensurePolishBackup(data: OriginGameData): PolishBackup {
  let backup = polishBackupByData.get(data);
  if (!backup) {
    backup = {
      attributes: structuredClone(data.attributes),
      classes: structuredClone(data.classes),
      skills: structuredClone(data.skills),
      perks: structuredClone(data.perks),
      effects: structuredClone(data.effects),
      phenomena: structuredClone(data.phenomena),
      items: structuredClone(data.items),
      enemies: structuredClone(data.enemies),
      quests: structuredClone(data.quests),
      shops: structuredClone(data.shops),
      story: structuredClone(data.story),
      travelEvents: structuredClone(data.travelEvents),
      dialogues: structuredClone(data.prologueDialogues)
    };
    polishBackupByData.set(data, backup);
  } else {
    // Capture any newly lazy-registered dialogues, items, quests, enemies, and shops into the Polish backup
    for (const [id, dlg] of Object.entries(data.prologueDialogues)) {
      if (!backup.dialogues[id]) {
        backup.dialogues[id] = structuredClone(dlg);
      }
    }
    const mergeById = <T extends { id: string }>(target: T[], source: T[]): void => {
      const existing = new Set(target.map((entry) => entry.id));
      for (const entry of source) {
        if (entry?.id && !existing.has(entry.id)) {
          target.push(structuredClone(entry));
          existing.add(entry.id);
        }
      }
    };
    mergeById(backup.items, data.items);
    mergeById(backup.quests, data.quests);
    mergeById(backup.enemies, data.enemies);
    mergeById(backup.shops, data.shops);
    mergeById(backup.perks, data.perks);
    mergeById(backup.effects, data.effects);
    mergeById(backup.phenomena, data.phenomena);
  }
  return backup;
}

let languageApplySeq = 0;

function rebuildTravelScenesMap(
  events: OriginGameData['travelEvents']
): OriginGameData['travelScenes'] {
  const next: OriginGameData['travelScenes'] = {};
  for (const ev of events ?? []) {
    for (const sc of ev.scenes ?? []) {
      if (sc && typeof sc.id === 'string') {
        next[sc.id] = sc;
      }
    }
  }
  return next;
}

/**
 * Switches `ORIGIN_DATA` live between Polish (base) and English (`origin/data/lang/en/`).
 */
export async function applyLanguageToOriginData(
  data: OriginGameData,
  lang: OstrzeLanguage
): Promise<void> {
  const seq = ++languageApplySeq;
  const backup = ensurePolishBackup(data);
  setActiveLanguage(lang);

  if (lang === 'pl') {
    data.attributes = structuredClone(backup.attributes);
    data.classes = structuredClone(backup.classes);
    data.skills = structuredClone(backup.skills);
    data.perks = structuredClone(backup.perks);
    data.effects = structuredClone(backup.effects);
    data.phenomena = structuredClone(backup.phenomena);
    data.items = structuredClone(backup.items);
    data.enemies = structuredClone(backup.enemies);
    data.quests = structuredClone(backup.quests);
    data.shops = structuredClone(backup.shops);
    data.story = structuredClone(backup.story);
    data.travelEvents = structuredClone(backup.travelEvents);
    data.travelScenes = rebuildTravelScenesMap(data.travelEvents);
    for (const [id, dlg] of Object.entries(backup.dialogues)) {
      data.prologueDialogues[id] = structuredClone(dlg);
    }
    return;
  }

  const [
    ovAttr,
    ovClasses,
    ovSkills,
    ovPerks,
    ovEffects,
    ovPhenomena,
    ovItems,
    ovEnemies,
    ovQuests,
    ovShops,
    ovStory,
    ovTravel
  ] = await Promise.all([
    loadEnOverlay('attributes.json'),
    loadEnOverlay('classes.json'),
    loadEnOverlay('skills.json'),
    loadEnOverlay('perks.json'),
    loadEnOverlay('effects.json'),
    loadEnOverlay('phenomena.json'),
    loadEnOverlay('items.json'),
    loadEnOverlay('enemies.json'),
    loadEnOverlay('quests.json'),
    loadEnOverlay('shops.json'),
    loadEnOverlay('story.json'),
    loadEnOverlay('travel.json')
  ]);

  if (seq !== languageApplySeq) return;

  data.attributes = applyOriginOverlay('attributes.json', backup.attributes, ovAttr);
  data.classes = applyOriginOverlay('classes.json', backup.classes, ovClasses);
  data.skills = applyOriginOverlay('skills.json', backup.skills, ovSkills);
  data.perks = applyOriginOverlay('perks.json', backup.perks, ovPerks);
  data.effects = applyOriginOverlay('effects.json', backup.effects, ovEffects);
  data.phenomena = applyOriginOverlay('phenomena.json', backup.phenomena, ovPhenomena);
  data.items = applyOriginOverlay('items.json', backup.items, ovItems);
  data.enemies = applyOriginOverlay('enemies.json', backup.enemies, ovEnemies);
  data.quests = applyOriginOverlay('quests.json', backup.quests, ovQuests);
  data.shops = applyOriginOverlay('shops.json', backup.shops, ovShops);
  data.story = applyOriginOverlay('story.json', backup.story, ovStory);

  if (ovTravel) {
    const wrapped = applyOriginOverlay('travel.json', { events: backup.travelEvents }, ovTravel);
    data.travelEvents = wrapped.events;
    data.travelScenes = rebuildTravelScenesMap(data.travelEvents);
  }

  const dlgIds = Object.keys(backup.dialogues);
  await Promise.all(
    dlgIds.map(async (id) => {
      const ov = await loadEnOverlay(`dialogues/${id}.json`);
      if (seq !== languageApplySeq) return;
      data.prologueDialogues[id] = ov
        ? applyOriginOverlay(`dialogues/${id}.json`, backup.dialogues[id], ov)
        : structuredClone(backup.dialogues[id]);
    })
  );
}
