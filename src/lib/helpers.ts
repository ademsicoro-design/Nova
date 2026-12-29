export function sanitizeUsername(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_.]/g, '')
    .slice(0, 32);
}

export function ensureValidUsername(raw: string, uid: string): string {
  const clean = sanitizeUsername(raw);
  if (clean.length >= 3) return clean;
  const uidSuffix = sanitizeUsername(uid).slice(0, 12) || 'member';
  const fallback = `nova_${uidSuffix}`.slice(0, 32);
  return fallback.length >= 3 ? fallback : 'nova_user';
}

export interface InitialUserPayloadInput {
  uid: string;
  email: string;
  firstName: string;
  lastName: string;
  username: string;
  country: string;
  city?: string;
  avatarUrl?: string;
  language: string;
  theme: string;
}

export function buildInitialUserPayloads(input: InitialUserPayloadInput) {
  const safeLang: 'ar' | 'en' | 'fr' =
    input.language === 'en' || input.language === 'fr' || input.language === 'ar'
      ? input.language
      : 'ar';
  const safeTheme: 'dark' | 'light' =
    input.theme === 'light' || input.theme === 'dark' ? input.theme : 'dark';
  const cleanUsername = ensureValidUsername(input.username, input.uid);
  const safeCountry =
    input.country && input.country.trim().length >= 2 && input.country.trim().length <= 12
      ? input.country.trim()
      : 'GLOBAL';
  const safeFirstName = input.firstName.trim().slice(0, 50) || 'NOVA';
  const safeLastName = input.lastName.trim().slice(0, 50);
  const displayName = (`${safeFirstName} ${safeLastName}`.trim() || cleanUsername).slice(0, 100);

  return {
    username: cleanUsername,
    pubBase: {
      uid: input.uid.slice(0, 128),
      firstName: safeFirstName,
      lastName: safeLastName,
      displayName,
      username: cleanUsername,
      bio: '',
      country: safeCountry,
      city: (input.city || '').trim().slice(0, 60),
      showCity: false,
      avatarUrl: (input.avatarUrl || '').slice(0, 180000),
      coverUrl: '',
      interests: ['culture', 'design', 'photography'],
      isCreator: false,
      teenSafeMode: false,
      privacyProfile: 'public' as const,
      allowMessagesFrom: 'everyone' as const,
      followersCount: 0,
      followingCount: 0,
      postsCount: 0,
    },
    privBase: {
      uid: input.uid.slice(0, 128),
      email: (input.email || '').trim().slice(0, 180),
      language: safeLang,
      theme: safeTheme,
      notifLikes: true,
      notifComments: true,
      notifFollows: true,
      notifMessages: true,
      notifReplies: true,
      notifStories: true,
      hideExactLocation: true,
      blockedUserIds: [] as string[],
      savedPostIds: [] as string[],
    },
  };
}

export function getConversationId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('_');
}

export function parseTagsInput(raw: string, maxTags = 8): string[] {
  return Array.from(
    new Set(
      raw
        .split(/[,#\s]+/)
        .map((s) => s.trim().toLowerCase())
        .filter((s) => s.length > 0)
    )
  ).slice(0, maxTags);
}

export function getSafeUnlockTimestamp(dateString: string): number | null {
  if (!dateString) return null;
  const parsed = Date.parse(`${dateString}T00:00:00`);
  return Number.isNaN(parsed) ? null : parsed;
}

export function clampDurationMinutes(value: number): number {
  if (!Number.isFinite(value)) return 10;
  return Math.min(180, Math.max(1, Math.round(value)));
}

export function safeGetStorage(key: string): string | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

export function safeSetStorage(key: string, value: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota or restricted WebView errors
  }
}

export type AppErrorKind = 'permission' | 'offline' | 'quota' | 'timeout' | 'auth' | 'unknown';

export function extractErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error ?? 'Unknown error');
  try {
    const parsed = JSON.parse(raw) as { error?: unknown; path?: unknown };
    if (parsed && typeof parsed.error === 'string') {
      const pathPart = typeof parsed.path === 'string' && parsed.path ? ` (${parsed.path})` : '';
      return `${parsed.error}${pathPart}`;
    }
  } catch {
    // Plain error message
  }
  return raw;
}

export function classifyAppError(error: unknown): AppErrorKind {
  const text = `${error instanceof Error ? error.message : String(error ?? '')} ${extractErrorMessage(error)}`.toLowerCase();
  if (text.includes('quota exceeded') || text.includes('resource-exhausted')) return 'quota';
  if (text.includes('timeout') || text.includes('timed out')) return 'timeout';
  if (
    text.includes('offline') ||
    text.includes('network') ||
    text.includes('failed to fetch') ||
    text.includes('unavailable')
  ) {
    return 'offline';
  }
  if (
    text.includes('permission') ||
    text.includes('missing or insufficient') ||
    text.includes('permission_denied')
  ) {
    return 'permission';
  }
  if (text.includes('auth/') || text.includes('unauthenticated')) return 'auth';
  return 'unknown';
}

export function withTimeout<T>(promise: Promise<T>, ms: number, label = 'Request timed out'): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = globalThis.setTimeout(() => {
      reject(new Error(`${label} (${ms}ms)`));
    }, ms);
    promise.then(
      (value) => {
        globalThis.clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        globalThis.clearTimeout(timer);
        reject(err);
      }
    );
  });
}
