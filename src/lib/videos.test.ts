import { describe, expect, it } from 'vitest';
import {
  TEST_IG as IG,
  TEST_IG_URL as IG_URL,
  TEST_TT_URL as TT_URL,
  TEST_YT as YT,
  TEST_YT_PROFILE as YT_PROFILE,
  TEST_YT_URL as YT_URL,
} from './test-fixtures';
import { draftVideos, makeVideoSchema, validateVideos, type VideoIssue } from './videos';

// Invented ids with a valid shape: only used in tests, never in src/content/.
const YT2 = 'aBcDeFgHiJk';
const YT3 = 'zYxWvUtSrQp';
const YT4 = 'qQwWeErRtTy';
const YT5 = 'pPoOiIuUyYt';

function video(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { url: YT_URL, creator: 'Ana Cocina', ...overrides };
}

function ytVideo(id: string): Record<string, unknown> {
  return video({ url: `https://www.youtube.com/watch?v=${id}` });
}

function paths(issues: VideoIssue[]): string[] {
  return issues.map((issue) => issue.path.join('.'));
}

function issueAt(issues: VideoIssue[], path: string): VideoIssue {
  const found = issues.find((issue) => issue.path.join('.') === path);
  if (!found) throw new Error(`no issue at ${path}; got: ${paths(issues).join(', ')}`);
  return found;
}

describe('makeVideoSchema', () => {
  it('parses a valid video into its parsed address, creator and profile', () => {
    const result = makeVideoSchema({ unknownKeys: 'reject' }).safeParse(
      video({ creator: '  Ana Cocina  ', profile: `  ${YT_PROFILE}  ` }),
    );
    expect(result.success).toBe(true);
    expect(result.data).toEqual({
      url: { platform: 'youtube', id: YT, shape: 'horizontal', kind: 'watch' },
      creator: 'Ana Cocina',
      profile: YT_PROFILE,
    });
  });

  it('leaves out unknown keys in ignore mode', () => {
    const result = makeVideoSchema({ unknownKeys: 'ignore' }).safeParse(video({ extra: 1 }));
    expect(result.success).toBe(true);
    expect(result.data).not.toHaveProperty('extra');
    expect(result.data).not.toHaveProperty('profile');
  });

  it('rejects unknown keys in reject mode, one issue per key', () => {
    const result = makeVideoSchema({ unknownKeys: 'reject' }).safeParse(video({ creador: 'x', perfil: 'y' }));
    expect(result.success).toBe(false);
    expect(result.error!.issues.map((issue) => [issue.path.join('.'), issue.message])).toEqual([
      ['creador', 'clave desconocida "creador"'],
      ['perfil', 'clave desconocida "perfil"'],
    ]);
  });
});

