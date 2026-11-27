/**
 * Pure parsing and formatting of creator video addresses (003: RF-2, RF-4, RF-9, RF-11–RF-13, RF-16).
 * Only the standard `URL` class is used: no DOM, network or file access.
 */

export type Platform = 'youtube' | 'tiktok' | 'instagram';

/** 16:9 | 9:16 | fixed height (Instagram) — decides the frame size (RF-9). */
export type VideoShape = 'horizontal' | 'vertical' | 'instagram';

export type ParsedVideo = {
  platform: Platform;
  id: string;
  shape: VideoShape;
  /** Form of the address, for the "Ver en" link. */
  kind: 'watch' | 'short' | 'tiktok' | 'post' | 'reel';
  /** "@usuario", only for TikTok. */
  tiktokUser?: string;
};

export type ParseResult<T> = { ok: true; value: T } | { ok: false; reason: string };

export const PLATFORM_LABELS: Record<Platform, 'YouTube' | 'TikTok' | 'Instagram'> = {
  youtube: 'YouTube',
  tiktok: 'TikTok',
  instagram: 'Instagram',
};

const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com']);
const YOUTUBE_SHORT_HOST = 'youtu.be';
const TIKTOK_HOSTS = new Set(['tiktok.com', 'www.tiktok.com', 'm.tiktok.com']);
const INSTAGRAM_HOSTS = new Set(['instagram.com', 'www.instagram.com', 'm.instagram.com']);

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const TIKTOK_ID = /^\d+$/;
const TIKTOK_USER = /^@[^/]+$/;
const INSTAGRAM_ID = /^[A-Za-z0-9_-]+$/;
const INSTAGRAM_KINDS = new Set(['p', 'reel', 'reels']);

const SCHEME = 'https://';

const UNSUPPORTED = 'no es una dirección admitida de YouTube, TikTok o Instagram';

function fail<T>(reason: string): ParseResult<T> {
  return { ok: false, reason };
}

/**
 * Common checks for any https address (text, scheme, no port or user, valid URL).
 * Returns the parsed URL with a lower-case hostname.
 */
