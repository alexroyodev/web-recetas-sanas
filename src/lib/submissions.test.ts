import { describe, expect, it } from 'vitest';
import {
  TEST_IG,
  TEST_IG_URL,
  TEST_TT_URL,
  TEST_VIMEO_URL,
  TEST_YT,
  TEST_YT_PROFILE,
  TEST_YT_URL,
  validEntry,
} from './test-fixtures';
import {
  DEFAULT_RATE_LIMIT,
  MAX_CREATOR_LENGTH,
  MAX_NOTE_LENGTH,
  RETENTION_DAYS,
  applyVideoApproval,
  evaluateRateLimit,
  findSubmissionDuplicate,
  isExpiredForCleanup,
  isHoneypotTriggered,
  isValidBasicCredentials,
  mergeDishVideos,
  parseBasicAuthHeader,
  pendingKeysForDish,
  validateSubmissionInput,
  type StoredDishVideo,
  type SubmissionError,
  type SubmissionRecord,
} from './submissions';

const VALID_DISH_IDS = new Set(['pollo-teriyaki', 'salmon-horno']);

const YT2_URL = 'https://www.youtube.com/watch?v=aBcDeFgHiJk';
const YT3_URL = 'https://www.youtube.com/watch?v=zYxWvUtSrQp';
const YT4_URL = 'https://www.youtube.com/watch?v=qQwWeErRtTy';
const TT_PROFILE = 'https://www.tiktok.com/@anacocina';
const IG_PROFILE = 'https://www.instagram.com/anacocina/';

function validSubmission(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    dishId: 'pollo-teriyaki',
    url: TEST_YT_URL,
    creator: 'Ana Cocina',
    profile: TEST_YT_PROFILE,
    email: 'visitante@ejemplo.com',
    note: 'Muy buena receta paso a paso.',
    marketingConsent: false,
    ...overrides,
  };
}

function errorFields(errors: SubmissionError[]): string[] {
  return errors.map((e) => e.field);
}

function errorFor(errors: SubmissionError[], field: string): SubmissionError {
  const found = errors.find((e) => e.field === field);
  if (!found) throw new Error(`no error for field "${field}"; got: ${errorFields(errors).join(', ')}`);
  return found;
}

