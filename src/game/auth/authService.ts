export type AuthMode = 'password_gate' | 'email_account';

export interface AuthSession {
  mode: AuthMode;
  subject: string;
  authenticatedAt: number;
  version: number;
}

export interface AuthResult {
  ok: boolean;
  session?: AuthSession;
  error?: string;
}

const AUTH_STORAGE_KEY = 'ostrze_server_auth_session_v1';
const AUTH_SESSION_VERSION = 1;

// Deterministic FNV-1a 32-bit hash for non-HTTPS static hosting fallback (where crypto.subtle is unavailable).
export function computeFallbackHash(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

// Precomputed hashes for the early-access server gate phrase ("ostrze").
const EXPECTED_GATE_SHA256 =
  '7b57ae0c9d03d5be9b4b6de5a8caec9352d316378ad17c67877c841b13856224';
const EXPECTED_GATE_FNV1A = computeFallbackHash('ostrze');

async function computeSha256Hex(input: string): Promise<string | null> {
  try {
    if (
      typeof globalThis.crypto === 'undefined' ||
      !globalThis.crypto.subtle ||
      typeof TextEncoder === 'undefined'
    ) {
      return null;
    }
    const encoded = new TextEncoder().encode(input);
    const buf = await globalThis.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return null;
  }
}

export function isServerAuthGateRequired(opts?: {
  isProd?: boolean;
  search?: string;
  gateEnv?: string;
}): boolean {
  const isProd = opts?.isProd ?? Boolean(import.meta.env.PROD);
  const gateEnv =
    opts?.gateEnv ??
    (typeof import.meta.env.VITE_SERVER_GATE === 'string'
      ? import.meta.env.VITE_SERVER_GATE
      : undefined);
  const search =
    opts?.search ?? (typeof window !== 'undefined' ? window.location.search : '');
  const params = new URLSearchParams(search);
  if (params.get('dev') === '1') return false;
  if (params.get('auth') === '1') return true;
  const normalizedGateEnv = gateEnv?.trim().toLowerCase();
  if (normalizedGateEnv === 'false' || normalizedGateEnv === '0') return false;
  if (normalizedGateEnv === 'true' || normalizedGateEnv === '1') return true;
  if (params.get('auth') === '0' && !isProd) return false;
  return isProd;
}

function readStoredSession(storage: Storage | undefined): AuthSession | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (
      parsed &&
      parsed.version === AUTH_SESSION_VERSION &&
      (parsed.mode === 'password_gate' || parsed.mode === 'email_account') &&
      typeof parsed.subject === 'string' &&
      typeof parsed.authenticatedAt === 'number'
    ) {
      return parsed as AuthSession;
    }
    return null;
  } catch {
    return null;
  }
}

export function getActiveAuthSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  return (
    readStoredSession(window.sessionStorage) ?? readStoredSession(window.localStorage)
  );
}

export function hasValidAuthSession(): boolean {
  return getActiveAuthSession() !== null;
}

export function persistAuthSession(session: AuthSession, rememberDevice: boolean): void {
  if (typeof window === 'undefined') return;
  const serialized = JSON.stringify(session);
  try {
    window.sessionStorage.setItem(AUTH_STORAGE_KEY, serialized);
    if (rememberDevice) {
      window.localStorage.setItem(AUTH_STORAGE_KEY, serialized);
    } else {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota / private-mode restrictions.
  }
}

export function clearAuthSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export async function authenticateWithGatePassword(
  rawPassword: string,
  rememberDevice = false
): Promise<AuthResult> {
  const normalized = rawPassword.trim();
  if (!normalized) {
    return { ok: false, error: 'Wpisz hasło dostępu, aby przekroczyć bramę.' };
  }

  const sha256 = await computeSha256Hex(normalized);
  const matches =
    sha256 !== null
      ? sha256 === EXPECTED_GATE_SHA256
      : computeFallbackHash(normalized) === EXPECTED_GATE_FNV1A;

  if (!matches) {
    return { ok: false, error: 'Nieprawidłowe hasło dostępu. Spróbuj ponownie.' };
  }

  const session: AuthSession = {
    mode: 'password_gate',
    subject: 'early_access_tester',
    authenticatedAt: Date.now(),
    version: AUTH_SESSION_VERSION
  };
  persistAuthSession(session, rememberDevice);
  return { ok: true, session };
}

/**
 * Architectural hook for upcoming e-mail + password account registration/login.
 * Will be connected to the backend API in a future milestone.
 */
export async function authenticateWithEmailAccount(params: {
  email: string;
  password: string;
  mode: 'login' | 'register';
}): Promise<AuthResult> {
  void params;
  return {
    ok: false,
    error:
      'Konta przypisane do adresu e-mail są w przygotowaniu. Użyj zakładki „Hasło dostępu”.'
  };
}
