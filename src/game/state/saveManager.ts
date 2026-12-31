import type { OstrzeGameState } from '../data/originTypes';

export const OSTRZE_SAVE_KEY = 'ostrze_25d_save_v1';
export const OSTRZE_DEV_SAVE_KEY = `${OSTRZE_SAVE_KEY}_dev`;

export function getBackupSaveKey(key = OSTRZE_SAVE_KEY): string {
  return `${key}_backup`;
}

export const VALID_CHAPTER_IDS = [
  'prologue',
  'chapter1',
  'chapter2',
  'chapter3',
  'chapter4a',
  'chapter4b',
  'chapter4c',
  'chapter5',
  'chapter6'
] as const;
export type ChapterId = (typeof VALID_CHAPTER_IDS)[number];

export const CHAPTER_DEV_SCENES: ReadonlyArray<{ id: ChapterId; label: string }> = [
  { id: 'prologue', label: 'Prolog — Brzezina' },
  { id: 'chapter1', label: 'Akt I — Wilczy Bród' },
  { id: 'chapter2', label: 'Akt II — Głuszec' },
  { id: 'chapter3', label: 'Akt III — Obserwatorium (Gwiazdy)' },
  { id: 'chapter4a', label: 'Akt IVa — Front (Wronia Góra)' },
  { id: 'chapter4b', label: 'Akt IVb — Ulfgród (Stolica)' },
  { id: 'chapter4c', label: 'Akt IVc — Loch pod pałacem' },
  { id: 'chapter5', label: 'Akt V — Przystań Jarnowo' },
  { id: 'chapter6', label: 'Akt VI — Wir na Łysej Skale' }
];

export function isValidChapterId(value: unknown): value is ChapterId {
  return typeof value === 'string' && (VALID_CHAPTER_IDS as ReadonlyArray<string>).includes(value);
}

export const CURRENT_SAVE_VERSION = 1 as const;

export interface OstrzeSavePayload {
  version: typeof CURRENT_SAVE_VERSION;
  savedAt: string;
  chapter: ChapterId;
  sceneId: string;
  prologueStep?: string;
  state: OstrzeGameState;
}

/**
 * Extension point for future save schema migrations (e.g. v1 -> v2 when Akt III+ needs structural changes).
 */
export function migrateSavePayload(raw: Record<string, unknown>): Record<string, unknown> {
  return raw;
}

const saveCache = new Map<string, { raw: string | null; hasSave: boolean }>();
let storageEventWindow: Window | null = null;

function rememberSave(key: string, raw: string | null, hasSave: boolean): void {
  saveCache.set(key, { raw, hasSave });
}

function subscribeToStorageChanges(): void {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function' || storageEventWindow === window) {
    return;
  }
  storageEventWindow = window;
  window.addEventListener('storage', (event) => {
    if (event.key === null) {
      saveCache.clear();
    } else {
      saveCache.delete(event.key);
    }
  });
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function saveOstrzeGame(
  payload: Omit<OstrzeSavePayload, 'version' | 'savedAt'>,
  key = OSTRZE_SAVE_KEY
): boolean {
  subscribeToStorageChanges();
  const storage = getStorage();
  if (!storage || !payload.state.character) return false;
  try {
    const full: OstrzeSavePayload = {
      version: 1,
      savedAt: new Date().toISOString(),
      chapter: payload.chapter,
      sceneId: payload.sceneId,
      prologueStep: payload.prologueStep,
      state: payload.state
    };
    const serialized = JSON.stringify(full);
    const backupKey = getBackupSaveKey(key);
    try {
      const prevRaw = storage.getItem(key);
      if (prevRaw && prevRaw !== serialized && normalizeSavePayload(JSON.parse(prevRaw)) !== null) {
        storage.setItem(backupKey, prevRaw);
        rememberSave(backupKey, prevRaw, true);
      }
    } catch {
      // Never block primary save if rolling backup hits storage quota or old slot was corrupted
    }
    try {
      storage.setItem(key, serialized);
    } catch {
      try {
        storage.removeItem(backupKey);
        rememberSave(backupKey, null, false);
      } catch {
        // ignore backup cleanup error
      }
      storage.setItem(key, serialized);
    }
    rememberSave(key, serialized, true);
    return true;
  } catch {
    return false;
  }
}

/**
 * Validates and defensively normalizes v1 save payloads so older saves
 * missing newer fields (e.g. quickBelt, visitedLocations, vars) never crash.
 */
