import { describe, expect, it } from 'vitest';
import {
  TEST_IG_URL,
  TEST_TT_URL,
  TEST_VIMEO_URL,
  TEST_YT_PROFILE,
  TEST_YT_URL,
} from './test-fixtures';
import {
  MAX_RECIPE_DESCRIPTION,
  MAX_RECIPE_INGREDIENTS,
  MAX_RECIPE_MINUTES,
  MAX_RECIPE_NAME,
  MAX_RECIPE_STEPS,
  formatRecipeDraftYaml,
  validateRecipeSubmissionInput,
  type RecipeSubmissionError,
  type RecipeSubmissionRecord,
} from './recipe-submissions';

const TT_PROFILE = 'https://www.tiktok.com/@anacocina';
const GENERIC_PROFILE = 'https://anacocina.example.com/recetas';

function validRecipeInput(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    name: 'Pollo al limón con arroz',
    description: 'Pechuga jugosa con salsa cítrica ligera y arroz basmati.',
    tags: ['bowls', 'comida-rapida'],
    servings: 2,
    totalMinutes: 25,
    difficulty: 'fácil',
    ingredientsText: '300 g pechuga de pollo\n120 g arroz basmati\n1 limón',
    stepsText: '1. Cuece el arroz.\n2. Marca el pollo a la plancha.\n3. Añade el zumo de limón.',
    videoUrl: TEST_YT_URL,
    creator: 'Ana Cocina',
    profile: TEST_YT_PROFILE,
    email: 'creadora@ejemplo.com',
    marketingConsent: false,
    ...overrides,
  };
}

function errorFields(errors: RecipeSubmissionError[]): string[] {
  return errors.map((e) => e.field);
}

function errorFor(errors: RecipeSubmissionError[], field: string): RecipeSubmissionError {
  const found = errors.find((e) => e.field === field);
  if (!found) {
    throw new Error(`no error for field "${field}"; got: ${errorFields(errors).join(', ')}`);
  }
  return found;
}

