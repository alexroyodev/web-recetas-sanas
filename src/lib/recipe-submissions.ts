/**
 * Pure validation and YAML draft formatting for visitor/creator new-recipe submissions
 * (spec 010: RF-2, RF-3, RF-4, RF-5).
 *
 * 100% pure: zero DOM, zero network, zero file/environment I/O.
 */
import {
  DIFFICULTIES,
  MAX_SERVINGS,
  MIN_SERVINGS,
  type Difficulty,
} from './dish-schema';
import { isValidEmail } from './legal';
import { MAX_CREATOR_LENGTH, type SubmissionStatus } from './submissions';
import { isDishTag, type DishTag } from './tags';
import { normalizeText } from './text';
import { parseProfileUrl, parseVideoUrl, type ParsedVideo } from './video-url';

export const MAX_RECIPE_NAME = 120;
export const MAX_RECIPE_DESCRIPTION = 160;
export const MAX_RECIPE_MINUTES = 300;
export const MAX_RECIPE_INGREDIENTS = 2000;
export const MAX_RECIPE_STEPS = 3000;

export type RecipeSubmissionField =
  | 'name'
  | 'description'
  | 'tags'
  | 'servings'
  | 'totalMinutes'
  | 'difficulty'
  | 'ingredientsText'
  | 'stepsText'
  | 'videoUrl'
  | 'creator'
  | 'profile'
  | 'email'
  | 'marketingConsent';

export type RecipeSubmissionError = {
  field: RecipeSubmissionField;
  message: string;
};

export type ValidatedRecipeSubmission = {
  name: string;
  description?: string;
  tags: DishTag[];
  servings: number;
  totalMinutes: number;
  difficulty: Difficulty;
  ingredientsText: string;
  stepsText: string;
  videoUrl?: string;
  creator: string;
  profile?: string;
  email: string;
  marketingConsent: boolean;
};

export type ValidateRecipeSubmissionResult =
  | { ok: true; value: ValidatedRecipeSubmission }
  | { ok: false; errors: RecipeSubmissionError[] };

export type RecipeSubmissionRecord = {
  id: string;
  name: string;
  description?: string;
  tags: DishTag[];
  servings: number;
  totalMinutes: number;
  difficulty: Difficulty;
  ingredientsText: string;
  stepsText: string;
  videoUrl?: string;
  creator: string;
  profile?: string;
  email: string;
  marketingConsent: boolean;
  marketingConsentAt?: string;
  status: SubmissionStatus;
  createdAt: string;
  moderatedAt?: string;
};

const STRICT_INT_RE = /^-?\d+$/;
const HTTPS_SCHEME = 'https://';
const DIFFICULTY_SET: ReadonlySet<string> = new Set(DIFFICULTIES);

function blankToUndefined(value: unknown): unknown {
  if (value === null || value === undefined) return undefined;
  return typeof value === 'string' ? normalizeText(value) : value;
}

function charLength(text: string): number {
  return [...text].length;
}

type ParsedIntResult =
  | { kind: 'missing' }
  | { kind: 'invalid' }
  | { kind: 'ok'; value: number };

function parseStrictInt(value: unknown): ParsedIntResult {
  if (value === undefined || value === null) return { kind: 'missing' };
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) ? { kind: 'ok', value } : { kind: 'invalid' };
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed === '') return { kind: 'missing' };
    if (!STRICT_INT_RE.test(trimmed)) return { kind: 'invalid' };
    const parsed = Number(trimmed);
    return Number.isSafeInteger(parsed) ? { kind: 'ok', value: parsed } : { kind: 'invalid' };
  }
  return { kind: 'invalid' };
}

