/**
 * Pure validation, duplicate detection, moderation approval, rate limiting, Basic Auth,
 * catalog video merging and retention rules for creator video submissions
 * (spec 005: RF-2, RF-5–RF-12, RF-15–RF-19).
 *
 * 100% pure: zero DOM, zero network, zero file/environment I/O.
 */
import { z } from 'astro/zod';
import type { RawDishEntry } from './catalog';
import { isValidEmail } from './legal';
import { normalizeText } from './text';
import {
  parseProfileUrl,
  parseVideoUrl,
  videoKey,
  type ParsedVideo,
  type Platform,
} from './video-url';
import { MAX_VIDEOS } from './videos';

export const MAX_CREATOR_LENGTH = 120;
export const MAX_NOTE_LENGTH = 200;
export const RETENTION_DAYS = 90;

export type RateLimitConfig = {
  maxRequests: number;
  windowMs: number;
};

export const DEFAULT_RATE_LIMIT: RateLimitConfig = {
  maxRequests: 5,
  windowMs: 15 * 60 * 1000,
};

export type SubmissionStatus = 'pendiente' | 'aprobado' | 'rechazado';

export type SubmissionField =
  | 'dishId'
  | 'url'
  | 'creator'
  | 'profile'
  | 'email'
  | 'note'
  | 'marketingConsent';

export type SubmissionError = {
  field: SubmissionField;
  message: string;
};

export type SubmissionInput = {
  dishId: string;
  url: string;
  creator: string;
  profile?: string;
  email: string;
  note?: string;
  marketingConsent: boolean;
  honeypot?: string;
};

export type ValidatedSubmission = {
  dishId: string;
  url: string;
  videoKey: string;
  platform: Platform;
  creator: string;
  profile?: string;
  email: string;
  note?: string;
  marketingConsent: boolean;
};

export type ValidateSubmissionResult =
  | { ok: true; value: ValidatedSubmission }
  | { ok: false; errors: SubmissionError[] };

export type SubmissionRecord = {
  id: string;
  dishId: string;
  url: string;
  videoKey: string;
  platform: Platform;
  creator: string;
  profile?: string;
  email: string;
  note?: string;
  marketingConsent: boolean;
  marketingConsentAt?: string;
  status: SubmissionStatus;
  createdAt: string;
  moderatedAt?: string;
  replacedVideoKey?: string;
};

/** Public video shape stored in `dish_video_overrides` (never includes email, note or consent). */
export type StoredDishVideo = {
  url: string;
  creator: string;
  profile?: string;
};

export type DuplicateCheckResult =
  | { duplicate: false }
  | { duplicate: true; reason: 'published' | 'pending'; message: string };

export type ApprovalResult =
  | { ok: true; videos: StoredDishVideo[]; replacedVideoKey?: string }
  | {
      ok: false;
      reason: 'duplicate' | 'replacement_required' | 'replacement_not_found' | 'invalid_video';
      message: string;
    };

export type RateLimitResult =
  | { allowed: true; remaining: number }
  | { allowed: false; remaining: 0; retryAfterMs: number; message: string };

export type BasicCredentials = {
  user: string;
  password: string;
};

function isObjectPayload(payload: { value: unknown }): boolean {
  return typeof payload.value === 'object' && payload.value !== null && !Array.isArray(payload.value);
}

function blankToUndefined(value: unknown): unknown {
  if (value === null || value === undefined) return undefined;
  return typeof value === 'string' ? normalizeText(value) : value;
}

/**
 * Anti-bot honeypot check (RF-9): returns `true` if the hidden field contains any non-blank value.
 */
export function isHoneypotTriggered(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  return true;
}

/**
 * Builds the Zod schema for creator video submissions (RF-2, RF-5, RF-8, RF-11).
 * Uses `z.looseObject` + `superRefine` so all field errors are collected in a single pass
 * and private fields (email, note) are never echoed in error messages.
 */