describe('validateRecipeSubmissionInput', () => {
  it('accepts a complete valid submission and trims surrounding spaces', () => {
    const result = validateRecipeSubmissionInput(
      validRecipeInput({
        name: '  Pollo al limón con arroz  ',
        description: '  Pechuga jugosa con salsa cítrica ligera.  ',
        tags: ['bowls', 'comida-rapida', 'bowls'],
        servings: ' 2 ',
        totalMinutes: ' 25 ',
        difficulty: ' fácil ',
        ingredientsText: '  300 g pechuga de pollo\n120 g arroz basmati  ',
        stepsText: '  1. Cuece el arroz.\n2. Marca el pollo.  ',
        videoUrl: `  ${TEST_YT_URL}  `,
        creator: '  Ana Cocina  ',
        profile: `  ${TEST_YT_PROFILE}  `,
        email: '  creadora@ejemplo.com  ',
        marketingConsent: true,
      }),
    );

    expect(result).toEqual({
      ok: true,
      value: {
        name: 'Pollo al limón con arroz',
        description: 'Pechuga jugosa con salsa cítrica ligera.',
        tags: ['bowls', 'comida-rapida'],
        servings: 2,
        totalMinutes: 25,
        difficulty: 'fácil',
        ingredientsText: '300 g pechuga de pollo\n120 g arroz basmati',
        stepsText: '1. Cuece el arroz.\n2. Marca el pollo.',
        videoUrl: TEST_YT_URL,
        creator: 'Ana Cocina',
        profile: TEST_YT_PROFILE,
        email: 'creadora@ejemplo.com',
        marketingConsent: true,
      },
    });
  });

  it('accepts minimal submission without optional fields and defaults marketingConsent to false', () => {
    const result = validateRecipeSubmissionInput({
      name: 'Tortilla de claras',
      servings: 1,
      totalMinutes: 10,
      difficulty: 'fácil',
      ingredientsText: '200 g claras de huevo',
      stepsText: 'Cuaja las claras en sartén antiadherente.',
      creator: 'Carlos Fit',
      email: 'carlos@ejemplo.com',
    });

    expect(result).toEqual({
      ok: true,
      value: {
        name: 'Tortilla de claras',
        tags: [],
        servings: 1,
        totalMinutes: 10,
        difficulty: 'fácil',
        ingredientsText: '200 g claras de huevo',
        stepsText: 'Cuaja las claras en sartén antiadherente.',
        creator: 'Carlos Fit',
        email: 'carlos@ejemplo.com',
        marketingConsent: false,
      },
    });
  });

  it('treats blank optional strings as omitted', () => {
    const result = validateRecipeSubmissionInput(
      validRecipeInput({
        description: '   ',
        videoUrl: '   ',
        profile: '   ',
        tags: undefined,
      }),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.description).toBeUndefined();
    expect(result.value.videoUrl).toBeUndefined();
    expect(result.value.profile).toBeUndefined();
    expect(result.value.tags).toEqual([]);
  });

  it('allows any valid https:// profile URL when videoUrl is omitted', () => {
    const result = validateRecipeSubmissionInput(
      validRecipeInput({
        videoUrl: '',
        profile: GENERIC_PROFILE,
      }),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.videoUrl).toBeUndefined();
    expect(result.value.profile).toBe(GENERIC_PROFILE);
  });

  it('rejects non-https or malformed profile URL when videoUrl is omitted', () => {
    const httpResult = validateRecipeSubmissionInput(
      validRecipeInput({
        videoUrl: undefined,
        profile: 'http://anacocina.example.com',
      }),
    );
    expect(httpResult.ok).toBe(false);
    if (!httpResult.ok) {
      expect(errorFor(httpResult.errors, 'profile').message).toMatch(/https:\/\//);
    }

    const portResult = validateRecipeSubmissionInput(
      validRecipeInput({
        videoUrl: undefined,
        profile: 'https://anacocina.example.com:8443/recetas',
      }),
    );
    expect(portResult.ok).toBe(false);
    if (!portResult.ok) {
      expect(errorFor(portResult.errors, 'profile').message).toMatch(/puerto|usuario/i);
    }
  });

  it('enforces matching platform on profile when videoUrl is provided', () => {
    const okTikTok = validateRecipeSubmissionInput(
      validRecipeInput({
        videoUrl: TEST_TT_URL,
        profile: TT_PROFILE,
      }),
    );
    expect(okTikTok.ok).toBe(true);

    const mismatch = validateRecipeSubmissionInput(
      validRecipeInput({
        videoUrl: TEST_IG_URL,
        profile: TEST_YT_PROFILE,
      }),
    );
    expect(mismatch.ok).toBe(false);
    if (!mismatch.ok) {
      expect(errorFor(mismatch.errors, 'profile').message).toMatch(/Instagram/);
    }
  });

  it('rejects unsupported video URLs', () => {
    const result = validateRecipeSubmissionInput(
      validRecipeInput({
        videoUrl: TEST_VIMEO_URL,
        profile: undefined,
      }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(errorFor(result.errors, 'videoUrl').message).toMatch(/YouTube|TikTok|Instagram/);
    }
  });

  it('validates servings (1..12) and totalMinutes (1..300) as integers from numbers or strings', () => {
    for (const bad of [0, 13, 2.5, '0', '13', '2.5', 'dos', '2px', '']) {
      const res = validateRecipeSubmissionInput(validRecipeInput({ servings: bad }));
      expect(res.ok).toBe(false);
      if (!res.ok) expect(errorFields(res.errors)).toContain('servings');
    }

    for (const bad of [0, MAX_RECIPE_MINUTES + 1, 15.5, '0', '301', '15.5', 'media hora', '']) {
      const res = validateRecipeSubmissionInput(validRecipeInput({ totalMinutes: bad }));
      expect(res.ok).toBe(false);
      if (!res.ok) expect(errorFields(res.errors)).toContain('totalMinutes');
    }

    const boundaries = validateRecipeSubmissionInput(
      validRecipeInput({ servings: '12', totalMinutes: String(MAX_RECIPE_MINUTES) }),
    );
    expect(boundaries.ok).toBe(true);
    if (boundaries.ok) {
      expect(boundaries.value.servings).toBe(12);
      expect(boundaries.value.totalMinutes).toBe(MAX_RECIPE_MINUTES);
    }
  });

  it('validates difficulty against DIFFICULTIES', () => {
    for (const d of ['fácil', 'media', 'difícil']) {
      const res = validateRecipeSubmissionInput(validRecipeInput({ difficulty: d }));
      expect(res.ok).toBe(true);
    }

    const bad = validateRecipeSubmissionInput(validRecipeInput({ difficulty: 'extrema' }));
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(errorFor(bad.errors, 'difficulty').message).toMatch(/fácil.*media.*difícil/);
    }
  });

  it('rejects invalid tags or non-array tags', () => {
    const invalidTag = validateRecipeSubmissionInput(validRecipeInput({ tags: ['bowls', 'inventada'] }));
    expect(invalidTag.ok).toBe(false);
    if (!invalidTag.ok) {
      expect(errorFields(invalidTag.errors)).toContain('tags');
    }

    const nonArray = validateRecipeSubmissionInput(validRecipeInput({ tags: 'bowls' }));
    expect(nonArray.ok).toBe(false);
    if (!nonArray.ok) {
      expect(errorFields(nonArray.errors)).toContain('tags');
    }
  });

  it('enforces max lengths for name, description, ingredientsText, stepsText and creator', () => {
    const result = validateRecipeSubmissionInput(
      validRecipeInput({
        name: 'a'.repeat(MAX_RECIPE_NAME + 1),
        description: 'b'.repeat(MAX_RECIPE_DESCRIPTION + 1),
        ingredientsText: 'c'.repeat(MAX_RECIPE_INGREDIENTS + 1),
        stepsText: 'd'.repeat(MAX_RECIPE_STEPS + 1),
        creator: 'e'.repeat(121),
      }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(errorFields(result.errors)).toEqual(
        expect.arrayContaining(['name', 'description', 'ingredientsText', 'stepsText', 'creator']),
      );
    }
  });

  it('returns all field errors at once and never echoes email in error messages', () => {
    const badEmail = 'no-es-un-correo-secreto';
    const result = validateRecipeSubmissionInput({
      name: '',
      description: 'x'.repeat(MAX_RECIPE_DESCRIPTION + 5),
      tags: ['no-existe'],
      servings: 0,
      totalMinutes: 999,
      difficulty: 'imposible',
      ingredientsText: '   ',
      stepsText: '',
      videoUrl: 'http://youtube.com/watch?v=123',
      creator: '',
      email: badEmail,
      marketingConsent: 'si',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      const fields = errorFields(result.errors);
      expect(fields).toEqual(
        expect.arrayContaining([
          'name',
          'description',
          'tags',
          'servings',
          'totalMinutes',
          'difficulty',
          'ingredientsText',
          'stepsText',
          'videoUrl',
          'creator',
          'email',
          'marketingConsent',
        ]),
      );
      for (const err of result.errors) {
        expect(err.message).not.toContain(badEmail);
      }
    }
  });

  it('rejects non-object payloads cleanly', () => {
    for (const payload of [null, undefined, 'texto', 42, []]) {
      const result = validateRecipeSubmissionInput(payload);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors.length).toBeGreaterThan(0);
      }
    }
  });
});

describe('formatRecipeDraftYaml', () => {
  const baseRecord: RecipeSubmissionRecord = {
    id: 'rec-1',
    name: 'Pollo al limón con arroz',
    description: 'Pechuga jugosa con salsa cítrica ligera.',
    tags: ['bowls', 'comida-rapida'],
    servings: 2,
    totalMinutes: 25,
    difficulty: 'fácil',
    ingredientsText: '300 g pechuga de pollo\n120 g arroz basmati\n\nSal al gusto',
    stepsText: '1. Cuece el arroz.\n2. Marca el pollo a la plancha.',
    videoUrl: TEST_YT_URL,
    creator: 'Ana Cocina',
    profile: TEST_YT_PROFILE,
    email: 'privado-nunca-publicar@ejemplo.com',
    marketingConsent: true,
    marketingConsentAt: '2026-12-03T18:00:00.000Z',
    status: 'pendiente',
    createdAt: '2026-12-03T18:00:00.000Z',
  };

  it('generates a clean YAML draft with metadata, tags, ingredients, steps and video', () => {
    const yaml = formatRecipeDraftYaml(baseRecord);

    expect(yaml).toContain('name: "Pollo al limón con arroz"');
    expect(yaml).toContain('description: "Pechuga jugosa con salsa cítrica ligera."');
    expect(yaml).toContain('totalMinutes: 25');
    expect(yaml).toContain('difficulty: "fácil"');
    expect(yaml).toContain('servings: 2');
    expect(yaml).toContain('tags:');
    expect(yaml).toContain('  - bowls');
    expect(yaml).toContain('  - comida-rapida');
    expect(yaml).toContain('ingredients:');
    expect(yaml).toContain('300 g pechuga de pollo');
    expect(yaml).toContain('120 g arroz basmati');
    expect(yaml).toContain('steps:');
    expect(yaml).toContain('Cuece el arroz.');
    expect(yaml).toContain('Marca el pollo a la plancha.');
    expect(yaml).toContain('videos:');
    expect(yaml).toContain(`url: "${TEST_YT_URL}"`);
    expect(yaml).toContain('creator: "Ana Cocina"');
    expect(yaml).toContain(`profile: "${TEST_YT_PROFILE}"`);
  });

  it('never includes email, marketingConsent or marketingConsentAt in the YAML draft', () => {
    const yaml = formatRecipeDraftYaml(baseRecord);

    expect(yaml).not.toContain(baseRecord.email);
    expect(yaml).not.toContain('marketingConsent');
    expect(yaml).not.toContain('marketing_consent');
    expect(yaml).not.toContain('email');
  });

  it('omits videos section when videoUrl is absent and omits profile when profile is absent', () => {
    const noVideo: RecipeSubmissionRecord = {
      ...baseRecord,
      videoUrl: undefined,
      profile: undefined,
      description: undefined,
      tags: [],
    };
    const yaml = formatRecipeDraftYaml(noVideo);

    expect(yaml).not.toContain('videos:');
    expect(yaml).not.toContain('profile:');
    expect(yaml).not.toContain('tags:');

    const videoNoProfile: RecipeSubmissionRecord = {
      ...baseRecord,
      profile: undefined,
    };
    const yaml2 = formatRecipeDraftYaml(videoNoProfile);
    expect(yaml2).toContain('videos:');
    expect(yaml2).not.toContain('profile:');
  });
});