describe('validateVideos (published dish)', () => {
  it('treats absent, null and an empty list as no videos (RF-1)', () => {
    for (const raw of [undefined, null, []]) {
      expect(validateVideos(raw)).toEqual({ videos: [], issues: [] });
    }
  });

  it('accepts up to 3 valid videos, one of each platform, in the written order', () => {
    const { videos, issues } = validateVideos([
      video({ profile: YT_PROFILE }),
      video({ url: TT_URL, creator: 'Bea' }),
      video({ url: IG_URL, creator: 'Carla', profile: '   ' }),
    ]);
    expect(issues).toEqual([]);
    expect(videos.map((v) => [v.url.platform, v.creator, v.profile])).toEqual([
      ['youtube', 'Ana Cocina', YT_PROFILE],
      ['tiktok', 'Bea', undefined],
      ['instagram', 'Carla', undefined],
    ]);
    expect(videos[2]).not.toHaveProperty('profile');
  });

  it('rejects a text instead of a list (RF-15)', () => {
    expect(validateVideos('https://youtu.be/TestVideo01')).toEqual({
      videos: [],
      issues: [{ path: ['videos'], message: 'debe ser una lista de vídeos' }],
    });
  });

  it('rejects an object instead of a list (RF-15)', () => {
    const { issues } = validateVideos(video());
    expect(paths(issues)).toEqual(['videos']);
  });

  it('with 4 videos and one invalid, reports both errors (RF-15, RF-17)', () => {
    const { videos, issues } = validateVideos([ytVideo(YT), ytVideo(YT2), ytVideo(YT3), video({ url: 'https://vimeo.com/1' })]);
    expect(videos).toEqual([]);
    expect(issues).toHaveLength(2);
    expect(issueAt(issues, 'videos').message).toBe('puede tener como máximo 3 vídeos (tiene 4)');
    expect(issueAt(issues, 'videos.3.url').message).toBe(
      'no es una dirección admitida de YouTube, TikTok o Instagram',
    );
  });

  it('with more than 3 videos and repeated ones, reports every error together (RF-17)', () => {
    const { issues } = validateVideos([ytVideo(YT), ytVideo(YT), ytVideo(YT2), ytVideo(YT3), video({ creator: '' })]);
    expect(paths(issues).sort()).toEqual(['videos', 'videos.1.url', 'videos.4.creator', 'videos.4.url'].sort());
  });

  it('rejects a missing, empty or whitespace-only address (RF-14)', () => {
    for (const url of [undefined, null, '', '   ']) {
      const raw = url === undefined ? [{ creator: 'Ana' }] : [video({ url })];
      const { issues } = validateVideos(raw);
      expect(issues).toEqual([{ path: ['videos', 0, 'url'], message: 'es obligatoria' }]);
    }
  });

  it('rejects an address that is not admitted, with its reason (RF-2, RF-14)', () => {
    expect(validateVideos([video(), video({ url: `http://youtu.be/${YT2}` })]).issues).toEqual([
      { path: ['videos', 1, 'url'], message: 'debe empezar por https://' },
    ]);
    expect(validateVideos([video({ url: 42 })]).issues).toEqual([
      { path: ['videos', 0, 'url'], message: 'debe ser una dirección web' },
    ]);
  });

  it('rejects a missing, empty, whitespace-only or numeric creator (RF-3)', () => {
    for (const creator of [undefined, '', '   ']) {
      const raw = creator === undefined ? [{ url: YT_URL }] : [video({ creator })];
      const { issues } = validateVideos(raw);
      expect(issues).toEqual([{ path: ['videos', 0, 'creator'], message: 'es obligatorio y no puede estar vacío' }]);
    }
    expect(validateVideos([video({ creator: 42 })]).issues).toEqual([
      { path: ['videos', 0, 'creator'], message: 'debe ser un texto' },
    ]);
  });

  it('treats an empty, whitespace-only or null profile as not given (RF-4)', () => {
    for (const profile of ['', '   ', null]) {
      const { videos, issues } = validateVideos([video({ profile })]);
      expect(issues).toEqual([]);
      expect(videos[0]).not.toHaveProperty('profile');
    }
  });

  it('rejects an invalid profile: http, other website, other platform or youtu.be (RF-4)', () => {
    for (const profile of [
      'http://www.youtube.com/@anacocina',
      'https://example.com/ana',
      'https://www.instagram.com/ana',
      'https://youtu.be/ana',
    ]) {
      const { issues } = validateVideos([video({ profile })]);
      expect(paths(issues)).toEqual(['videos.0.profile']);
    }
    expect(validateVideos([video({ profile: 'https://www.instagram.com/ana' })]).issues[0]!.message).toBe(
      'debe ser una dirección https:// de YouTube',
    );
  });

  it('accepts a profile with any path of the same platform', () => {
    const { issues } = validateVideos([video({ profile: 'https://www.youtube.com/@canal/videos' })]);
    expect(issues).toEqual([]);
  });

  it('rejects an unknown key naming it (RF-14)', () => {
    expect(validateVideos([video(), video({ url: TT_URL, creador: 'Ana' })]).issues).toEqual([
      { path: ['videos', 1, 'creador'], message: 'clave desconocida "creador"' },
    ]);
  });

  it('rejects a video written as a text (RF-14)', () => {
    expect(validateVideos([YT_URL]).issues).toEqual([
      { path: ['videos', 0], message: 'debe ser un vídeo con dirección y nombre del creador' },
    ]);
  });

  it('reports every error of a video at once', () => {
    const { issues } = validateVideos([{ url: 'https://vimeo.com/1', creator: 3, otra: true }]);
    expect(paths(issues).sort()).toEqual(['videos.0.creator', 'videos.0.otra', 'videos.0.url']);
  });

  it('a repeated video in positions 1 and 2 gives one error on video 2 citing both (RF-16)', () => {
    const { videos, issues } = validateVideos([video(), video({ url: `https://youtu.be/${YT}`, creator: 'Bea' })]);
    expect(videos).toEqual([]);
    expect(issues).toEqual([
      { path: ['videos', 1, 'url'], message: 'el mismo vídeo aparece en las posiciones 1 y 2' },
    ]);
  });

  it('the same video in positions 1, 2 and 3 gives two errors citing all positions (RF-16)', () => {
    const { issues } = validateVideos([
      video(),
      video({ url: `https://youtu.be/${YT}` }),
      video({ url: `https://www.youtube.com/shorts/${YT}` }),
    ]);
    expect(issues).toEqual([
      { path: ['videos', 1, 'url'], message: 'el mismo vídeo aparece en las posiciones 1, 2 y 3' },
      { path: ['videos', 2, 'url'], message: 'el mismo vídeo aparece en las posiciones 1, 2 y 3' },
    ]);
  });

  it('an Instagram post and a reel of a user with the same id are the same video (RF-16)', () => {
    const { issues } = validateVideos([
      video({ url: `https://www.instagram.com/p/${IG}` }),
      video({ url: `https://www.instagram.com/ana/reel/${IG}/` }),
    ]);
    expect(paths(issues)).toEqual(['videos.1.url']);
  });

  it('ids that differ only in case are different videos', () => {
    const { issues } = validateVideos([
      video({ url: 'https://www.instagram.com/p/AbC/' }),
      video({ url: 'https://www.instagram.com/p/abc/' }),
    ]);
    expect(issues).toEqual([]);
  });

  it('a repeated video with an empty creator gives both errors (RF-16, RF-17)', () => {
    const { issues } = validateVideos([video(), video({ creator: '' })]);
    expect(issues).toEqual([
      { path: ['videos', 1, 'creator'], message: 'es obligatorio y no puede estar vacío' },
      { path: ['videos', 1, 'url'], message: 'el mismo vídeo aparece en las posiciones 1 y 2' },
    ]);
  });

  it('a repeated video with an invalid first appearance still counts as repeated', () => {
    const { issues } = validateVideos([video({ creator: 7, profile: 'http://x' }), video()]);
    expect(paths(issues)).toEqual(['videos.0.creator', 'videos.0.profile', 'videos.1.url']);
  });
});