export function makeSubmissionSchema(opts: { validDishIds: ReadonlySet<string> }) {
  return z
    .looseObject(
      {
        dishId: z.unknown().optional(),
        url: z.unknown().optional(),
        creator: z.unknown().optional(),
        profile: z.unknown().optional(),
        email: z.unknown().optional(),
        note: z.unknown().optional(),
        marketingConsent: z.unknown().optional(),
      },
      { error: 'Los datos del envío no son válidos.' },
    )
    .superRefine(
      (raw, ctx) => {
        const dishId = normalizeText(raw.dishId);
        if (dishId === undefined) {
          ctx.addIssue({
            code: 'custom',
            path: ['dishId'],
            message: 'Debes indicar un plato válido.',
          });
        } else if (!opts.validDishIds.has(dishId)) {
          ctx.addIssue({
            code: 'custom',
            path: ['dishId'],
            message: 'El plato indicado no existe o no está publicado.',
          });
        }

        const parsedUrl = raw.url === undefined || raw.url === null ? null : parseVideoUrl(raw.url);
        if (parsedUrl === null) {
          ctx.addIssue({
            code: 'custom',
            path: ['url'],
            message: 'La dirección del vídeo es obligatoria.',
          });
        } else if (!parsedUrl.ok) {
          ctx.addIssue({
            code: 'custom',
            path: ['url'],
            message: `La dirección del vídeo ${parsedUrl.reason}.`,
          });
        }

        const creator = normalizeText(raw.creator);
        if (creator === undefined) {
          ctx.addIssue({
            code: 'custom',
            path: ['creator'],
            message: 'El nombre del creador es obligatorio.',
          });
        } else if (creator.length > MAX_CREATOR_LENGTH) {
          ctx.addIssue({
            code: 'custom',
            path: ['creator'],
            message: `El nombre del creador no puede superar los ${MAX_CREATOR_LENGTH} caracteres.`,
          });
        }

        const profile = blankToUndefined(raw.profile);
        if (profile !== undefined) {
          if (typeof profile !== 'string') {
            ctx.addIssue({
              code: 'custom',
              path: ['profile'],
              message: 'El enlace al perfil debe ser una dirección web.',
            });
          } else if (parsedUrl !== null && parsedUrl.ok) {
            const profileResult = parseProfileUrl(profile, parsedUrl.value.platform);
            if (!profileResult.ok) {
              ctx.addIssue({
                code: 'custom',
                path: ['profile'],
                message: `El enlace al perfil ${profileResult.reason}.`,
              });
            }
          }
        }

        const email = normalizeText(raw.email);
        if (email === undefined) {
          ctx.addIssue({
            code: 'custom',
            path: ['email'],
            message: 'El correo electrónico es obligatorio.',
          });
        } else if (!isValidEmail(email)) {
          ctx.addIssue({
            code: 'custom',
            path: ['email'],
            message: 'El correo electrónico no es válido.',
          });
        }

        const note = blankToUndefined(raw.note);
        if (note !== undefined) {
          if (typeof note !== 'string') {
            ctx.addIssue({
              code: 'custom',
              path: ['note'],
              message: 'La nota breve debe ser texto.',
            });
          } else if (note.length > MAX_NOTE_LENGTH) {
            ctx.addIssue({
              code: 'custom',
              path: ['note'],
              message: `La nota breve no puede superar los ${MAX_NOTE_LENGTH} caracteres.`,
            });
          }
        }

        if (
          raw.marketingConsent !== undefined &&
          raw.marketingConsent !== null &&
          typeof raw.marketingConsent !== 'boolean'
        ) {
          ctx.addIssue({
            code: 'custom',
            path: ['marketingConsent'],
            message: 'El consentimiento de comunicaciones debe ser verdadero o falso.',
          });
        }
      },
      { when: isObjectPayload },
    )
    .transform((raw): ValidatedSubmission => {
      const dishId = normalizeText(raw.dishId)!;
      const trimmedUrl = (raw.url as string).trim();
      const parsed = (parseVideoUrl(trimmedUrl) as { ok: true; value: ParsedVideo }).value;
      const creator = normalizeText(raw.creator)!;
      const profile = blankToUndefined(raw.profile) as string | undefined;
      const email = normalizeText(raw.email)!;
      const note = blankToUndefined(raw.note) as string | undefined;
      const marketingConsent = raw.marketingConsent === true;

      const validated: ValidatedSubmission = {
        dishId,
        url: trimmedUrl,
        videoKey: videoKey(parsed),
        platform: parsed.platform,
        creator,
        email,
        marketingConsent,
      };
      if (profile !== undefined) validated.profile = profile;
      if (note !== undefined) validated.note = note;
      return validated;
    });
}

const VALID_FIELDS = new Set<SubmissionField>([
  'dishId',
  'url',
  'creator',
  'profile',
  'email',
  'note',
  'marketingConsent',
]);

/**
 * Validates raw form input in a single pass and returns either the normalized submission
 * or all field errors together in Spanish (RF-2, RF-5, RF-8, RF-11).
 */