export function normalizeSavePayload(raw: unknown): OstrzeSavePayload | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const migrated = migrateSavePayload(raw as Record<string, unknown>);
  const parsed = migrated as Partial<OstrzeSavePayload>;
  if (
    parsed.version !== CURRENT_SAVE_VERSION ||
    !isValidChapterId(parsed.chapter) ||
    typeof parsed.sceneId !== 'string' ||
    !parsed.sceneId ||
    !parsed.state ||
    typeof parsed.state !== 'object' ||
    Array.isArray(parsed.state) ||
    !parsed.state.character ||
    typeof parsed.state.character !== 'object' ||
    Array.isArray(parsed.state.character)
  ) {
    return null;
  }

  const st = parsed.state;
  const ch = st.character;
  if (!ch) return null;
  const isRecord = (value: unknown): value is Record<string, unknown> =>
    Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  const isFiniteNumber = (value: unknown): value is number =>
    typeof value === 'number' && Number.isFinite(value);
  const attributeIds = ['sila', 'zrecznosc', 'krzepa', 'bystrosc', 'rozum', 'oglada', 'fart'] as const;
  if (
    typeof ch.name !== 'string' ||
    !ch.name.trim() ||
    (ch.classId !== 'miecz' && ch.classId !== 'wlocznia') ||
    !isFiniteNumber(ch.level) || ch.level < 1 ||
    !isFiniteNumber(ch.xp) ||
    !isFiniteNumber(ch.hp) ||
    !isFiniteNumber(ch.money) ||
    !isRecord(ch.attributes) ||
    !attributeIds.every((id) => isFiniteNumber(ch.attributes[id]))
  ) {
    return null;
  }
  if (ch.hp < 1) {
    ch.hp = 1;
  }
  if (!isRecord(ch.skillPoints)) ch.skillPoints = {};
  if (!isRecord(ch.mastery)) ch.mastery = {};
  if (!isFiniteNumber(ch.freeSkillPoints)) ch.freeSkillPoints = 0;
  if (!isFiniteNumber(ch.freeAttributePoints)) ch.freeAttributePoints = 0;
  if (!isFiniteNumber(ch.freePerkPicks)) ch.freePerkPicks = 0;
  if (!isRecord(st.flags)) st.flags = {};
  if (!isRecord(st.vars)) st.vars = {};
  if (typeof st.vars.ulfgrod_patrol_alert === 'number' && Number.isFinite(st.vars.ulfgrod_patrol_alert)) {
    st.vars.ulfgrod_patrol_alert = Math.max(0, Math.min(3, Math.floor(st.vars.ulfgrod_patrol_alert)));
  }
  if (!isRecord(st.quests)) st.quests = {};

  st.inventory = st.inventory && typeof st.inventory === 'object' && !Array.isArray(st.inventory)
    ? st.inventory
    : { items: [], equipped: {}, quickBelt: [null, null, null, null] };
  if (!Array.isArray(st.inventory.items)) st.inventory.items = [];
  else st.inventory.items = st.inventory.items.filter(
    (item) => isRecord(item) && typeof item.id === 'string' && isFiniteNumber(item.qty) && item.qty > 0
  );
  if (!isRecord(st.inventory.equipped)) {
    st.inventory.equipped = {};
  } else {
    // Migrate legacy invalid slot names ('zbroja'/'rekawice'/'buty') to canonical slots
    const legacySlotMap: Record<string, string> = {
      zbroja: 'tulow',
      rekawice: 'rece',
      buty: 'nogi'
    };
    for (const [legacyKey, canonicalKey] of Object.entries(legacySlotMap)) {
      const legacyItemId = st.inventory.equipped[legacyKey];
      if (typeof legacyItemId === 'string' && legacyItemId) {
        if (!st.inventory.equipped[canonicalKey]) {
          st.inventory.equipped[canonicalKey] = legacyItemId;
        }
        delete st.inventory.equipped[legacyKey];
      } else if (legacyKey in st.inventory.equipped) {
        delete st.inventory.equipped[legacyKey];
      }
    }
  }
  if (st.inventory.gearUpgrades !== undefined) {
    if (!isRecord(st.inventory.gearUpgrades)) {
      st.inventory.gearUpgrades = {};
    } else {
      const cleanUpgrades: Record<string, number> = {};
      for (const [itemId, rawLv] of Object.entries(st.inventory.gearUpgrades)) {
        if (typeof rawLv === 'number' && Number.isFinite(rawLv) && rawLv >= 1) {
          cleanUpgrades[itemId] = Math.min(3, Math.floor(rawLv));
        }
      }
      st.inventory.gearUpgrades = cleanUpgrades;
    }
  }
  if (!isFiniteNumber(st.time?.minutes)) return null;
  if (!isFiniteNumber(st.rngState)) st.rngState = 1;
  if (!Array.isArray(st.inventory.quickBelt) || st.inventory.quickBelt.length < 4) {
    const existing = Array.isArray(st.inventory.quickBelt) ? st.inventory.quickBelt : [];
    st.inventory.quickBelt = [
      typeof existing[0] === 'string' && existing[0] ? existing[0] : null,
      typeof existing[1] === 'string' && existing[1] ? existing[1] : null,
      typeof existing[2] === 'string' && existing[2] ? existing[2] : null,
      typeof existing[3] === 'string' && existing[3] ? existing[3] : null
    ];
  } else {
    st.inventory.quickBelt = st.inventory.quickBelt.slice(0, 6).map((slot) =>
      typeof slot === 'string' && slot ? slot : null
    );
  }

  // Migrate legacy phantom 'bandaz' item entries from older Act III-V saves to canonical 'opatrunek'
  if (Array.isArray(st.inventory.items)) {
    const legacyBandaz = st.inventory.items.find((i) => i.id === 'bandaz');
    if (legacyBandaz && legacyBandaz.qty > 0) {
      const existingOpatrunek = st.inventory.items.find((i) => i.id === 'opatrunek');
      if (existingOpatrunek) {
        existingOpatrunek.qty += legacyBandaz.qty;
      } else {
        st.inventory.items.push({ id: 'opatrunek', qty: legacyBandaz.qty });
      }
      st.inventory.items = st.inventory.items.filter((i) => i.id !== 'bandaz');
    }
  }

  st.world = st.world && typeof st.world === 'object' && !Array.isArray(st.world)
    ? st.world
    : {
        location: 'brzezina',
        knownPlaces: ['brzezina'],
        failedChecks: [],
        activePhenomenon: null,
        eventsSeen: []
      };
  if (!Array.isArray(st.world.knownPlaces)) st.world.knownPlaces = ['brzezina'];
  if (!Array.isArray(st.world.failedChecks)) st.world.failedChecks = [];
  if (!Array.isArray(st.world.eventsSeen)) st.world.eventsSeen = [];
  if (st.world.passes !== undefined) {
    if (st.world.passes && typeof st.world.passes === 'object' && !Array.isArray(st.world.passes)) {
      const cleanPasses: Record<string, number> = {};
      for (const [passId, exp] of Object.entries(st.world.passes)) {
        if (passId && isFiniteNumber(exp)) {
          cleanPasses[passId] = exp;
        }
      }
      st.world.passes = cleanPasses;
    } else {
      st.world.passes = {};
    }
  }
  if (st.world.shopBoughtCounts !== undefined) {
    if (isRecord(st.world.shopBoughtCounts)) {
      const cleanCounts: Record<string, number> = {};
      for (const [key, rawCount] of Object.entries(st.world.shopBoughtCounts)) {
        if (key && isFiniteNumber(rawCount) && rawCount > 0) {
          cleanCounts[key] = Math.floor(rawCount);
        }
      }
      st.world.shopBoughtCounts = cleanCounts;
    } else {
      st.world.shopBoughtCounts = {};
    }
  }
  if (st.world.shopSoldStock !== undefined) {
    if (isRecord(st.world.shopSoldStock)) {
      const cleanSold: Record<string, Record<string, number>> = {};
      for (const [shopId, rawItems] of Object.entries(st.world.shopSoldStock)) {
        if (!shopId || !isRecord(rawItems)) continue;
        const shopClean: Record<string, number> = {};
        for (const [itemId, rawQty] of Object.entries(rawItems)) {
          if (itemId && isFiniteNumber(rawQty) && rawQty > 0) {
            shopClean[itemId] = Math.floor(rawQty);
          }
        }
        if (Object.keys(shopClean).length > 0) {
          cleanSold[shopId] = shopClean;
        }
      }
      st.world.shopSoldStock = cleanSold;
    } else {
      st.world.shopSoldStock = {};
    }
  }
  if (st.world.pendingPhenomenon !== undefined && st.world.pendingPhenomenon !== null) {
    const rawPending = st.world.pendingPhenomenon as unknown;
    if (
      isRecord(rawPending) &&
      typeof rawPending.id === 'string' &&
      rawPending.id.length > 0 &&
      isFiniteNumber(rawPending.hoursLeft) &&
      rawPending.hoursLeft >= 0
    ) {
      st.world.pendingPhenomenon = {
        id: rawPending.id,
        hoursLeft: Math.floor(rawPending.hoursLeft)
      };
    } else {
      st.world.pendingPhenomenon = null;
    }
  }
  if (typeof st.world.location !== 'string' || !st.world.location) st.world.location = 'brzezina';
  if (st.world.activePhenomenon === undefined) st.world.activePhenomenon = null;

  if (st.artifactCharges !== undefined) {
    if (isRecord(st.artifactCharges)) {
      const cleanCharges: Record<string, number> = {};
      for (const [key, rawCharge] of Object.entries(st.artifactCharges)) {
        if (key && isFiniteNumber(rawCharge) && rawCharge >= 0) {
          cleanCharges[key] = Math.floor(rawCharge);
        }
      }
      st.artifactCharges = cleanCharges;
    } else {
      delete st.artifactCharges;
    }
  }

  if (!Array.isArray(ch.effects)) {
    ch.effects = [];
  } else {
    ch.effects = ch.effects
      .filter((e): e is typeof ch.effects[number] => Boolean(e && typeof e === 'object' && typeof e.id === 'string' && e.id.length > 0))
      .map((e) => ({
        ...e,
        stacks: isFiniteNumber(e.stacks) && e.stacks > 0 ? Math.floor(e.stacks) : 1,
        ...(e.remainingHours !== undefined
          ? { remainingHours: isFiniteNumber(e.remainingHours) && e.remainingHours >= 0 ? e.remainingHours : 0 }
          : {})
      }));
  }
  if (!Array.isArray(ch.perks)) ch.perks = [];
  if (!Array.isArray(ch.tagged)) ch.tagged = [];

  return {
    version: 1,
    savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
    chapter: parsed.chapter,
    sceneId: parsed.sceneId,
    prologueStep: typeof parsed.prologueStep === 'string' ? parsed.prologueStep : undefined,
    state: st
  };
}

