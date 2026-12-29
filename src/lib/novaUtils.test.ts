import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInitialUserPayloads,
  clampDurationMinutes,
  classifyAppError,
  ensureValidUsername,
  extractErrorMessage,
  getConversationId,
  getSafeUnlockTimestamp,
  parseTagsInput,
  sanitizeUsername,
  withTimeout,
} from './helpers';
import {
  getCountryByCode,
  getCountryByIsoNum,
  getCountryName,
} from './countries';
import {
  formatCompactCount,
  formatRelativeTime,
  isValidHttpOrLocalUrl,
} from './media';
import { isRTL, t } from './i18n';

describe('helpers', () => {
  it('sanitizeUsername strips invalid characters, trims, lowercases, and truncates to 32 chars', () => {
    assert.equal(sanitizeUsername('  Amine_DZ! @#2026  '), 'amine_dz2026');
    assert.equal(sanitizeUsername('John.Doe-99'), 'john.doe99');
    assert.equal(sanitizeUsername('a'.repeat(50)).length, 32);
    assert.equal(sanitizeUsername('   '), '');
  });

  it('ensureValidUsername guarantees valid username matching Firestore rule regex and length', () => {
    assert.equal(ensureValidUsername('ab', 'UID123456'), 'nova_uid123456');
    assert.equal(ensureValidUsername('   ', 'a'), 'nova_a');
    assert.equal(ensureValidUsername('Valid_User.1', 'UID123'), 'valid_user.1');
    assert.match(ensureValidUsername('!!!', 'X9Y8Z7'), /^[a-z0-9_.]{3,32}$/);
  });

  it('buildInitialUserPayloads enforces strict field bounds matching users_public and users_private rules', () => {
    const result = buildInitialUserPayloads({
      uid: 'u_abc123',
      email: 'test@example.com',
      firstName: '  ',
      lastName: 'L'.repeat(80),
      username: 'x',
      country: 'Z',
      city: 'C'.repeat(80),
      avatarUrl: 'https://example.com/a.jpg',
      language: 'de',
      theme: 'sepia',
    });
    assert.match(result.username, /^[a-z0-9_.]{3,32}$/);
    assert.equal(result.pubBase.firstName, 'NOVA');
    assert.equal(result.pubBase.lastName.length, 50);
    assert.equal(result.pubBase.country, 'GLOBAL');
    assert.equal(result.pubBase.city.length, 60);
    assert.equal(result.pubBase.privacyProfile, 'public');
    assert.equal(result.pubBase.followersCount, 0);
    assert.equal(result.pubBase.followingCount, 0);
    assert.equal(result.pubBase.postsCount, 0);
    assert.equal(result.privBase.language, 'ar');
    assert.equal(result.privBase.theme, 'dark');
    assert.equal(result.privBase.hideExactLocation, true);
  });

  it('getConversationId is deterministic regardless of participant order', () => {
    assert.equal(getConversationId('user_b', 'user_a'), 'user_a_user_b');
    assert.equal(getConversationId('user_a', 'user_b'), 'user_a_user_b');
  });

  it('parseTagsInput deduplicates, lowercases, strips hash/comma separators, and caps length', () => {
    assert.deepEqual(
      parseTagsInput('#Art, photography, art  #Design, travel'),
      ['art', 'photography', 'design', 'travel']
    );
    const many = parseTagsInput('t1 t2 t3 t4 t5 t6 t7 t8 t9 t10', 8);
    assert.equal(many.length, 8);
    assert.deepEqual(parseTagsInput('   ,, ## '), []);
  });

  it('getSafeUnlockTimestamp validates ISO date strings and rejects empty or malformed input', () => {
    const ts = getSafeUnlockTimestamp('2027-06-15');
    assert.equal(typeof ts, 'number');
    assert.equal(Number.isNaN(ts), false);
    assert.equal(getSafeUnlockTimestamp(''), null);
    assert.equal(getSafeUnlockTimestamp('not-a-date'), null);
  });

  it('clampDurationMinutes clamps to [1, 180] and falls back to 10 for non-finite values', () => {
    assert.equal(clampDurationMinutes(0), 1);
    assert.equal(clampDurationMinutes(-5), 1);
    assert.equal(clampDurationMinutes(300), 180);
    assert.equal(clampDurationMinutes(14.6), 15);
    assert.equal(clampDurationMinutes(Number.NaN), 10);
    assert.equal(clampDurationMinutes(Number.POSITIVE_INFINITY), 10);
  });

  it('extractErrorMessage parses structured Firestore JSON errors and falls back to plain text', () => {
    const structured = JSON.stringify({ error: 'Missing or insufficient permissions.', path: 'users_public/u1' });
    assert.equal(extractErrorMessage(new Error(structured)), 'Missing or insufficient permissions. (users_public/u1)');
    assert.equal(extractErrorMessage(new Error('Network down')), 'Network down');
  });

  it('classifyAppError classifies permission, offline, quota, timeout, auth, and unknown errors', () => {
    assert.equal(classifyAppError(new Error('Missing or insufficient permissions')), 'permission');
    assert.equal(classifyAppError(new Error('Failed to get document because the client is offline.')), 'offline');
    assert.equal(classifyAppError(new Error('Quota exceeded for free daily reads')), 'quota');
    assert.equal(classifyAppError(new Error('Profile initialization timed out (15000ms)')), 'timeout');
    assert.equal(classifyAppError(new Error('auth/network-request-failed')), 'offline');
    assert.equal(classifyAppError(new Error('auth/invalid-credential')), 'auth');
    assert.equal(classifyAppError(new Error('Something weird happened')), 'unknown');
  });

  it('withTimeout resolves fast promises and rejects slow ones', async () => {
    const ok = await withTimeout(Promise.resolve('ready'), 200, 'Slow');
    assert.equal(ok, 'ready');
    await assert.rejects(
      () => withTimeout(new Promise((resolve) => setTimeout(resolve, 200)), 20, 'Init timed out'),
      /Init timed out/
    );
  });
});

