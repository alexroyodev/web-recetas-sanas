/**
 * Schema and validation of the creator videos of a dish (003: RF-1, RF-3, RF-4, RF-14–RF-20).
 * Pure: no DOM, network or file access. The catalog adds these issues to the dish errors
 * (plan, decision 2), so `videos` is not part of `publishedDishSchema`.
 */
import { z } from 'astro/zod';
import { requiredText } from './dish-schema';
import { normalizeText } from './text';
import { parseProfileUrl, parseVideoUrl, videoKey, type ParsedVideo } from './video-url';

export const MAX_VIDEOS = 3;

/** Keys of a video (RF-1): any other key is unknown. */
export const VIDEO_KEYS = ['url', 'creator', 'profile'] as const;

export type Video = { url: ParsedVideo; creator: string; profile?: string };

/** Path relative to the dish, e.g. `['videos', 1, 'url']`. */
export type VideoIssue = { path: (string | number)[]; message: string };

const VIDEO_SHAPE_MESSAGE = 'debe ser un vídeo con dirección y nombre del creador';

/** Published dish: unknown keys are errors (RF-14). Draft: they are ignored (RF-18). */
type UnknownKeys = 'reject' | 'ignore';

/** Same as in dish-schema / nutrition-table: lets the refinement run after other field errors. */
function isObjectPayload(payload: { value: unknown }): boolean {
  return typeof payload.value === 'object' && payload.value !== null && !Array.isArray(payload.value);
}

/** `null` or an empty / whitespace-only text counts as not given (RF-4). */
function blankToUndefined(value: unknown): unknown {
  if (value === null || value === undefined) return undefined;
  return typeof value === 'string' ? normalizeText(value) : value;
}

/**
 * One video (RF-1, RF-3, RF-4, RF-14), same pattern as the ingredients of the 002:
 * `z.looseObject` + `superRefine` with `{ when }`, so every error of the video comes out
 * at once and each unknown key gets its own issue and path.
 */
export function makeVideoSchema(opts: { unknownKeys: UnknownKeys }) {
  return z
    .looseObject(
      {
        url: z.unknown().optional(), // checked in the refinement, with its own messages
        creator: requiredText(),
        profile: z.preprocess(blankToUndefined, z.unknown().optional()),
      },
      { error: VIDEO_SHAPE_MESSAGE },
    )
    .superRefine(
      (video, ctx) => {
        const { url, profile } = video as { url?: unknown; profile?: unknown };
        const parsed = url === undefined || url === null ? null : parseVideoUrl(url);
        if (parsed === null || !parsed.ok) {
          ctx.addIssue({
            code: 'custom',
            path: ['url'],
            message: parsed === null ? 'es obligatoria' : parsed.reason,
            input: url,
          });
        } else if (profile !== undefined) {
          const profileResult = parseProfileUrl(profile, parsed.value.platform);
          if (!profileResult.ok) {
            ctx.addIssue({ code: 'custom', path: ['profile'], message: profileResult.reason, input: profile });
          }
        }
        if (opts.unknownKeys === 'ignore') return;
        for (const key of Object.keys(video)) {
          if (!(VIDEO_KEYS as readonly string[]).includes(key)) {
            ctx.addIssue({
              code: 'custom',
              path: [key],
              message: `clave desconocida "${key}"`,
              input: (video as Record<string, unknown>)[key],
            });
          }
        }
      },
      { when: isObjectPayload },
    )
    .transform((video): Video => {
      // Only reached when the refinement found no issue: both parses succeed.
      const url = (parseVideoUrl(video.url) as { ok: true; value: ParsedVideo }).value;
      const result: Video = { url, creator: video.creator };
      if (video.profile !== undefined) {
        result.profile = (parseProfileUrl(video.profile, url.platform) as { ok: true; value: string }).value;
      }
      return result;
    });
}

const publishedVideoSchema = makeVideoSchema({ unknownKeys: 'reject' });
const draftVideoSchema = makeVideoSchema({ unknownKeys: 'ignore' });

/** "1 y 2", "1, 2 y 3". */
function joinPositions(positions: number[]): string {
  if (positions.length === 1) return String(positions[0]);
  return `${positions.slice(0, -1).join(', ')} y ${positions[positions.length - 1]}`;
}

/**
 * Videos of a published dish (RF-1, RF-14–RF-17): every issue in a single pass (more than 3,
 * each video, repeated ones). The videos are only returned when there is no issue.
 */
export function validateVideos(raw: unknown): { videos: Video[]; issues: VideoIssue[] } {
  if (raw === undefined || raw === null) return { videos: [], issues: [] };
  if (!Array.isArray(raw)) {
    return { videos: [], issues: [{ path: ['videos'], message: 'debe ser una lista de vídeos' }] };
  }

  const issues: VideoIssue[] = [];
  if (raw.length > MAX_VIDEOS) {
    issues.push({ path: ['videos'], message: `puede tener como máximo ${MAX_VIDEOS} vídeos (tiene ${raw.length})` });
  }

  const videos: Video[] = [];
  const positionsByKey = new Map<string, number[]>();
  raw.forEach((item: unknown, index) => {
    const result = publishedVideoSchema.safeParse(item);
    if (result.success) videos.push(result.data);
    else for (const issue of result.error.issues) {
      issues.push({ path: ['videos', index, ...(issue.path as (string | number)[])], message: issue.message });
    }
    // Repeated: any entry whose address is valid, even if another field fails (RF-16, RF-17).
    if (isObjectPayload({ value: item })) {
      const parsed = parseVideoUrl((item as { url?: unknown }).url);
      if (parsed.ok) {
        const key = videoKey(parsed.value);
        positionsByKey.set(key, [...(positionsByKey.get(key) ?? []), index]);
      }
    }
  });

  for (const indexes of positionsByKey.values()) {
    if (indexes.length < 2) continue;
    const message = `el mismo vídeo aparece en las posiciones ${joinPositions(indexes.map((i) => i + 1))}`;
    for (const index of indexes.slice(1)) issues.push({ path: ['videos', index, 'url'], message });
  }

  return issues.length > 0 ? { videos: [], issues } : { videos, issues };
}

/** Parses one draft video; an invalid profile only drops the profile (RF-18). */
function parseDraftVideo(item: unknown): Video | null {
  const result = draftVideoSchema.safeParse(item);
  if (result.success) return result.data;
  const onlyProfile = result.error.issues.every((issue) => issue.path[0] === 'profile');
  if (!onlyProfile) return null;
  const { profile: _dropped, ...rest } = item as Record<string, unknown>;
  const retry = draftVideoSchema.safeParse(rest);
  return retry.success ? retry.data : null;
}

/**
 * Videos of a draft (RF-18, RF-19): the valid ones, in the written order. Invalid videos,
 * unknown keys and a value that is not a list are ignored; of a repeated video the first
 * valid appearance is kept; at most 3.
 */
export function draftVideos(raw: unknown): Video[] {
  if (!Array.isArray(raw)) return [];
  const videos: Video[] = [];
  const seen = new Set<string>();
  for (const item of raw as unknown[]) {
    if (videos.length === MAX_VIDEOS) break;
    const video = parseDraftVideo(item);
    if (video === null) continue;
    const key = videoKey(video.url);
    if (seen.has(key)) continue;
    seen.add(key);
    videos.push(video);
  }
  return videos;
}