function tryReadNormalizedKey(storage: Storage, key: string): OstrzeSavePayload | null {
  try {
    const raw = storage.getItem(key);
    if (!raw) {
      rememberSave(key, null, false);
      return null;
    }
    const normalized = normalizeSavePayload(JSON.parse(raw));
    rememberSave(key, raw, normalized !== null);
    return normalized;
  } catch {
    rememberSave(key, null, false);
    return null;
  }
}

export function loadOstrzeGame(key = OSTRZE_SAVE_KEY): OstrzeSavePayload | null {
  subscribeToStorageChanges();
  const storage = getStorage();
  if (!storage) {
    rememberSave(key, null, false);
    return null;
  }
  const primary = tryReadNormalizedKey(storage, key);
  if (primary) return primary;
  return tryReadNormalizedKey(storage, getBackupSaveKey(key));
}

export function hasOstrzeSave(): boolean {
  return hasOstrzeSaveForKey(OSTRZE_SAVE_KEY);
}

export function hasOstrzeSaveForKey(key: string): boolean {
  subscribeToStorageChanges();
  const cached = saveCache.get(key);
  if (cached?.hasSave) return true;

  const backupKey = getBackupSaveKey(key);
  const storage = getStorage();
  if (!storage) {
    rememberSave(key, null, false);
    rememberSave(backupKey, null, false);
    return false;
  }

  const rawPrimary = storage.getItem(key);
  if (cached && cached.raw === rawPrimary) {
    const rawBackup = storage.getItem(backupKey);
    const cachedBackup = saveCache.get(backupKey);
    if (cachedBackup && cachedBackup.raw === rawBackup) {
      return cachedBackup.hasSave;
    }
  }

  if (tryReadNormalizedKey(storage, key) !== null) {
    return true;
  }
  return tryReadNormalizedKey(storage, backupKey) !== null;
}