function parseHttpsUrl(value: unknown): ParseResult<URL> {
  if (typeof value !== 'string') return fail('debe ser una dirección web');
  const text = value.trim();
  if (text === '') return fail('es obligatoria');
  if (text.slice(0, SCHEME.length).toLowerCase() !== SCHEME) return fail('debe empezar por https://');

  // Checked on the text: `new URL` drops the default port (`:443` → '').
  const afterScheme = text.slice(SCHEME.length);
  const authority = afterScheme.slice(0, afterScheme.search(/[/?#\\]|$/));
  if (authority.includes(':') || authority.includes('@')) return fail('no puede llevar puerto ni usuario');

  try {
    return { ok: true, value: new URL(text) };
  } catch {
    return fail('no es una dirección web válida');
  }
}

/** Splits the path into segments, allowing one trailing slash; `null` on an empty segment. */
function pathSegments(pathname: string): { segs: string[]; trailingSlash: boolean } | null {
  const segs = pathname.split('/').slice(1);
  const trailingSlash = segs.length > 1 && segs[segs.length - 1] === '';
  if (trailingSlash) segs.pop();
  if (segs.includes('')) return null;
  return { segs, trailingSlash };
}

function parseYoutube(url: URL, segs: string[], trailingSlash: boolean): ParsedVideo | null {
  const [first, second] = segs;
  if (segs.length === 1 && first === 'watch' && !trailingSlash) {
    const vs = url.searchParams.getAll('v');
    if (vs.length === 1 && YOUTUBE_ID.test(vs[0]!)) {
      return { platform: 'youtube', id: vs[0]!, shape: 'horizontal', kind: 'watch' };
    }
    return null;
  }
  if (segs.length === 2 && first === 'shorts' && YOUTUBE_ID.test(second!)) {
    return { platform: 'youtube', id: second!, shape: 'vertical', kind: 'short' };
  }
  return null;
}

function parseYoutubeShortLink(segs: string[]): ParsedVideo | null {
  const [id] = segs;
  if (segs.length === 1 && YOUTUBE_ID.test(id!)) {
    return { platform: 'youtube', id: id!, shape: 'horizontal', kind: 'watch' };
  }
  return null;
}

function parseTiktok(segs: string[]): ParsedVideo | null {
  const [user, fixed, id] = segs;
  if (segs.length === 3 && TIKTOK_USER.test(user!) && fixed === 'video' && TIKTOK_ID.test(id!)) {
    return { platform: 'tiktok', id: id!, shape: 'vertical', kind: 'tiktok', tiktokUser: user! };
  }
  return null;
}

function parseInstagram(segs: string[]): ParsedVideo | null {
  let rest = segs;
  if (segs.length === 3) {
    if (INSTAGRAM_KINDS.has(segs[0]!)) return null; // e.g. /reel/p/AbC: "reel" is not a user
    rest = segs.slice(1);
  }
  const [kind, id] = rest;
  if (rest.length === 2 && INSTAGRAM_KINDS.has(kind!) && INSTAGRAM_ID.test(id!)) {
    return { platform: 'instagram', id: id!, shape: 'instagram', kind: kind === 'p' ? 'post' : 'reel' };
  }
  return null;
}

/**
 * Parses a creator video address (definición de dirección admitida, RF-2).
 * Surrounding spaces, query parameters (except `v` in `/watch`) and the fragment are ignored;
 * the domain is case-insensitive, the fixed path parts and the id are not.
 */
export function parseVideoUrl(value: unknown): ParseResult<ParsedVideo> {
  const base = parseHttpsUrl(value);
  if (!base.ok) return base;
  const url = base.value;

  const path = pathSegments(url.pathname);
  if (path === null) return fail(UNSUPPORTED);
  const { segs, trailingSlash } = path;

  const host = url.hostname; // already lower case
  let parsed: ParsedVideo | null = null;
  if (YOUTUBE_HOSTS.has(host)) parsed = parseYoutube(url, segs, trailingSlash);
  else if (host === YOUTUBE_SHORT_HOST) parsed = parseYoutubeShortLink(segs);
  else if (TIKTOK_HOSTS.has(host)) parsed = parseTiktok(segs);
  else if (INSTAGRAM_HOSTS.has(host)) parsed = parseInstagram(segs);

  return parsed === null ? fail(UNSUPPORTED) : { ok: true, value: parsed };
}

/** "Mismo vídeo" key (RF-16): platform + id, case-sensitive. */
export function videoKey(video: ParsedVideo): string {
  return `${video.platform}:${video.id}`;
}

const PROFILE_HOSTS: Record<Platform, ReadonlySet<string>> = {
  youtube: YOUTUBE_HOSTS, // never youtu.be
  tiktok: TIKTOK_HOSTS,
  instagram: INSTAGRAM_HOSTS,
};

/**
 * Parses a creator profile link (definición de enlace al perfil, RF-4): https on a domain of
 * the same platform as the video, any path. Returns the trimmed address.
 * An empty profile ("no indicado") is handled by the caller before calling this.
 */
export function parseProfileUrl(value: unknown, platform: Platform): ParseResult<string> {
  const base = parseHttpsUrl(value);
  if (!base.ok) return base;
  if (!PROFILE_HOSTS[platform].has(base.value.hostname)) {
    return fail(`debe ser una dirección https:// de ${PLATFORM_LABELS[platform]}`);
  }
  return { ok: true, value: (value as string).trim() };
}

/** `src` of the official player iframe (plan, sección 5, verified in T1). */
export function embedUrl(video: ParsedVideo): string {
  switch (video.platform) {
    case 'youtube':
      // No autoplay: autoplayed embeds do not count as views for the creator (change after T1).
      return `https://www.youtube-nocookie.com/embed/${video.id}?playsinline=1`;
    case 'tiktok':
      return `https://www.tiktok.com/player/v1/${video.id}?autoplay=1`;
    case 'instagram':
      return `https://www.instagram.com/p/${video.id}/embed/`; // also for reels (plan decision)
  }
}

/** Canonical address of the video on its website, without tracking parameters (RF-11). */
export function watchUrl(video: ParsedVideo): string {
  switch (video.kind) {
    case 'watch':
      return `https://www.youtube.com/watch?v=${video.id}`;
    case 'short':
      return `https://www.youtube.com/shorts/${video.id}`;
    case 'tiktok':
      return `https://www.tiktok.com/${video.tiktokUser}/video/${video.id}`;
    case 'post':
      return `https://www.instagram.com/p/${video.id}/`;
    case 'reel':
      return `https://www.instagram.com/reel/${video.id}/`;
  }
}

/** Credit text (definición de crédito), also the iframe title and button name (RNF-3). */
export function creditText(creator: string, platform: Platform): string {
  return `Vídeo de ${creator} en ${PLATFORM_LABELS[platform]}`;
}