export function validateSubmissionInput(
  raw: unknown,
  opts: { validDishIds: ReadonlySet<string> },
): ValidateSubmissionResult {
  const result = makeSubmissionSchema(opts).safeParse(raw);
  if (result.success) return { ok: true, value: result.data };

  const errors: SubmissionError[] = result.error.issues.map((issue) => {
    const rawField = issue.path[0];
    const field: SubmissionField =
      typeof rawField === 'string' && VALID_FIELDS.has(rawField as SubmissionField)
        ? (rawField as SubmissionField)
        : 'dishId';
    return { field, message: issue.message };
  });

  return { ok: false, errors };
}

/**
 * Extracts canonical video keys of `pendiente` submissions for a specific dish.
 * Rejected (`rechazado`), approved (`aprobado`), and other dishes' records are excluded (RF-7).
 */
export function pendingKeysForDish(
  records: readonly Pick<SubmissionRecord, 'dishId' | 'status' | 'videoKey'>[],
  dishId: string,
): Set<string> {
  const keys = new Set<string>();
  for (const record of records) {
    if (record.dishId === dishId && record.status === 'pendiente') {
      keys.add(record.videoKey);
    }
  }
  return keys;
}

/**
 * Checks whether a canonical `videoKey` is already published or pending for a dish (RF-6, RF-7).
 */
export function findSubmissionDuplicate(
  key: string,
  existing: { publishedKeys: Iterable<string>; pendingKeys: Iterable<string> },
): DuplicateCheckResult {
  const published = existing.publishedKeys instanceof Set ? existing.publishedKeys : new Set(existing.publishedKeys);
  if (published.has(key)) {
    return {
      duplicate: true,
      reason: 'published',
      message: 'Este vídeo ya está publicado en este plato.',
    };
  }
  const pending = existing.pendingKeys instanceof Set ? existing.pendingKeys : new Set(existing.pendingKeys);
  if (pending.has(key)) {
    return {
      duplicate: true,
      reason: 'pending',
      message: 'Este vídeo ya está pendiente de revisión para este plato.',
    };
  }
  return { duplicate: false };
}

/** Keeps only the 3 public video fields so private submission data can never leak (RF-11). */
function sanitizeStoredVideo(video: StoredDishVideo): StoredDishVideo {
  const clean: StoredDishVideo = {
    url: video.url,
    creator: video.creator,
  };
  if (video.profile !== undefined) clean.profile = video.profile;
  return clean;
}

/**
 * Applies a moderation approval to a dish's current published videos (RF-16, RF-17, RF-18).
 * - Blocks duplicates (even in different URL forms) against current videos (RF-18).
 * - Appends when there are fewer than 3 videos (RF-16).
 * - Requires a valid `replaceVideoKey` when there are already 3 videos and replaces it in place (RF-17).
 */
export function applyVideoApproval(
  currentVideos: readonly StoredDishVideo[],
  incoming: StoredDishVideo,
  replaceVideoKey?: string,
): ApprovalResult {
  const parsedIncoming = parseVideoUrl(incoming.url);
  if (!parsedIncoming.ok) {
    return {
      ok: false,
      reason: 'invalid_video',
      message: `La dirección del vídeo ${parsedIncoming.reason}.`,
    };
  }
  const incomingKey = videoKey(parsedIncoming.value);

  const currentKeys = currentVideos.map((v) => {
    const parsed = parseVideoUrl(v.url);
    return parsed.ok ? videoKey(parsed.value) : null;
  });

  if (currentKeys.includes(incomingKey)) {
    return {
      ok: false,
      reason: 'duplicate',
      message: 'Este vídeo ya está publicado en este plato.',
    };
  }

  const cleanedCurrent = currentVideos.map(sanitizeStoredVideo);
  const cleanedIncoming = sanitizeStoredVideo(incoming);

  if (cleanedCurrent.length < MAX_VIDEOS) {
    return { ok: true, videos: [...cleanedCurrent, cleanedIncoming] };
  }

  const targetKey = normalizeText(replaceVideoKey);
  if (targetKey === undefined) {
    return {
      ok: false,
      reason: 'replacement_required',
      message: `Este plato ya tiene ${MAX_VIDEOS} vídeos publicados. Elige cuál sustituir antes de aprobar.`,
    };
  }

  const replaceIndex = currentKeys.indexOf(targetKey);
  if (replaceIndex === -1) {
    return {
      ok: false,
      reason: 'replacement_not_found',
      message: 'El vídeo seleccionado para sustituir no está publicado en este plato.',
    };
  }

  const next = cleanedCurrent.slice();
  next[replaceIndex] = cleanedIncoming;
  return { ok: true, videos: next, replacedVideoKey: targetKey };
}

function toEpochMs(value: number | string | Date): number {
  if (typeof value === 'number') return value;
  if (value instanceof Date) return value.getTime();
  return Date.parse(value);
}