function parseGenericHttpsProfile(value: string): { ok: true; value: string } | { ok: false; reason: string } {
  const text = value.trim();
  if (text.slice(0, HTTPS_SCHEME.length).toLowerCase() !== HTTPS_SCHEME) {
    return { ok: false, reason: 'debe empezar por https://' };
  }
  const afterScheme = text.slice(HTTPS_SCHEME.length);
  const authority = afterScheme.slice(0, afterScheme.search(/[/?#\\]|$/));
  if (authority.includes(':') || authority.includes('@')) {
    return { ok: false, reason: 'no puede llevar puerto ni usuario' };
  }
  try {
    const parsed = new URL(text);
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return { ok: false, reason: 'no es una dirección web válida' };
    }
    return { ok: true, value: text };
  } catch {
    return { ok: false, reason: 'no es una dirección web válida' };
  }
}

/**
 * Validates raw recipe submission input in a single pass and returns either the normalized
 * submission or all field errors together in Spanish (spec 010: RF-2, RF-3).
 */
export function validateRecipeSubmissionInput(raw: unknown): ValidateRecipeSubmissionResult {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return {
      ok: false,
      errors: [{ field: 'name', message: 'Los datos del envío no son válidos.' }],
    };
  }

  const input = raw as Record<string, unknown>;
  const errors: RecipeSubmissionError[] = [];

  // name
  const name = normalizeText(input.name);
  if (name === undefined) {
    errors.push({ field: 'name', message: 'El nombre del plato es obligatorio.' });
  } else if (charLength(name) > MAX_RECIPE_NAME) {
    errors.push({
      field: 'name',
      message: `El nombre del plato no puede superar los ${MAX_RECIPE_NAME} caracteres.`,
    });
  }

  // description (optional)
  const rawDescription = blankToUndefined(input.description);
  let description: string | undefined;
  if (rawDescription !== undefined) {
    if (typeof rawDescription !== 'string') {
      errors.push({ field: 'description', message: 'La descripción breve debe ser un texto.' });
    } else if (charLength(rawDescription) > MAX_RECIPE_DESCRIPTION) {
      errors.push({
        field: 'description',
        message: `La descripción breve no puede superar los ${MAX_RECIPE_DESCRIPTION} caracteres.`,
      });
    } else {
      description = rawDescription;
    }
  }

  // tags (optional, deduplicated)
  const tags: DishTag[] = [];
  if (input.tags !== undefined && input.tags !== null) {
    if (!Array.isArray(input.tags)) {
      errors.push({ field: 'tags', message: 'Las temáticas deben enviarse como una lista.' });
    } else {
      const seen = new Set<DishTag>();
      let hasInvalid = false;
      for (const item of input.tags as unknown[]) {
        if (!isDishTag(item)) {
          hasInvalid = true;
          continue;
        }
        if (!seen.has(item)) {
          seen.add(item);
          tags.push(item);
        }
      }
      if (hasInvalid) {
        errors.push({
          field: 'tags',
          message: 'Alguna de las temáticas seleccionadas no es válida.',
        });
      }
    }
  }

  // servings (int 1..12)
  const parsedServings = parseStrictInt(input.servings);
  let servings = 0;
  if (parsedServings.kind === 'missing') {
    errors.push({ field: 'servings', message: 'Las raciones son obligatorias.' });
  } else if (
    parsedServings.kind === 'invalid' ||
    parsedServings.value < MIN_SERVINGS ||
    parsedServings.value > MAX_SERVINGS
  ) {
    errors.push({
      field: 'servings',
      message: `Las raciones deben ser un número entero entre ${MIN_SERVINGS} y ${MAX_SERVINGS}.`,
    });
  } else {
    servings = parsedServings.value;
  }

  // totalMinutes (int 1..300)
  const parsedMinutes = parseStrictInt(input.totalMinutes);
  let totalMinutes = 0;
  if (parsedMinutes.kind === 'missing') {
    errors.push({ field: 'totalMinutes', message: 'El tiempo aproximado es obligatorio.' });
  } else if (
    parsedMinutes.kind === 'invalid' ||
    parsedMinutes.value < 1 ||
    parsedMinutes.value > MAX_RECIPE_MINUTES
  ) {
    errors.push({
      field: 'totalMinutes',
      message: `El tiempo aproximado debe ser un número entero entre 1 y ${MAX_RECIPE_MINUTES} minutos.`,
    });
  } else {
    totalMinutes = parsedMinutes.value;
  }

  // difficulty
  const rawDifficulty = normalizeText(input.difficulty);
  let difficulty: Difficulty = 'fácil';
  if (rawDifficulty === undefined) {
    errors.push({ field: 'difficulty', message: 'La dificultad es obligatoria.' });
  } else if (!DIFFICULTY_SET.has(rawDifficulty)) {
    errors.push({
      field: 'difficulty',
      message: 'La dificultad debe ser "fácil", "media" o "difícil".',
    });
  } else {
    difficulty = rawDifficulty as Difficulty;
  }

  // ingredientsText
  const ingredientsText = normalizeText(input.ingredientsText);
  if (ingredientsText === undefined) {
    errors.push({ field: 'ingredientsText', message: 'Los ingredientes son obligatorios.' });
  } else if (charLength(ingredientsText) > MAX_RECIPE_INGREDIENTS) {
    errors.push({
      field: 'ingredientsText',
      message: `Los ingredientes no pueden superar los ${MAX_RECIPE_INGREDIENTS} caracteres.`,
    });
  }

  // stepsText
  const stepsText = normalizeText(input.stepsText);
  if (stepsText === undefined) {
    errors.push({ field: 'stepsText', message: 'Los pasos de preparación son obligatorios.' });
  } else if (charLength(stepsText) > MAX_RECIPE_STEPS) {
    errors.push({
      field: 'stepsText',
      message: `Los pasos de preparación no pueden superar los ${MAX_RECIPE_STEPS} caracteres.`,
    });
  }

  // videoUrl (optional)
  const rawVideoUrl = blankToUndefined(input.videoUrl);
  let videoUrl: string | undefined;
  let parsedVideo: ParsedVideo | null = null;
  if (rawVideoUrl !== undefined) {
    const videoResult = parseVideoUrl(rawVideoUrl);
    if (!videoResult.ok) {
      errors.push({
        field: 'videoUrl',
        message: `La dirección del vídeo ${videoResult.reason}.`,
      });
    } else {
      videoUrl = (rawVideoUrl as string).trim();
      parsedVideo = videoResult.value;
    }
  }

  // creator
  const creator = normalizeText(input.creator);
  if (creator === undefined) {
    errors.push({ field: 'creator', message: 'El nombre del autor o creador es obligatorio.' });
  } else if (charLength(creator) > MAX_CREATOR_LENGTH) {
    errors.push({
      field: 'creator',
      message: `El nombre del autor o creador no puede superar los ${MAX_CREATOR_LENGTH} caracteres.`,
    });
  }

  // profile (optional)
  const rawProfile = blankToUndefined(input.profile);
  let profile: string | undefined;
  if (rawProfile !== undefined) {
    if (typeof rawProfile !== 'string') {
      errors.push({ field: 'profile', message: 'El enlace al perfil debe ser una dirección web.' });
    } else if (parsedVideo !== null) {
      const profileResult = parseProfileUrl(rawProfile, parsedVideo.platform);
      if (!profileResult.ok) {
        errors.push({
          field: 'profile',
          message: `El enlace al perfil ${profileResult.reason}.`,
        });
      } else {
        profile = profileResult.value;
      }
    } else if (rawVideoUrl === undefined) {
      const genericResult = parseGenericHttpsProfile(rawProfile);
      if (!genericResult.ok) {
        errors.push({
          field: 'profile',
          message: `El enlace al perfil ${genericResult.reason}.`,
        });
      } else {
        profile = genericResult.value;
      }
    }
  }

  // email
  const email = normalizeText(input.email);
  if (email === undefined) {
    errors.push({ field: 'email', message: 'El correo electrónico es obligatorio.' });
  } else if (!isValidEmail(email)) {
    errors.push({ field: 'email', message: 'El correo electrónico no es válido.' });
  }

  // marketingConsent (optional boolean defaulting to false)
  if (
    input.marketingConsent !== undefined &&
    input.marketingConsent !== null &&
    typeof input.marketingConsent !== 'boolean'
  ) {
    errors.push({
      field: 'marketingConsent',
      message: 'El consentimiento de comunicaciones debe ser verdadero o falso.',
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const value: ValidatedRecipeSubmission = {
    name: name!,
    tags,
    servings,
    totalMinutes,
    difficulty,
    ingredientsText: ingredientsText!,
    stepsText: stepsText!,
    creator: creator!,
    email: email!,
    marketingConsent: input.marketingConsent === true,
  };
  if (description !== undefined) value.description = description;
  if (videoUrl !== undefined) value.videoUrl = videoUrl;
  if (profile !== undefined) value.profile = profile;

  return { ok: true, value };
}

function yamlString(value: string): string {
  return JSON.stringify(value);
}

function splitNonEmptyLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function stripStepPrefix(line: string): string {
  return line.replace(/^(?:\d+[.)]\s+|[-*•]\s+)/, '').trim();
}

/**
 * Generates a clean YAML draft template for the moderation queue so the author can review,
 * assign BEDCA/USDA food IDs and publish the dish manually (spec 010: RF-4, RF-5).
 * Never includes private contact data (`email`, `marketingConsent`, `marketingConsentAt`).
 */
export function formatRecipeDraftYaml(record: RecipeSubmissionRecord): string {
  const lines: string[] = [];

  lines.push(`name: ${yamlString(record.name)}`);
  if (record.description !== undefined) {
    lines.push(`description: ${yamlString(record.description)}`);
  } else {
    lines.push('description: "" # TODO: añadir descripción breve (máx. 160 caracteres)');
  }
  lines.push(`totalMinutes: ${record.totalMinutes}`);
  lines.push(`difficulty: ${yamlString(record.difficulty)}`);
  lines.push(`servings: ${record.servings}`);

  if (record.tags.length > 0) {
    lines.push('tags:');
    for (const tag of record.tags) {
      lines.push(`  - ${tag}`);
    }
  }

  lines.push('ingredients:');
  const ingredientLines = splitNonEmptyLines(record.ingredientsText);
  if (ingredientLines.length === 0) {
    lines.push('  - name: ""');
    lines.push('    grams: 0');
    lines.push('    # food: id-bedca-o-usda');
  } else {
    for (const rawLine of ingredientLines) {
      lines.push(`  # ${rawLine}`);
      lines.push(`  - name: ${yamlString(rawLine)}`);
      lines.push('    grams: 0');
      lines.push('    # food: id-bedca-o-usda');
    }
  }

  lines.push('steps:');
  const stepLines = splitNonEmptyLines(record.stepsText).map(stripStepPrefix).filter(Boolean);
  if (stepLines.length === 0) {
    lines.push('  - ""');
  } else {
    for (const step of stepLines) {
      lines.push(`  - ${yamlString(step)}`);
    }
  }

  if (record.videoUrl !== undefined) {
    lines.push('videos:');
    lines.push(`  - url: ${yamlString(record.videoUrl)}`);
    lines.push(`    creator: ${yamlString(record.creator)}`);
    if (record.profile !== undefined) {
      lines.push(`    profile: ${yamlString(record.profile)}`);
    }
  }

  lines.push('draft: true');

  return `${lines.join('\n')}\n`;
}