export function clearOstrzeSave(key = OSTRZE_SAVE_KEY): void {
  subscribeToStorageChanges();
  const storage = getStorage();
  const backupKey = getBackupSaveKey(key);
  if (!storage) {
    rememberSave(key, null, false);
    rememberSave(backupKey, null, false);
    return;
  }
  try {
    storage.removeItem(key);
    storage.removeItem(backupKey);
    rememberSave(key, null, false);
    rememberSave(backupKey, null, false);
  } catch {
    saveCache.delete(key);
    saveCache.delete(backupKey);
  }
}

const KEY_PREFIX = 'OSTRZE1:';

function toBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function fromBase64Utf8(b64: string): string {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Exports a portable save key string for transferring progress between browsers/PCs.
 */
export function exportSaveKey(payload: Omit<OstrzeSavePayload, 'version' | 'savedAt'>): string | null {
  if (!payload.state.character) return null;
  try {
    const full: OstrzeSavePayload = {
      version: 1,
      savedAt: new Date().toISOString(),
      chapter: payload.chapter,
      sceneId: payload.sceneId,
      prologueStep: payload.prologueStep,
      state: payload.state
    };
    return KEY_PREFIX + toBase64Utf8(JSON.stringify(full));
  } catch {
    return null;
  }
}

/**
 * Parses and validates a portable save key string.
 */
export function importSaveKey(rawKey: string): OstrzeSavePayload | null {
  try {
    const trimmed = rawKey.trim();
    if (!trimmed.startsWith(KEY_PREFIX)) return null;
    const json = fromBase64Utf8(trimmed.slice(KEY_PREFIX.length));
    return normalizeSavePayload(JSON.parse(json));
  } catch {
    return null;
  }
}