/**
 * Pure sliding-window rate limit check (RF-9, RF-10).
 * Default: 5 requests per 15 minutes.
 */
export function evaluateRateLimit(
  timestamps: readonly (number | string | Date)[],
  now: number | Date,
  config: RateLimitConfig = DEFAULT_RATE_LIMIT,
): RateLimitResult {
  const nowMs = toEpochMs(now);
  const windowStart = nowMs - config.windowMs;

  const recent: number[] = [];
  for (const ts of timestamps) {
    const ms = toEpochMs(ts);
    if (!Number.isNaN(ms) && ms > windowStart) {
      recent.push(ms);
    }
  }

  if (recent.length >= config.maxRequests) {
    const oldest = Math.min(...recent);
    const retryAfterMs = Math.max(0, oldest + config.windowMs - nowMs);
    return {
      allowed: false,
      remaining: 0,
      retryAfterMs,
      message: 'Has enviado demasiadas propuestas seguidas. Espera unos minutos antes de volver a intentarlo.',
    };
  }

  return {
    allowed: true,
    remaining: config.maxRequests - recent.length,
  };
}

const BASIC_HEADER_RE = /^Basic\s+(\S+)$/i;
const BASE64_RE = /^[A-Za-z0-9+/]*={0,2}$/;

/**
 * Parses an HTTP `Authorization: Basic ...` header into `{ user, password }` (RF-12).
 * Supports passwords containing colons (`:`). Returns `null` if absent or malformed.
 */
export function parseBasicAuthHeader(header: string | null | undefined): BasicCredentials | null {
  if (typeof header !== 'string') return null;
  const match = BASIC_HEADER_RE.exec(header.trim());
  if (match === null) return null;

  const token = match[1]!;
  if (token.length === 0 || token.length % 4 !== 0 || !BASE64_RE.test(token)) return null;

  let decoded: string;
  try {
    const binary = atob(token);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }

  const sep = decoded.indexOf(':');
  if (sep === -1) return null;

  return {
    user: decoded.slice(0, sep),
    password: decoded.slice(sep + 1),
  };
}

const utf8Encoder = new TextEncoder();

/** Pure constant-time UTF-8 string comparison without length-leak early returns. */
function constantTimeEqual(a: string, b: string): boolean {
  const bytesA = utf8Encoder.encode(a);
  const bytesB = utf8Encoder.encode(b);
  const maxLen = Math.max(bytesA.length, bytesB.length);
  let diff = bytesA.length ^ bytesB.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (bytesA[i] ?? 0) ^ (bytesB[i] ?? 0);
  }
  return diff === 0;
}

/**
 * Verifies Basic Auth credentials using constant-time comparison (RF-12).
 * Fails closed when `provided` is missing or `expected` has empty user/password.
 */
export function isValidBasicCredentials(
  provided: BasicCredentials | null | undefined,
  expected: BasicCredentials,
): boolean {
  if (!provided) return false;
  if (expected.user === '' || expected.password === '') return false;
  const userOk = constantTimeEqual(provided.user, expected.user);
  const passOk = constantTimeEqual(provided.password, expected.password);
  return userOk && passOk;
}

/**
 * Merges approved dish video overrides into raw catalog entries before catalog validation (RF-16, RF-17).
 * Strips any private fields so email, note and marketing consent never enter dish data (RF-11).
 * Never mutates the input entries.
 */
export function mergeDishVideos(
  entries: readonly RawDishEntry[],
  overrides: ReadonlyMap<string, readonly StoredDishVideo[]>,
): RawDishEntry[] {
  return entries.map((entry) => {
    const override = overrides.get(entry.id);
    if (!override) return entry;
    if (!isObjectPayload({ value: entry.data })) return entry;
    return {
      ...entry,
      data: {
        ...(entry.data as Record<string, unknown>),
        videos: override.map(sanitizeStoredVideo),
      },
    };
  });
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Retention check (RF-19): returns `true` when a moderated submission (`aprobado` or `rechazado`)
 * without marketing consent has reached or passed `retentionDays` (default 90) since `moderatedAt`.
 */
export function isExpiredForCleanup(
  record: Pick<SubmissionRecord, 'status' | 'moderatedAt' | 'marketingConsent'>,
  now: number | Date,
  retentionDays = RETENTION_DAYS,
): boolean {
  if (record.status === 'pendiente') return false;
  if (record.marketingConsent) return false;
  if (!record.moderatedAt) return false;

  const moderatedMs = Date.parse(record.moderatedAt);
  if (Number.isNaN(moderatedMs)) return false;

  const nowMs = toEpochMs(now);
  return nowMs - moderatedMs >= retentionDays * MS_PER_DAY;
}