describe('draftVideos (draft dish)', () => {
  it('returns no videos for absent, null, empty or non-list values (RF-1, RF-18)', () => {
    for (const raw of [undefined, null, [], 'https://youtu.be/TestVideo01', video(), 3]) {
      expect(draftVideos(raw)).toEqual([]);
    }
  });

  it('shows the valid videos and ignores the invalid ones (RF-18)', () => {
    const videos = draftVideos([
      video({ url: 'https://vimeo.com/1' }),
      video({ url: TT_URL, creator: 'Bea' }),
      video({ creator: '  ' }),
      YT_URL,
      { url: IG_URL, creator: 42 },
    ]);
    expect(videos.map((v) => [v.url.platform, v.creator])).toEqual([['tiktok', 'Bea']]);
  });

  it('ignores unknown keys (RF-18)', () => {
    const videos = draftVideos([video({ creador: 'x' })]);
    expect(videos).toHaveLength(1);
    expect(videos[0]).not.toHaveProperty('creador');
  });

  it('shows a repeated video once (RF-18)', () => {
    const videos = draftVideos([video(), video({ url: `https://youtu.be/${YT}`, creator: 'Bea' })]);
    expect(videos.map((v) => v.creator)).toEqual(['Ana Cocina']);
  });

  it('shows the first valid appearance of a repeated video (RF-18)', () => {
    const videos = draftVideos([video({ creator: '' }), video({ creator: 'Bea' }), video({ creator: 'Carla' })]);
    expect(videos.map((v) => v.creator)).toEqual(['Bea']);
  });

  it('shows a video with an invalid profile without the profile (RF-18)', () => {
    const videos = draftVideos([video({ profile: 'http://www.youtube.com/@anacocina', extra: 1 })]);
    expect(videos).toHaveLength(1);
    expect(videos[0]).toEqual({
      url: { platform: 'youtube', id: YT, shape: 'horizontal', kind: 'watch' },
      creator: 'Ana Cocina',
    });
  });

  it('keeps a valid profile', () => {
    expect(draftVideos([video({ profile: YT_PROFILE })])[0]!.profile).toBe(YT_PROFILE);
  });

  it('with 5 valid different videos shows the first 3, in the written order (RF-19)', () => {
    const videos = draftVideos([ytVideo(YT), ytVideo(YT2), ytVideo(YT3), ytVideo(YT4), ytVideo(YT5)]);
    expect(videos.map((v) => v.url.id)).toEqual([YT, YT2, YT3]);
  });

  it('counts only valid different videos towards the 3 (RF-19)', () => {
    const videos = draftVideos([ytVideo(YT), ytVideo(YT), video({ creator: '' }), ytVideo(YT2), ytVideo(YT3), ytVideo(YT4)]);
    expect(videos.map((v) => v.url.id)).toEqual([YT, YT2, YT3]);
  });

  it('a draft that is fine as a draft gives errors once published (RF-20)', () => {
    const raw = [video({ url: 'https://vimeo.com/1' }), video({ profile: 'http://x' })];
    expect(draftVideos(raw)).toHaveLength(1);
    expect(paths(validateVideos(raw).issues)).toEqual(['videos.0.url', 'videos.1.profile']);
  });
});
