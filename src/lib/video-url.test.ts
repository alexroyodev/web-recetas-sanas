import { describe, expect, it } from 'vitest';
import {
  PLATFORM_LABELS,
  creditText,
  embedUrl,
  parseProfileUrl,
  parseVideoUrl,
  videoKey,
  watchUrl,
  type ParsedVideo,
  type Platform,
} from './video-url';

// Invented ids with a valid shape: only used in tests, never in src/content/.
const YT = 'TestVideo01';
const YT2 = 'aBcDeFgHiJk';
const TT = '7234567890123456789';
const IG = 'AbC_1-x';

function ok(value: unknown): ParsedVideo {
  const result = parseVideoUrl(value);
  if (!result.ok) throw new Error(`expected a valid address, got: ${result.reason}`);
  return result.value;
}

function reason(value: unknown): string {
  const result = parseVideoUrl(value);
  if (result.ok) throw new Error(`expected an invalid address: ${String(value)}`);
  return result.reason;
}

describe('PLATFORM_LABELS (definición de plataforma admitida)', () => {
  it('names each platform as shown in the interface', () => {
    expect(PLATFORM_LABELS).toEqual({ youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram' });
  });
});

describe('parseVideoUrl: YouTube admitidas (RF-2)', () => {
  it('accepts watch?v= with extra parameters after', () => {
    expect(ok(`https://www.youtube.com/watch?v=${YT}&t=30s`)).toEqual({
      platform: 'youtube',
      id: YT,
      shape: 'horizontal',
      kind: 'watch',
    });
  });

  it('accepts v in another position among the parameters', () => {
    expect(ok(`https://www.youtube.com/watch?feature=share&v=${YT}`).id).toBe(YT);
  });

  it('accepts youtu.be with ?si=', () => {
    expect(ok(`https://youtu.be/${YT}?si=abc`)).toEqual({
      platform: 'youtube',
      id: YT,
      shape: 'horizontal',
      kind: 'watch',
    });
  });

  it('accepts m.youtube.com/shorts/<id>/ with a trailing slash', () => {
    expect(ok(`https://m.youtube.com/shorts/${YT}/`)).toEqual({
      platform: 'youtube',
      id: YT,
      shape: 'vertical',
      kind: 'short',
    });
  });

  it('ignores surrounding spaces and upper case in the domain', () => {
    expect(ok(`  https://WWW.YouTube.com/watch?v=${YT}  `).id).toBe(YT);
    expect(ok(`https://www.YOUTUBE.com/watch?v=${YT}`).id).toBe(YT);
    expect(ok(` \t https://youtube.com/watch?v=${YT}\n`).id).toBe(YT);
  });

  it('accepts the bare domain without www.', () => {
    expect(ok(`https://youtube.com/shorts/${YT}`).kind).toBe('short');
  });

  it('accepts a youtu.be trailing slash', () => {
    expect(ok(`https://youtu.be/${YT}/`).id).toBe(YT);
  });

  it('ignores the fragment', () => {
    expect(ok(`https://youtu.be/${YT}#t=10`).id).toBe(YT);
    expect(ok(`https://www.youtube.com/watch?v=${YT}#comentarios`).id).toBe(YT);
  });

  it('accepts ids with - and _', () => {
    expect(ok('https://youtu.be/a-b_c-d_e-f').id).toBe('a-b_c-d_e-f');
  });

  it('accepts an upper-case scheme', () => {
    expect(ok(`HTTPS://www.youtube.com/watch?v=${YT}`).id).toBe(YT);
  });
});

describe('parseVideoUrl: YouTube no válidas (RF-2)', () => {
  it('rejects an id of 3 characters', () => {
    expect(reason('https://www.youtube.com/watch?v=abc')).toMatch(/no es una dirección admitida/);
  });

  it('rejects an id of 12 characters or with other characters', () => {
    reason(`https://www.youtube.com/watch?v=${YT}x`);
    reason('https://youtu.be/dQw4w9WgXc!');
    reason('https://youtu.be/dQw4w9WgXcñ');
  });

  it('rejects watch without v', () => {
    reason('https://www.youtube.com/watch');
    reason('https://www.youtube.com/watch?feature=share');
  });

  it('rejects an empty v', () => {
    reason('https://www.youtube.com/watch?v=');
  });

  it('rejects a repeated v, even with the same value', () => {
    reason(`https://www.youtube.com/watch?v=${YT}&v=${YT2}`);
    reason(`https://www.youtube.com/watch?v=${YT}&v=${YT}`);
  });

  it('rejects /watch/ with a slash', () => {
    reason(`https://www.youtube.com/watch/?v=${YT}`);
  });

  it('rejects http://', () => {
    expect(reason(`http://youtube.com/watch?v=${YT}`)).toBe('debe empezar por https://');
  });

  it('rejects an address without scheme', () => {
    expect(reason(`www.youtube.com/watch?v=${YT}`)).toBe('debe empezar por https://');
  });

  it('rejects a port, even the default :443', () => {
    expect(reason(`https://youtube.com:443/watch?v=${YT}`)).toBe('no puede llevar puerto ni usuario');
    reason(`https://youtube.com:8443/watch?v=${YT}`);
    reason(`https://youtu.be:443/${YT}`);
  });

  it('rejects a user before the domain', () => {
    expect(reason(`https://x@youtube.com/watch?v=${YT}`)).toBe('no puede llevar puerto ni usuario');
    reason(`https://x:y@youtube.com/watch?v=${YT}`);
  });

  it('rejects embed/, live/ and playlists', () => {
    reason(`https://www.youtube.com/embed/${YT}`);
    reason(`https://www.youtube.com/live/${YT}`);
    reason('https://www.youtube.com/playlist?list=PL1234567890');
  });

  it('rejects music.youtube.com and other subdomains', () => {
    reason(`https://music.youtube.com/watch?v=${YT}`);
    reason(`https://www.m.youtube.com/watch?v=${YT}`);
    reason(`https://youtube.com.evil.com/watch?v=${YT}`);
    reason(`https://notyoutube.com/watch?v=${YT}`);
  });

  it('rejects /shorts/<id>/extra', () => {
    reason(`https://www.youtube.com/shorts/${YT}/extra`);
  });

  it('rejects /shorts/<id> with two trailing slashes or an empty segment', () => {
    reason(`https://www.youtube.com/shorts/${YT}//`);
    reason(`https://www.youtube.com/shorts//${YT}`);
  });

  it('rejects www.youtu.be and m.youtu.be', () => {
    reason(`https://www.youtu.be/${YT}`);
    reason(`https://m.youtu.be/${YT}`);
  });

  it('rejects youtu.be without id or with an extra segment', () => {
    reason('https://youtu.be/');
    reason(`https://youtu.be/${YT}/extra`);
  });

  it('rejects fixed path parts not in lower case', () => {
    reason(`https://www.youtube.com/Watch?v=${YT}`);
    reason(`https://www.youtube.com/SHORTS/${YT}`);
  });

  it('rejects watch addresses on youtu.be and short addresses on youtu.be', () => {
    reason(`https://youtu.be/watch?v=${YT}`);
    reason(`https://youtu.be/shorts/${YT}`);
  });
});

describe('parseVideoUrl: TikTok (RF-2)', () => {
  it('accepts /@usuario/video/<id>', () => {
    expect(ok(`https://www.tiktok.com/@usuario/video/${TT}`)).toEqual({
      platform: 'tiktok',
      id: TT,
      shape: 'vertical',
      kind: 'tiktok',
      tiktokUser: '@usuario',
    });
  });

  it('accepts the bare and m. domains, parameters and a trailing slash', () => {
    expect(ok(`https://tiktok.com/@a.b_c/video/${TT}/?is_from_webapp=1#x`).tiktokUser).toBe('@a.b_c');
    expect(ok(`https://m.TikTok.com/@usuario/video/${TT}`).id).toBe(TT);
  });

  it('rejects vm.tiktok.com short links', () => {
    reason('https://vm.tiktok.com/ZM123/');
  });

  it('rejects /photo/', () => {
    reason(`https://www.tiktok.com/@usuario/photo/${TT}`);
  });

  it('rejects an id with letters', () => {
    reason('https://www.tiktok.com/@usuario/video/72345abc');
  });

  it('rejects an empty user or a user without @', () => {
    reason('https://www.tiktok.com/@/video/123');
    reason('https://www.tiktok.com/usuario/video/123');
    reason('https://www.tiktok.com/video/123');
  });

  it('rejects /Video/ and an extra segment after the id', () => {
    reason(`https://www.tiktok.com/@usuario/Video/${TT}`);
    reason(`https://www.tiktok.com/@usuario/video/${TT}/extra`);
  });
});

describe('parseVideoUrl: Instagram (RF-2)', () => {
  it.each([
    [`https://www.instagram.com/p/${IG}/`, 'post'],
    [`https://www.instagram.com/reel/${IG}`, 'reel'],
    [`https://www.instagram.com/reels/${IG}`, 'reel'],
    [`https://www.instagram.com/usuario/p/${IG}`, 'post'],
    [`https://www.instagram.com/usuario/reel/${IG}`, 'reel'],
    [`https://www.instagram.com/usuario/reels/${IG}`, 'reel'],
  ])('accepts %s', (url, kind) => {
    expect(ok(url)).toEqual({ platform: 'instagram', id: IG, shape: 'instagram', kind });
  });

  it('accepts the bare and m. domains, ?igsh= and a fragment', () => {
    expect(ok(`https://instagram.com/reel/${IG}/?igsh=abc`).id).toBe(IG);
    expect(ok(`https://m.instagram.com/p/${IG}`).id).toBe(IG);
    expect(ok('https://www.instagram.com/p/AbC/#comentario').id).toBe('AbC');
  });

  it('rejects /tv/', () => {
    reason(`https://www.instagram.com/tv/${IG}`);
  });

  it('rejects /reel/p/AbC (the user segment is "reel")', () => {
    reason('https://www.instagram.com/reel/p/AbC');
    reason('https://www.instagram.com/p/reel/AbC');
    reason('https://www.instagram.com/reels/reels/AbC');
  });

  it('rejects /p/<id>/embed/', () => {
    reason('https://www.instagram.com/p/AbC/embed/');
  });

  it('rejects a missing id, a profile page and other characters in the id', () => {
    reason('https://www.instagram.com/p/');
    reason('https://www.instagram.com/usuario/');
    reason('https://www.instagram.com/p/AbC.x');
  });

  it('rejects /P/ and /Reel/', () => {
    reason(`https://www.instagram.com/P/${IG}`);
    reason(`https://www.instagram.com/Reel/${IG}`);
  });
});

describe('parseVideoUrl: otros valores (RF-2, RF-14)', () => {
  it('rejects Vimeo and any other site', () => {
    reason('https://vimeo.com/123456789');
    reason(`https://example.com/watch?v=${YT}`);
  });

  it('rejects text that is not an address', () => {
    expect(reason('mi vídeo favorito')).toBe('debe empezar por https://');
    expect(reason('https://')).toBe('no es una dirección web válida');
  });

  it('rejects an empty or whitespace-only address', () => {
    expect(reason('')).toBe('es obligatoria');
    expect(reason('   ')).toBe('es obligatoria');
  });

  it('rejects values that are not text', () => {
    expect(reason(42)).toBe('debe ser una dirección web');
    expect(reason(undefined)).toBe('debe ser una dirección web');
    expect(reason(null)).toBe('debe ser una dirección web');
    expect(reason({ url: `https://youtu.be/${YT}` })).toBe('debe ser una dirección web');
  });
});

describe('videoKey (RF-16)', () => {
  it('is the same across the YouTube forms of a video', () => {
    const keys = [
      `https://www.youtube.com/watch?v=${YT}`,
      `https://youtu.be/${YT}`,
      `https://m.youtube.com/shorts/${YT}/`,
    ].map((url) => videoKey(ok(url)));
    expect(new Set(keys).size).toBe(1);
    expect(keys[0]).toBe(`youtube:${YT}`);
  });

  it('is the same across the Instagram forms of a video', () => {
    const keys = [
      `https://www.instagram.com/p/${IG}`,
      `https://www.instagram.com/reel/${IG}`,
      `https://www.instagram.com/usuario/reel/${IG}`,
    ].map((url) => videoKey(ok(url)));
    expect(new Set(keys).size).toBe(1);
  });

  it('distinguishes upper and lower case in the id', () => {
    expect(videoKey(ok('https://www.instagram.com/p/AbC'))).not.toBe(
      videoKey(ok('https://www.instagram.com/p/abc')),
    );
  });

  it('distinguishes platforms with the same id', () => {
    expect(videoKey(ok('https://www.tiktok.com/@a/video/12345678901'))).not.toBe(
      videoKey(ok('https://www.instagram.com/p/12345678901')),
    );
  });
});

function profileOk(value: unknown, platform: Platform): string {
  const result = parseProfileUrl(value, platform);
  if (!result.ok) throw new Error(`expected a valid profile, got: ${result.reason}`);
  return result.value;
}

function profileReason(value: unknown, platform: Platform): string {
  const result = parseProfileUrl(value, platform);
  if (result.ok) throw new Error(`expected an invalid profile: ${String(value)}`);
  return result.reason;
}

describe('parseProfileUrl: válidos (RF-4)', () => {
  it('accepts any path inside the YouTube domain', () => {
    expect(profileOk('https://www.youtube.com/@canal/videos', 'youtube')).toBe(
      'https://www.youtube.com/@canal/videos',
    );
  });

  it('accepts youtube.com without www. and with m.', () => {
    expect(profileOk('https://youtube.com/@canal', 'youtube')).toBe('https://youtube.com/@canal');
    expect(profileOk('https://m.youtube.com/channel/UC123', 'youtube')).toBe(
      'https://m.youtube.com/channel/UC123',
    );
  });

  it('accepts the bare domain and a query or fragment', () => {
    expect(profileOk('https://www.tiktok.com', 'tiktok')).toBe('https://www.tiktok.com');
    expect(profileOk('https://www.tiktok.com/@usuario?lang=es#top', 'tiktok')).toBe(
      'https://www.tiktok.com/@usuario?lang=es#top',
    );
  });

  it('accepts TikTok and Instagram profiles with www., m. or neither', () => {
    expect(profileOk('https://tiktok.com/@usuario', 'tiktok')).toBe('https://tiktok.com/@usuario');
    expect(profileOk('https://m.tiktok.com/@usuario', 'tiktok')).toBe('https://m.tiktok.com/@usuario');
    expect(profileOk('https://www.instagram.com/usuario/', 'instagram')).toBe(
      'https://www.instagram.com/usuario/',
    );
    expect(profileOk('https://instagram.com/usuario', 'instagram')).toBe('https://instagram.com/usuario');
    expect(profileOk('https://m.instagram.com/usuario', 'instagram')).toBe('https://m.instagram.com/usuario');
  });

  it('trims spaces and ignores upper case in the domain', () => {
    expect(profileOk('  https://WWW.YouTube.com/@Canal  ', 'youtube')).toBe('https://WWW.YouTube.com/@Canal');
  });
});

describe('parseProfileUrl: no válidos (RF-4, RF-14)', () => {
  it('rejects http://', () => {
    expect(profileReason('http://www.youtube.com/@canal', 'youtube')).toBe('debe empezar por https://');
  });

  it('rejects another website', () => {
    expect(profileReason('https://vimeo.com/canal', 'youtube')).toBe('debe ser una dirección https:// de YouTube');
  });

  it('rejects domains that only look like the platform', () => {
    expect(profileReason('https://notyoutube.com/@canal', 'youtube')).toBe(
      'debe ser una dirección https:// de YouTube',
    );
    expect(profileReason('https://music.youtube.com/@canal', 'youtube')).toBe(
      'debe ser una dirección https:// de YouTube',
    );
  });

  it('rejects a profile of another platform', () => {
    expect(profileReason('https://www.instagram.com/usuario', 'youtube')).toBe(
      'debe ser una dirección https:// de YouTube',
    );
    expect(profileReason('https://www.youtube.com/@canal', 'tiktok')).toBe(
      'debe ser una dirección https:// de TikTok',
    );
    expect(profileReason('https://www.tiktok.com/@usuario', 'instagram')).toBe(
      'debe ser una dirección https:// de Instagram',
    );
  });

  it('rejects youtu.be as a profile', () => {
    expect(profileReason('https://youtu.be/canal', 'youtube')).toBe('debe ser una dirección https:// de YouTube');
  });

  it('rejects a port or a user', () => {
    expect(profileReason('https://www.youtube.com:443/@canal', 'youtube')).toBe('no puede llevar puerto ni usuario');
    expect(profileReason('https://x@www.youtube.com/@canal', 'youtube')).toBe('no puede llevar puerto ni usuario');
  });

  it('rejects something that is not text', () => {
    expect(profileReason(42, 'youtube')).toBe('debe ser una dirección web');
  });
});

describe('embedUrl (sección 5 del plan, verificado en T1)', () => {
  it('uses youtube-nocookie with playsinline and without autoplay for watch addresses', () => {
    const expected = `https://www.youtube-nocookie.com/embed/${YT}?playsinline=1`;
    expect(embedUrl(ok(`https://www.youtube.com/watch?v=${YT}&t=30s`))).toBe(expected);
    expect(embedUrl(ok(`https://youtu.be/${YT}?si=abc`))).toBe(expected);
  });

  it('uses the same player for Shorts', () => {
    expect(embedUrl(ok(`https://www.youtube.com/shorts/${YT2}`))).toBe(
      `https://www.youtube-nocookie.com/embed/${YT2}?playsinline=1`,
    );
  });

  it('uses the TikTok embed player with autoplay', () => {
    expect(embedUrl(ok(`https://www.tiktok.com/@usuario/video/${TT}?is_from_webapp=1`))).toBe(
      `https://www.tiktok.com/player/v1/${TT}?autoplay=1`,
    );
  });

  it('uses /p/<id>/embed/ for Instagram posts and reels', () => {
    const expected = `https://www.instagram.com/p/${IG}/embed/`;
    expect(embedUrl(ok(`https://www.instagram.com/p/${IG}/?igsh=xyz`))).toBe(expected);
    expect(embedUrl(ok(`https://www.instagram.com/reel/${IG}`))).toBe(expected);
    expect(embedUrl(ok(`https://www.instagram.com/usuario/reels/${IG}/`))).toBe(expected);
  });
});

describe('watchUrl: forma canónica sin parámetros de seguimiento (RF-11)', () => {
  it('gives watch?v= for YouTube watch and youtu.be addresses', () => {
    expect(watchUrl(ok(`https://m.youtube.com/watch?feature=share&v=${YT}&t=30s`))).toBe(
      `https://www.youtube.com/watch?v=${YT}`,
    );
    expect(watchUrl(ok(`https://youtu.be/${YT}?si=abc`))).toBe(`https://www.youtube.com/watch?v=${YT}`);
  });

  it('gives /shorts/<id> for a Short', () => {
    expect(watchUrl(ok(`https://m.youtube.com/shorts/${YT}/?si=abc`))).toBe(`https://www.youtube.com/shorts/${YT}`);
  });

  it('gives /@user/video/<id> for TikTok', () => {
    expect(watchUrl(ok(`https://m.tiktok.com/@usuario/video/${TT}?is_from_webapp=1&sender_device=pc`))).toBe(
      `https://www.tiktok.com/@usuario/video/${TT}`,
    );
  });

  it('gives /p/<id>/ for an Instagram post', () => {
    expect(watchUrl(ok(`https://instagram.com/usuario/p/${IG}?igsh=xyz#c`))).toBe(
      `https://www.instagram.com/p/${IG}/`,
    );
  });

  it('gives /reel/<id>/ for an Instagram reel, also from /reels/', () => {
    expect(watchUrl(ok(`https://www.instagram.com/reels/${IG}/?igsh=xyz`))).toBe(
      `https://www.instagram.com/reel/${IG}/`,
    );
    expect(watchUrl(ok(`https://www.instagram.com/reel/${IG}`))).toBe(`https://www.instagram.com/reel/${IG}/`);
  });
});

describe('creditText (definición de crédito, RNF-3)', () => {
  it('names the creator and the platform', () => {
    expect(creditText('Ana Cocina', 'youtube')).toBe('Vídeo de Ana Cocina en YouTube');
    expect(creditText('Chef Leo', 'tiktok')).toBe('Vídeo de Chef Leo en TikTok');
    expect(creditText('cocina_sana', 'instagram')).toBe('Vídeo de cocina_sana en Instagram');
  });
});