describe('countries', () => {
  it('resolves country by code and ISO numeric id (with or without leading zeros)', () => {
    const dz = getCountryByCode('DZ');
    assert.ok(dz);
    assert.equal(dz.name.en, 'Algeria');
    assert.equal(dz.name.ar, 'الجزائر');

    assert.equal(getCountryByIsoNum('012')?.code, 'DZ');
    assert.equal(getCountryByIsoNum('12')?.code, 'DZ');
    assert.equal(getCountryByIsoNum('392')?.code, 'JP');
    assert.equal(getCountryByIsoNum('999'), undefined);
  });

  it('formats localized country names and GLOBAL label with fallback', () => {
    assert.equal(getCountryName('GLOBAL', 'ar'), 'عالمي');
    assert.equal(getCountryName('GLOBAL', 'fr'), 'Mondial');
    assert.equal(getCountryName('GLOBAL', 'en'), 'Global');
    assert.equal(getCountryName('FR', 'fr'), 'France');
    assert.equal(getCountryName('ZZ', 'en'), 'ZZ');
  });
});

describe('media utilities', () => {
  it('formatCompactCount formats thousands and millions cleanly', () => {
    assert.equal(formatCompactCount(42), '42');
    assert.equal(formatCompactCount(1250), '1.3K');
    assert.equal(formatCompactCount(2500000), '2.5M');
  });

  it('isValidHttpOrLocalUrl allows safe schemes and rejects unsafe ones', () => {
    assert.equal(isValidHttpOrLocalUrl('/assets/icon.png'), true);
    assert.equal(isValidHttpOrLocalUrl('https://example.com/a.jpg'), true);
    assert.equal(isValidHttpOrLocalUrl('http://example.com/a.jpg'), true);
    assert.equal(isValidHttpOrLocalUrl('data:image/jpeg;base64,abc'), true);
    assert.equal(isValidHttpOrLocalUrl('data:audio/webm;base64,abc'), true);
    assert.equal(isValidHttpOrLocalUrl('javascript:alert(1)'), false);
    assert.equal(isValidHttpOrLocalUrl('data:text/html,<script>'), false);
    assert.equal(isValidHttpOrLocalUrl(''), false);
  });

  it('formatRelativeTime handles numeric timestamps, Firestore-like objects, and invalid input', () => {
    const now = Date.now();
    assert.equal(formatRelativeTime(now - 5_000, 'ar'), 'الآن');
    assert.equal(formatRelativeTime(now - 5_000, 'en'), 'now');
    assert.equal(formatRelativeTime(now - 5_000, 'fr'), 'à l’instant');
    assert.equal(formatRelativeTime({ toMillis: () => now - 3 * 60_000 }, 'en'), '3m');
    assert.equal(formatRelativeTime({ toMillis: () => now - 2 * 3600_000 }, 'ar'), 'منذ 2 س');
    assert.equal(formatRelativeTime(null, 'en'), '');
  });
});

describe('i18n', () => {
  it('identifies RTL only for Arabic and resolves translations across languages', () => {
    assert.equal(isRTL('ar'), true);
    assert.equal(isRTL('en'), false);
    assert.equal(isRTL('fr'), false);

    assert.equal(t('ar', 'navHome'), 'الرئيسية');
    assert.equal(t('en', 'navHome'), 'Home');
    assert.equal(t('fr', 'navHome'), 'Accueil');
  });
});