function toBase64(raw: string): string {
  const bytes = new TextEncoder().encode(raw);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function encodeBasic(raw: string): string {
  return `Basic ${toBase64(raw)}`;
}

describe('isHoneypotTriggered (RF-9)', () => {
  it('returns false for empty, whitespace-only, null or undefined values', () => {
    expect(isHoneypotTriggered(undefined)).toBe(false);
    expect(isHoneypotTriggered(null)).toBe(false);
    expect(isHoneypotTriggered('')).toBe(false);
    expect(isHoneypotTriggered('   \t\n  ')).toBe(false);
  });

  it('returns true when the hidden field has any non-blank value', () => {
    expect(isHoneypotTriggered('https://spam.example')).toBe(true);
    expect(isHoneypotTriggered(' bot ')).toBe(true);
    expect(isHoneypotTriggered(123)).toBe(true);
  });
});

describe('validateSubmissionInput (RF-2, RF-5, RF-8, RF-11)', () => {
  it('accepts a complete valid submission and trims surrounding spaces', () => {
    const result = validateSubmissionInput(
      validSubmission({
        dishId: '  pollo-teriyaki  ',
        url: `  ${TEST_YT_URL}  `,
        creator: '  Ana Cocina  ',
        profile: `  ${TEST_YT_PROFILE}  `,
        email: '  visitante@ejemplo.com  ',
        note: '  Receta rápida y rica.  ',
        marketingConsent: true,
        honeypot: '',
      }),
      { validDishIds: VALID_DISH_IDS },
    );

    expect(result).toEqual({
      ok: true,
      value: {
        dishId: 'pollo-teriyaki',
        url: TEST_YT_URL,
        videoKey: `youtube:${TEST_YT}`,
        platform: 'youtube',
        creator: 'Ana Cocina',
        profile: TEST_YT_PROFILE,
        email: 'visitante@ejemplo.com',
        note: 'Receta rápida y rica.',
        marketingConsent: true,
      },
    });
  });

  it('omits optional profile and note when absent or blank, and defaults marketingConsent to false', () => {
    const result = validateSubmissionInput(
      {
        dishId: 'pollo-teriyaki',
        url: TEST_TT_URL,
        creator: 'Bea',
        profile: '   ',
        email: 'bea@ejemplo.es',
        note: '   ',
      },
      { validDishIds: VALID_DISH_IDS },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toEqual({
      dishId: 'pollo-teriyaki',
      url: TEST_TT_URL,
      videoKey: 'tiktok:7234567890123456789',
      platform: 'tiktok',
      creator: 'Bea',
      email: 'bea@ejemplo.es',
      marketingConsent: false,
    });
    expect(result.value).not.toHaveProperty('profile');
    expect(result.value).not.toHaveProperty('note');
  });

  it('accepts valid TikTok and Instagram videos with matching platform profiles', () => {
    const tt = validateSubmissionInput(
      validSubmission({ url: TEST_TT_URL, profile: TT_PROFILE }),
      { validDishIds: VALID_DISH_IDS },
    );
    expect(tt.ok).toBe(true);

    const ig = validateSubmissionInput(
      validSubmission({ url: TEST_IG_URL, profile: IG_PROFILE }),
      { validDishIds: VALID_DISH_IDS },
    );
    expect(ig.ok).toBe(true);
    if (ig.ok) {
      expect(ig.value.platform).toBe('instagram');
      expect(ig.value.videoKey).toBe(`instagram:${TEST_IG}`);
    }
  });

  it('returns all required-field errors together when mandatory fields are missing or blank (RF-5)', () => {
    const result = validateSubmissionInput(
      {
        dishId: '   ',
        url: '   ',
        creator: '   ',
        email: '   ',
      },
      { validDishIds: VALID_DISH_IDS },
    );

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(errorFields(result.errors)).toEqual(['dishId', 'url', 'creator', 'email']);
  });

  it('handles non-object payloads cleanly without throwing', () => {
    for (const bad of [null, undefined, 'texto', 42, []]) {
      const result = validateSubmissionInput(bad, { validDishIds: VALID_DISH_IDS });
      expect(result.ok).toBe(false);
    }
  });

  it('rejects a nonexistent or draft dishId (not in validDishIds)', () => {
    const result = validateSubmissionInput(
      validSubmission({ dishId: 'borrador-secreto' }),
      { validDishIds: VALID_DISH_IDS },
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(errorFields(result.errors)).toEqual(['dishId']);
  });

  it('rejects unsupported video URLs and non-https URLs (spec 003)', () => {
    const vimeo = validateSubmissionInput(
      validSubmission({ url: TEST_VIMEO_URL, profile: '' }),
      { validDishIds: VALID_DISH_IDS },
    );
    expect(vimeo.ok).toBe(false);
    if (!vimeo.ok) expect(errorFields(vimeo.errors)).toEqual(['url']);

    const httpYt = validateSubmissionInput(
      validSubmission({ url: `http://www.youtube.com/watch?v=${TEST_YT}`, profile: '' }),
      { validDishIds: VALID_DISH_IDS },
    );
    expect(httpYt.ok).toBe(false);
    if (!httpYt.ok) {
      expect(errorFor(httpYt.errors, 'url').message).toContain('https://');
    }
  });

  it('rejects a profile from another platform or with http:// (spec 003)', () => {
    const wrongPlatform = validateSubmissionInput(
      validSubmission({ url: TEST_YT_URL, profile: IG_PROFILE }),
      { validDishIds: VALID_DISH_IDS },
    );
    expect(wrongPlatform.ok).toBe(false);
    if (!wrongPlatform.ok) {
      expect(errorFields(wrongPlatform.errors)).toEqual(['profile']);
      expect(errorFor(wrongPlatform.errors, 'profile').message).toContain('YouTube');
    }

    const httpProfile = validateSubmissionInput(
      validSubmission({ url: TEST_YT_URL, profile: 'http://www.youtube.com/@anacocina' }),
      { validDishIds: VALID_DISH_IDS },
    );
    expect(httpProfile.ok).toBe(false);
    if (!httpProfile.ok) {
      expect(errorFor(httpProfile.errors, 'profile').message).toContain('https://');
    }
  });

  it('validates email with spec 004 rules and never echoes the email in error messages (RF-11)', () => {
    const secretBadEmail = 'secreto-sin-arroba';
    const result = validateSubmissionInput(
      validSubmission({ email: secretBadEmail }),
      { validDishIds: VALID_DISH_IDS },
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    const err = errorFor(result.errors, 'email');
    expect(err.message).not.toContain(secretBadEmail);

    for (const invalid of ['a@localhost', 'a b@ejemplo.com', 'a?b@ejemplo.com', '@ejemplo.com']) {
      const r = validateSubmissionInput(validSubmission({ email: invalid }), { validDishIds: VALID_DISH_IDS });
      expect(r.ok).toBe(false);
    }
  });

  it('accepts a note of exactly 200 characters and rejects 201 characters without echoing it (RF-5, RF-11)', () => {
    const exact200 = 'a'.repeat(MAX_NOTE_LENGTH);
    const okResult = validateSubmissionInput(
      validSubmission({ note: `  ${exact200}  ` }),
      { validDishIds: VALID_DISH_IDS },
    );
    expect(okResult.ok).toBe(true);
    if (okResult.ok) expect(okResult.value.note).toBe(exact200);

    const tooLong = 'x'.repeat(MAX_NOTE_LENGTH + 1);
    const errResult = validateSubmissionInput(
      validSubmission({ note: tooLong }),
      { validDishIds: VALID_DISH_IDS },
    );
    expect(errResult.ok).toBe(false);
    if (errResult.ok) return;
    const err = errorFor(errResult.errors, 'note');
    expect(err.message).toContain('200');
    expect(err.message).not.toContain(tooLong);
  });

  it('rejects a creator name longer than MAX_CREATOR_LENGTH', () => {
    const okResult = validateSubmissionInput(
      validSubmission({ creator: 'a'.repeat(MAX_CREATOR_LENGTH) }),
      { validDishIds: VALID_DISH_IDS },
    );
    expect(okResult.ok).toBe(true);

    const errResult = validateSubmissionInput(
      validSubmission({ creator: 'a'.repeat(MAX_CREATOR_LENGTH + 1) }),
      { validDishIds: VALID_DISH_IDS },
    );
    expect(errResult.ok).toBe(false);
    if (!errResult.ok) expect(errorFields(errResult.errors)).toEqual(['creator']);
  });

  it('rejects a non-boolean marketingConsent value', () => {
    const result = validateSubmissionInput(
      validSubmission({ marketingConsent: 'si' }),
      { validDishIds: VALID_DISH_IDS },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(errorFields(result.errors)).toEqual(['marketingConsent']);
  });

  it('collects multiple errors across fields in a single pass (RF-5)', () => {
    const result = validateSubmissionInput(
      {
        dishId: 'no-existe',
        url: TEST_YT_URL,
        creator: '',
        profile: IG_PROFILE,
        email: 'malo',
        note: 'z'.repeat(201),
        marketingConsent: false,
      },
      { validDishIds: VALID_DISH_IDS },
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(errorFields(result.errors)).toEqual(['dishId', 'creator', 'profile', 'email', 'note']);
    }
  });
});

describe('findSubmissionDuplicate & pendingKeysForDish (RF-6, RF-7)', () => {
  it('detects the same YouTube video in different URL forms as published duplicate (RF-6)', () => {
    const publishedKeys = new Set([`youtube:${TEST_YT}`]);
    for (const variant of [
      `https://youtu.be/${TEST_YT}`,
      `https://www.youtube.com/shorts/${TEST_YT}`,
      `https://m.youtube.com/watch?v=${TEST_YT}&t=42`,
    ]) {
      const validated = validateSubmissionInput(validSubmission({ url: variant, profile: '' }), {
        validDishIds: VALID_DISH_IDS,
      });
      expect(validated.ok).toBe(true);
      if (!validated.ok) continue;
      const dup = findSubmissionDuplicate(validated.value.videoKey, {
        publishedKeys,
        pendingKeys: new Set(),
      });
      expect(dup.duplicate).toBe(true);
      if (dup.duplicate) {
        expect(dup.reason).toBe('published');
        expect(dup.message).toContain('publicado');
      }
    }
  });

  it('detects the same Instagram video across /p/ and /reel/ forms as pending duplicate (RF-7)', () => {
    const pendingKeys = new Set([`instagram:${TEST_IG}`]);
    const validated = validateSubmissionInput(
      validSubmission({ url: `https://www.instagram.com/reel/${TEST_IG}/`, profile: '' }),
      { validDishIds: VALID_DISH_IDS },
    );
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    const dup = findSubmissionDuplicate(validated.value.videoKey, {
      publishedKeys: new Set(),
      pendingKeys,
    });
    expect(dup.duplicate).toBe(true);
    if (dup.duplicate) {
      expect(dup.reason).toBe('pending');
      expect(dup.message).toContain('pendiente');
    }
  });

  it('allows a video that was previously rejected or belongs to another dish (RF-6, RF-7)', () => {
    const records: Pick<SubmissionRecord, 'dishId' | 'status' | 'videoKey'>[] = [
      { dishId: 'pollo-teriyaki', status: 'rechazado', videoKey: `youtube:${TEST_YT}` },
      { dishId: 'salmon-horno', status: 'pendiente', videoKey: `youtube:${TEST_YT}` },
      { dishId: 'pollo-teriyaki', status: 'aprobado', videoKey: 'youtube:aBcDeFgHiJk' },
    ];
    const pending = pendingKeysForDish(records, 'pollo-teriyaki');
    expect(pending.size).toBe(0);

    const dup = findSubmissionDuplicate(`youtube:${TEST_YT}`, {
      publishedKeys: new Set(),
      pendingKeys: pending,
    });
    expect(dup).toEqual({ duplicate: false });
  });

  it('prioritizes published over pending when both contain the same key', () => {
    const dup = findSubmissionDuplicate(`youtube:${TEST_YT}`, {
      publishedKeys: new Set([`youtube:${TEST_YT}`]),
      pendingKeys: new Set([`youtube:${TEST_YT}`]),
    });
    expect(dup.duplicate).toBe(true);
    if (dup.duplicate) expect(dup.reason).toBe('published');
  });
});

describe('applyVideoApproval (RF-16, RF-17, RF-18)', () => {
  const v1: StoredDishVideo = { url: TEST_YT_URL, creator: 'Ana', profile: TEST_YT_PROFILE };
  const v2: StoredDishVideo = { url: YT2_URL, creator: 'Bea' };
  const v3: StoredDishVideo = { url: YT3_URL, creator: 'Carla' };
  const v4: StoredDishVideo = { url: YT4_URL, creator: 'Dani' };

  it('appends the video when the dish has 0, 1 or 2 videos without mutating the input (RF-16)', () => {
    const empty: StoredDishVideo[] = [];
    const r0 = applyVideoApproval(empty, v1);
    expect(r0).toEqual({ ok: true, videos: [v1] });
    expect(empty).toEqual([]);

    const two = [v1, v2];
    const r2 = applyVideoApproval(two, v3);
    expect(r2).toEqual({ ok: true, videos: [v1, v2, v3] });
    expect(two).toHaveLength(2);
  });

  it('requires replaceVideoKey when the dish already has 3 videos (RF-17)', () => {
    const res = applyVideoApproval([v1, v2, v3], v4);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe('replacement_required');

    const blank = applyVideoApproval([v1, v2, v3], v4, '   ');
    expect(blank.ok).toBe(false);
    if (!blank.ok) expect(blank.reason).toBe('replacement_required');
  });

  it('rejects a replaceVideoKey that does not exist in the dish (RF-17)', () => {
    const res = applyVideoApproval([v1, v2, v3], v4, 'youtube:NonExistent');
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe('replacement_not_found');
  });

  it('replaces the chosen video in place when the dish has 3 videos (RF-17)', () => {
    const current = [v1, v2, v3];
    const res = applyVideoApproval(current, v4, 'youtube:aBcDeFgHiJk');
    expect(res).toEqual({
      ok: true,
      videos: [v1, v4, v3],
      replacedVideoKey: 'youtube:aBcDeFgHiJk',
    });
    expect(current).toEqual([v1, v2, v3]);
  });

  it('blocks approving a video already published in the dish, even under another URL form (RF-18)', () => {
    const sameAsV1: StoredDishVideo = { url: `https://youtu.be/${TEST_YT}`, creator: 'Otro' };

    const underLimit = applyVideoApproval([v1, v2], sameAsV1);
    expect(underLimit.ok).toBe(false);
    if (!underLimit.ok) expect(underLimit.reason).toBe('duplicate');

    const atLimit = applyVideoApproval([v1, v2, v3], sameAsV1, 'youtube:aBcDeFgHiJk');
    expect(atLimit.ok).toBe(false);
    if (!atLimit.ok) expect(atLimit.reason).toBe('duplicate');
  });

  it('rejects an invalid incoming video URL', () => {
    const res = applyVideoApproval([v1], { url: TEST_VIMEO_URL, creator: 'Ana' });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe('invalid_video');
  });

  it('strips extra private fields from incoming video before storing (RF-11)', () => {
    const dirty = {
      url: TEST_YT_URL,
      creator: 'Ana',
      email: 'privado@ejemplo.com',
      note: 'nota privada',
      marketingConsent: true,
    } as unknown as StoredDishVideo;
    const res = applyVideoApproval([], dirty);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.videos).toEqual([{ url: TEST_YT_URL, creator: 'Ana' }]);
  });
});

describe('evaluateRateLimit (RF-9, RF-10)', () => {
  const now = Date.UTC(2026, 11, 2, 12, 0, 0);
  const minute = 60 * 1000;

  it('uses 5 requests per 15 minutes as default config', () => {
    expect(DEFAULT_RATE_LIMIT).toEqual({ maxRequests: 5, windowMs: 15 * minute });
  });

  it('allows 0 to 4 requests inside the window', () => {
    expect(evaluateRateLimit([], now)).toEqual({ allowed: true, remaining: 5 });

    const four = [now - 10 * minute, now - 8 * minute, now - 5 * minute, now - 1 * minute];
    expect(evaluateRateLimit(four, now)).toEqual({ allowed: true, remaining: 1 });
  });

  it('blocks the 5th request inside the window and reports retryAfterMs and message (RF-10)', () => {
    const five = [
      now - 10 * minute,
      now - 8 * minute,
      now - 5 * minute,
      now - 2 * minute,
      now - 1 * minute,
    ];
    const result = evaluateRateLimit(five, now);
    expect(result.allowed).toBe(false);
    if (result.allowed) return;
    expect(result.remaining).toBe(0);
    expect(result.retryAfterMs).toBe(5 * minute);
    expect(result.message.length).toBeGreaterThan(0);
  });

  it('ignores requests outside the 15-minute window', () => {
    const timestamps = [
      now - 30 * minute,
      now - 16 * minute,
      now - 15 * minute, // exact boundary: expired
      now - 5 * minute,
      now - 2 * minute,
    ];
    expect(evaluateRateLimit(timestamps, now)).toEqual({ allowed: true, remaining: 3 });
  });
});

describe('parseBasicAuthHeader & isValidBasicCredentials (RF-12)', () => {
  it('returns null for missing, wrong-scheme or malformed headers', () => {
    expect(parseBasicAuthHeader(undefined)).toBeNull();
    expect(parseBasicAuthHeader(null)).toBeNull();
    expect(parseBasicAuthHeader('')).toBeNull();
    expect(parseBasicAuthHeader('Bearer abc123')).toBeNull();
    expect(parseBasicAuthHeader('Basic ')).toBeNull();
    expect(parseBasicAuthHeader('Basic !!!not-base64!!!')).toBeNull();
    expect(parseBasicAuthHeader(encodeBasic('sin-dos-puntos'))).toBeNull();
  });

  it('parses valid Basic Auth headers including passwords containing colons', () => {
    expect(parseBasicAuthHeader(encodeBasic('admin:secreto'))).toEqual({
      user: 'admin',
      password: 'secreto',
    });
    expect(parseBasicAuthHeader(`basic ${toBase64('autor:a:b:c')}`)).toEqual({
      user: 'autor',
      password: 'a:b:c',
    });
  });

  it('validates credentials in constant time and fails closed on empty expected values', () => {
    const expected = { user: 'autor', password: 'clave:con:dos:puntos' };

    expect(isValidBasicCredentials({ user: 'autor', password: 'clave:con:dos:puntos' }, expected)).toBe(true);
    expect(isValidBasicCredentials({ user: 'autor', password: 'otra' }, expected)).toBe(false);
    expect(isValidBasicCredentials({ user: 'otro', password: 'clave:con:dos:puntos' }, expected)).toBe(false);
    expect(isValidBasicCredentials(null, expected)).toBe(false);
    expect(isValidBasicCredentials(undefined, expected)).toBe(false);
    expect(isValidBasicCredentials({ user: '', password: '' }, { user: '', password: '' })).toBe(false);
  });
});

describe('mergeDishVideos (RF-11, RF-16, RF-17)', () => {
  it('replaces videos only for dishes with overrides and strips private fields', () => {
    const dishA = validEntry('pollo-teriyaki', 'Pollo teriyaki', {
      videos: [{ url: TEST_YT_URL, creator: 'Original' }],
    });
    const dishB = validEntry('salmon-horno', 'Salmón al horno', {
      videos: [{ url: YT2_URL, creator: 'Original B' }],
    });

    const overrideWithExtras = {
      url: YT3_URL,
      creator: 'Aprobado',
      profile: TEST_YT_PROFILE,
      email: 'no-debe-salir@ejemplo.com',
      note: 'nota secreta',
      marketingConsent: true,
    } as unknown as StoredDishVideo;

    const overrides = new Map<string, readonly StoredDishVideo[]>([
      ['pollo-teriyaki', [overrideWithExtras]],
      ['plato-inexistente', [{ url: YT4_URL, creator: 'Ignorado' }]],
    ]);

    const merged = mergeDishVideos([dishA, dishB], overrides);
    expect(merged).toHaveLength(2);
    expect((merged[0]!.data as Record<string, unknown>).videos).toEqual([
      { url: YT3_URL, creator: 'Aprobado', profile: TEST_YT_PROFILE },
    ]);
    expect((merged[1]!.data as Record<string, unknown>).videos).toEqual([
      { url: YT2_URL, creator: 'Original B' },
    ]);
    // Original entry is not mutated.
    expect((dishA.data as Record<string, unknown>).videos).toEqual([
      { url: TEST_YT_URL, creator: 'Original' },
    ]);
  });

  it('leaves malformed non-object dish data untouched so catalog validation reports it', () => {
    const bad = { id: 'pollo-teriyaki', data: 'no-es-objeto' };
    const overrides = new Map<string, readonly StoredDishVideo[]>([
      ['pollo-teriyaki', [{ url: TEST_YT_URL, creator: 'Ana' }]],
    ]);
    expect(mergeDishVideos([bad], overrides)).toEqual([bad]);
  });
});

describe('isExpiredForCleanup (RF-19)', () => {
  const day = 24 * 60 * 60 * 1000;
  const moderated = '2026-01-01T00:00:00.000Z';
  const moderatedMs = Date.parse(moderated);

  it('uses 90 days as the default retention period', () => {
    expect(RETENTION_DAYS).toBe(90);
  });

  it('returns true at or after 90 days for moderated records without marketing consent', () => {
    expect(
      isExpiredForCleanup(
        { status: 'aprobado', moderatedAt: moderated, marketingConsent: false },
        moderatedMs + 90 * day,
      ),
    ).toBe(true);
    expect(
      isExpiredForCleanup(
        { status: 'rechazado', moderatedAt: moderated, marketingConsent: false },
        moderatedMs + 91 * day,
      ),
    ).toBe(true);
  });

  it('returns false before 90 days, for pending records, or when marketingConsent is true', () => {
    expect(
      isExpiredForCleanup(
        { status: 'aprobado', moderatedAt: moderated, marketingConsent: false },
        moderatedMs + 90 * day - 1,
      ),
    ).toBe(false);
    expect(
      isExpiredForCleanup(
        { status: 'pendiente', moderatedAt: moderated, marketingConsent: false },
        moderatedMs + 200 * day,
      ),
    ).toBe(false);
    expect(
      isExpiredForCleanup(
        { status: 'aprobado', moderatedAt: moderated, marketingConsent: true },
        moderatedMs + 200 * day,
      ),
    ).toBe(false);
    expect(
      isExpiredForCleanup(
        { status: 'rechazado', moderatedAt: moderated, marketingConsent: true },
        moderatedMs + 200 * day,
      ),
    ).toBe(false);
    expect(
      isExpiredForCleanup(
        { status: 'aprobado', marketingConsent: false },
        moderatedMs + 200 * day,
      ),
    ).toBe(false);
  });
});
