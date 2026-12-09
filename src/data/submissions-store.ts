/**
 * Server-only storage adapter for creator video submissions, moderation overrides,
 * IP rate-limit tracking, and Vercel Deploy Hook triggering (spec 005: RF-8–RF-18).
 *
 * Uses Supabase (`service_role`, bypassing RLS) when `SUPABASE_URL` and
 * `SUPABASE_SERVICE_ROLE_KEY` are configured. In local development (`import.meta.env.DEV`)
 * without Supabase credentials, automatically falls back to `.local/submissions.json`.
 */
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { cwd } from 'node:process';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  RATE_LIMIT_SALT,
  SUPABASE_SERVICE_ROLE_KEY,
  SUPABASE_URL,
  VERCEL_DEPLOY_HOOK_URL,
} from 'astro:env/server';
import type { DishOverrideData } from '../lib/admin-dish';
import { DIFFICULTIES, type Difficulty, type Ingredient } from '../lib/dish-schema';
import {
  normalizeSubscriberEmail,
  type NewsletterSubscriberRecord,
} from '../lib/newsletter';
import type { RecipeSubmissionRecord } from '../lib/recipe-submissions';
import type { RecommendedItem } from '../lib/recommended';
import type { StoredDishVideo, SubmissionRecord, SubmissionStatus } from '../lib/submissions';
import { isDishTag, type DishTag } from '../lib/tags';
import type { Platform } from '../lib/video-url';

export type CreateSubmissionInput = Omit<
  SubmissionRecord,
  'id' | 'status' | 'moderatedAt' | 'replacedVideoKey'
>;

export type CreateRecipeSubmissionInput = Omit<
  RecipeSubmissionRecord,
  'id' | 'status' | 'moderatedAt'
>;

export type SubscribeNewsletterInput = {
  email: string;
  emailNormalized: string;
  consentedAt: string;
  createdAt: string;
};

export type SubscribeNewsletterResult = {
  ok: true;
  status: 'created' | 'already_subscribed';
};

export type CreateSubmissionResult =
  | { ok: true; record: SubmissionRecord }
  | { ok: false; reason: 'duplicate_pending' };

export type MarkSubmissionStatusOptions = {
  moderatedAt: string;
  replacedVideoKey?: string;
};

export type DeployHookResult = {
  triggered: boolean;
  ok: boolean;
  error?: string;
};

export interface SubmissionsStore {
  getDishOverrides(): Promise<Map<string, DishOverrideData>>;
  getDishOverride(dishId: string): Promise<DishOverrideData | undefined>;
  setDishOverride(dishId: string, data: DishOverrideData): Promise<void>;
  deleteDishOverride(dishId: string): Promise<void>;
  getDishVideoOverrides(): Promise<Map<string, StoredDishVideo[]>>;
  getDishVideoOverride(dishId: string): Promise<StoredDishVideo[] | undefined>;
  setDishVideoOverride(dishId: string, videos: readonly StoredDishVideo[]): Promise<void>;
  listPendingSubmissions(): Promise<SubmissionRecord[]>;
  getPendingVideoKeysForDish(dishId: string): Promise<Set<string>>;
  getSubmissionById(id: string): Promise<SubmissionRecord | undefined>;
  createSubmission(input: CreateSubmissionInput): Promise<CreateSubmissionResult>;
  markSubmissionStatus(
    id: string,
    status: 'aprobado' | 'rechazado',
    opts: MarkSubmissionStatusOptions,
  ): Promise<boolean>;
  listRecentRateLimitTimestamps(ipHash: string, sinceIso: string): Promise<string[]>;
  recordRateLimitHit(ipHash: string, createdAt: string): Promise<void>;
  listPendingRecipeSubmissions(): Promise<RecipeSubmissionRecord[]>;
  getRecipeSubmissionById(id: string): Promise<RecipeSubmissionRecord | undefined>;
  createRecipeSubmission(input: CreateRecipeSubmissionInput): Promise<RecipeSubmissionRecord>;
  markRecipeSubmissionStatus(
    id: string,
    status: 'aprobado' | 'rechazado',
    opts: { moderatedAt: string },
  ): Promise<boolean>;
  subscribeNewsletter(input: SubscribeNewsletterInput): Promise<SubscribeNewsletterResult>;
  listNewsletterSubscribers(): Promise<NewsletterSubscriberRecord[]>;
}

type VideoSubmissionRow = {
  id: string;
  dish_id: string;
  url: string;
  video_key: string;
  platform: Platform;
  creator: string;
  profile: string | null;
  email: string;
  note: string | null;
  marketing_consent: boolean;
  marketing_consent_at: string | null;
  status: SubmissionStatus;
  created_at: string;
  moderated_at: string | null;
  replaced_video_key: string | null;
};

type DishVideoOverrideRow = {
  dish_id: string;
  videos: unknown;
};

type DishOverrideRow = {
  dish_id: string;
  data: unknown;
};

type RateLimitRow = {
  created_at: string;
};

type NewsletterSubscriberRow = {
  id: string;
  email: string;
  consented_at: string;
  created_at: string;
};

type RecipeSubmissionRow = {
  id: string;
  name: string;
  description: string | null;
  tags: string[] | null;
  servings: number;
  total_minutes: number;
  difficulty: Difficulty;
  ingredients_text: string;
  steps_text: string;
  video_url: string | null;
  creator: string;
  profile: string | null;
  email: string;
  marketing_consent: boolean;
  marketing_consent_at: string | null;
  status: SubmissionStatus;
  created_at: string;
  moderated_at: string | null;
};

function sanitizeStoredVideo(video: StoredDishVideo): StoredDishVideo {
  const clean: StoredDishVideo = {
    url: video.url,
    creator: video.creator,
  };
  if (video.profile !== undefined) clean.profile = video.profile;
  return clean;
}

function parseStoredVideos(raw: unknown): StoredDishVideo[] {
  if (!Array.isArray(raw)) return [];
  const videos: StoredDishVideo[] = [];
  for (const item of raw) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) continue;
    const record = item as Record<string, unknown>;
    if (typeof record.url !== 'string' || typeof record.creator !== 'string') continue;
    const video: StoredDishVideo = { url: record.url, creator: record.creator };
    if (typeof record.profile === 'string') video.profile = record.profile;
    videos.push(video);
  }
  return videos;
}

function sanitizeIngredient(ingredient: Ingredient): Ingredient {
  const clean: Ingredient = { name: ingredient.name };
  if (ingredient.toTaste === true) {
    clean.toTaste = true;
  } else if (ingredient.grams !== undefined) {
    clean.grams = ingredient.grams;
  }
  if (typeof ingredient.food === 'string') clean.food = ingredient.food;
  if (typeof ingredient.note === 'string') clean.note = ingredient.note;
  return clean;
}

function sanitizeRecommendedItem(item: RecommendedItem): RecommendedItem {
  const clean: RecommendedItem = {
    name: item.name,
    url: item.url,
  };
  if (item.note !== undefined) clean.note = item.note;
  return clean;
}

function parseStoredRecommended(raw: unknown): RecommendedItem[] {
  if (!Array.isArray(raw)) return [];
  const items: RecommendedItem[] = [];
  for (const item of raw) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) continue;
    const record = item as Record<string, unknown>;
    if (typeof record.name !== 'string' || typeof record.url !== 'string') continue;
    const clean: RecommendedItem = { name: record.name, url: record.url };
    if (typeof record.note === 'string') clean.note = record.note;
    items.push(clean);
  }
  return items;
}

function sanitizeDishOverrideData(data: DishOverrideData): DishOverrideData {
  const clean: DishOverrideData = {
    name: data.name,
    description: data.description,
    totalMinutes: data.totalMinutes,
    difficulty: data.difficulty,
    servings: data.servings,
    tags: [...data.tags],
    ingredients: data.ingredients.map(sanitizeIngredient),
    steps: [...data.steps],
    videos: data.videos.map(sanitizeStoredVideo),
  };
  if (data.inspiredBy !== undefined) clean.inspiredBy = data.inspiredBy;
  if (data.recommended !== undefined) {
    clean.recommended = data.recommended.map(sanitizeRecommendedItem);
  }
  return clean;
}

function parseStoredDishOverride(raw: unknown): DishOverrideData | undefined {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return undefined;
  const record = raw as Record<string, unknown>;
  if (
    typeof record.name !== 'string' ||
    typeof record.description !== 'string' ||
    typeof record.totalMinutes !== 'number' ||
    typeof record.servings !== 'number' ||
    typeof record.difficulty !== 'string' ||
    !(DIFFICULTIES as readonly string[]).includes(record.difficulty) ||
    !Array.isArray(record.ingredients) ||
    !Array.isArray(record.steps)
  ) {
    return undefined;
  }

  const ingredients: Ingredient[] = [];
  for (const item of record.ingredients) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) continue;
    const ing = item as Record<string, unknown>;
    if (typeof ing.name !== 'string') continue;
    const clean: Ingredient = { name: ing.name };
    if (ing.toTaste === true) {
      clean.toTaste = true;
    } else if (typeof ing.grams === 'number') {
      clean.grams = ing.grams;
    }
    if (typeof ing.food === 'string') clean.food = ing.food;
    if (typeof ing.note === 'string') clean.note = ing.note;
    ingredients.push(clean);
  }

  const steps = record.steps.filter((step): step is string => typeof step === 'string');
  const tags: DishTag[] = Array.isArray(record.tags) ? record.tags.filter(isDishTag) : [];
  const videos = parseStoredVideos(record.videos);

  const override: DishOverrideData = {
    name: record.name,
    description: record.description,
    totalMinutes: record.totalMinutes,
    difficulty: record.difficulty as Difficulty,
    servings: record.servings,
    tags,
    ingredients,
    steps,
    videos,
  };
  if (typeof record.inspiredBy === 'string') override.inspiredBy = record.inspiredBy;
  if (Array.isArray(record.recommended)) {
    override.recommended = parseStoredRecommended(record.recommended);
  }
  return override;
}

function rowToSubmissionRecord(row: VideoSubmissionRow): SubmissionRecord {
  const record: SubmissionRecord = {
    id: row.id,
    dishId: row.dish_id,
    url: row.url,
    videoKey: row.video_key,
    platform: row.platform,
    creator: row.creator,
    email: row.email,
    marketingConsent: row.marketing_consent,
    status: row.status,
    createdAt: row.created_at,
  };
  if (row.profile !== null) record.profile = row.profile;
  if (row.note !== null) record.note = row.note;
  if (row.marketing_consent_at !== null) record.marketingConsentAt = row.marketing_consent_at;
  if (row.moderated_at !== null) record.moderatedAt = row.moderated_at;
  if (row.replaced_video_key !== null) record.replacedVideoKey = row.replaced_video_key;
  return record;
}

function rowToRecipeSubmissionRecord(row: RecipeSubmissionRow): RecipeSubmissionRecord {
  const tags: DishTag[] = Array.isArray(row.tags) ? row.tags.filter(isDishTag) : [];
  const record: RecipeSubmissionRecord = {
    id: row.id,
    name: row.name,
    tags,
    servings: row.servings,
    totalMinutes: row.total_minutes,
    difficulty: row.difficulty,
    ingredientsText: row.ingredients_text,
    stepsText: row.steps_text,
    creator: row.creator,
    email: row.email,
    marketingConsent: row.marketing_consent,
    status: row.status,
    createdAt: row.created_at,
  };
  if (row.description !== null) record.description = row.description;
  if (row.video_url !== null) record.videoUrl = row.video_url;
  if (row.profile !== null) record.profile = row.profile;
  if (row.marketing_consent_at !== null) record.marketingConsentAt = row.marketing_consent_at;
  if (row.moderated_at !== null) record.moderatedAt = row.moderated_at;
  return record;
}

/**
 * Supabase Postgres implementation of `SubmissionsStore` (server-only, `service_role`).
 */
export class SupabaseSubmissionsStore implements SubmissionsStore {
  private readonly client: SupabaseClient;

  constructor(url: string, serviceRoleKey: string) {
    this.client = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  async getDishOverrides(): Promise<Map<string, DishOverrideData>> {
    const { data, error } = await this.client
      .from('dish_overrides')
      .select('dish_id, data');
    if (error) {
      throw new Error(`Error al leer ediciones de platos en Supabase (${error.code ?? 'desconocido'}).`);
    }
    const map = new Map<string, DishOverrideData>();
    for (const row of (data ?? []) as DishOverrideRow[]) {
      const parsed = parseStoredDishOverride(row.data);
      if (parsed !== undefined) map.set(row.dish_id, parsed);
    }
    return map;
  }

  async getDishOverride(dishId: string): Promise<DishOverrideData | undefined> {
    const { data, error } = await this.client
      .from('dish_overrides')
      .select('data')
      .eq('dish_id', dishId)
      .maybeSingle();
    if (error) {
      throw new Error(`Error al leer edición del plato en Supabase (${error.code ?? 'desconocido'}).`);
    }
    if (!data) return undefined;
    return parseStoredDishOverride((data as { data: unknown }).data);
  }

  async setDishOverride(dishId: string, override: DishOverrideData): Promise<void> {
    const { error } = await this.client.from('dish_overrides').upsert(
      {
        dish_id: dishId,
        data: sanitizeDishOverrideData(override),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'dish_id' },
    );
    if (error) {
      throw new Error(`Error al guardar edición del plato en Supabase (${error.code ?? 'desconocido'}).`);
    }
  }

  async deleteDishOverride(dishId: string): Promise<void> {
    const { error } = await this.client
      .from('dish_overrides')
      .delete()
      .eq('dish_id', dishId);
    if (error) {
      throw new Error(`Error al eliminar edición del plato en Supabase (${error.code ?? 'desconocido'}).`);
    }
  }

  async getDishVideoOverrides(): Promise<Map<string, StoredDishVideo[]>> {
    const { data, error } = await this.client
      .from('dish_video_overrides')
      .select('dish_id, videos');
    if (error) {
      throw new Error(`Error al leer overrides de vídeos en Supabase (${error.code ?? 'desconocido'}).`);
    }
    const map = new Map<string, StoredDishVideo[]>();
    for (const row of (data ?? []) as DishVideoOverrideRow[]) {
      map.set(row.dish_id, parseStoredVideos(row.videos));
    }
    return map;
  }

  async getDishVideoOverride(dishId: string): Promise<StoredDishVideo[] | undefined> {
    const { data, error } = await this.client
      .from('dish_video_overrides')
      .select('videos')
      .eq('dish_id', dishId)
      .maybeSingle();
    if (error) {
      throw new Error(`Error al leer override del plato en Supabase (${error.code ?? 'desconocido'}).`);
    }
    if (!data) return undefined;
    return parseStoredVideos((data as { videos: unknown }).videos);
  }

  async setDishVideoOverride(dishId: string, videos: readonly StoredDishVideo[]): Promise<void> {
    const { error } = await this.client.from('dish_video_overrides').upsert(
      {
        dish_id: dishId,
        videos: videos.map(sanitizeStoredVideo),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'dish_id' },
    );
    if (error) {
      throw new Error(`Error al guardar vídeos del plato en Supabase (${error.code ?? 'desconocido'}).`);
    }
  }

  async listPendingSubmissions(): Promise<SubmissionRecord[]> {
    const { data, error } = await this.client
      .from('video_submissions')
      .select('*')
      .eq('status', 'pendiente')
      .order('created_at', { ascending: true });
    if (error) {
      throw new Error(`Error al listar envíos pendientes en Supabase (${error.code ?? 'desconocido'}).`);
    }
    return ((data ?? []) as VideoSubmissionRow[]).map(rowToSubmissionRecord);
  }

  async getPendingVideoKeysForDish(dishId: string): Promise<Set<string>> {
    const { data, error } = await this.client
      .from('video_submissions')
      .select('video_key')
      .eq('dish_id', dishId)
      .eq('status', 'pendiente');
    if (error) {
      throw new Error(`Error al consultar pendientes del plato en Supabase (${error.code ?? 'desconocido'}).`);
    }
    const keys = new Set<string>();
    for (const row of (data ?? []) as { video_key: string }[]) {
      keys.add(row.video_key);
    }
    return keys;
  }

  async getSubmissionById(id: string): Promise<SubmissionRecord | undefined> {
    const { data, error } = await this.client
      .from('video_submissions')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) {
      throw new Error(`Error al leer envío en Supabase (${error.code ?? 'desconocido'}).`);
    }
    return data ? rowToSubmissionRecord(data as VideoSubmissionRow) : undefined;
  }

  async createSubmission(input: CreateSubmissionInput): Promise<CreateSubmissionResult> {
    const insertRow = {
      dish_id: input.dishId,
      url: input.url,
      video_key: input.videoKey,
      platform: input.platform,
      creator: input.creator,
      profile: input.profile ?? null,
      email: input.email,
      note: input.note ?? null,
      marketing_consent: input.marketingConsent,
      marketing_consent_at: input.marketingConsentAt ?? null,
      status: 'pendiente' as const,
      created_at: input.createdAt,
    };
    const { data, error } = await this.client
      .from('video_submissions')
      .insert(insertRow)
      .select('*')
      .single();
    if (error) {
      if (error.code === '23505') {
        return { ok: false, reason: 'duplicate_pending' };
      }
      throw new Error(`Error al guardar envío en Supabase (${error.code ?? 'desconocido'}).`);
    }
    return { ok: true, record: rowToSubmissionRecord(data as VideoSubmissionRow) };
  }

  async markSubmissionStatus(
    id: string,
    status: 'aprobado' | 'rechazado',
    opts: MarkSubmissionStatusOptions,
  ): Promise<boolean> {
    const patch: Record<string, unknown> = {
      status,
      moderated_at: opts.moderatedAt,
    };
    if (opts.replacedVideoKey !== undefined) {
      patch.replaced_video_key = opts.replacedVideoKey;
    }
    const { data, error } = await this.client
      .from('video_submissions')
      .update(patch)
      .eq('id', id)
      .eq('status', 'pendiente')
      .select('id');
    if (error) {
      throw new Error(`Error al actualizar estado del envío en Supabase (${error.code ?? 'desconocido'}).`);
    }
    return Array.isArray(data) && data.length > 0;
  }

  async listRecentRateLimitTimestamps(ipHash: string, sinceIso: string): Promise<string[]> {
    const { data, error } = await this.client
      .from('submission_rate_limits')
      .select('created_at')
      .eq('ip_hash', ipHash)
      .gte('created_at', sinceIso)
      .order('created_at', { ascending: true });
    if (error) {
      throw new Error(`Error al consultar límite de envíos en Supabase (${error.code ?? 'desconocido'}).`);
    }
    return ((data ?? []) as RateLimitRow[]).map((row) => row.created_at);
  }

  async recordRateLimitHit(ipHash: string, createdAt: string): Promise<void> {
    const { error } = await this.client
      .from('submission_rate_limits')
      .insert({ ip_hash: ipHash, created_at: createdAt });
    if (error) {
      throw new Error(`Error al registrar límite de envíos en Supabase (${error.code ?? 'desconocido'}).`);
    }
  }

  async listPendingRecipeSubmissions(): Promise<RecipeSubmissionRecord[]> {
    const { data, error } = await this.client
      .from('recipe_submissions')
      .select('*')
      .eq('status', 'pendiente')
      .order('created_at', { ascending: true });
    if (error) {
      throw new Error(`Error al listar recetas pendientes en Supabase (${error.code ?? 'desconocido'}).`);
    }
    return ((data ?? []) as RecipeSubmissionRow[]).map(rowToRecipeSubmissionRecord);
  }

  async getRecipeSubmissionById(id: string): Promise<RecipeSubmissionRecord | undefined> {
    const { data, error } = await this.client
      .from('recipe_submissions')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) {
      throw new Error(`Error al leer receta propuesta en Supabase (${error.code ?? 'desconocido'}).`);
    }
    return data ? rowToRecipeSubmissionRecord(data as RecipeSubmissionRow) : undefined;
  }

  async createRecipeSubmission(input: CreateRecipeSubmissionInput): Promise<RecipeSubmissionRecord> {
    const insertRow = {
      name: input.name,
      description: input.description ?? null,
      tags: [...input.tags],
      servings: input.servings,
      total_minutes: input.totalMinutes,
      difficulty: input.difficulty,
      ingredients_text: input.ingredientsText,
      steps_text: input.stepsText,
      video_url: input.videoUrl ?? null,
      creator: input.creator,
      profile: input.profile ?? null,
      email: input.email,
      marketing_consent: input.marketingConsent,
      marketing_consent_at: input.marketingConsentAt ?? null,
      status: 'pendiente' as const,
      created_at: input.createdAt,
    };
    const { data, error } = await this.client
      .from('recipe_submissions')
      .insert(insertRow)
      .select('*')
      .single();
    if (error) {
      throw new Error(`Error al guardar receta propuesta en Supabase (${error.code ?? 'desconocido'}).`);
    }
    return rowToRecipeSubmissionRecord(data as RecipeSubmissionRow);
  }

  async markRecipeSubmissionStatus(
    id: string,
    status: 'aprobado' | 'rechazado',
    opts: { moderatedAt: string },
  ): Promise<boolean> {
    const { data, error } = await this.client
      .from('recipe_submissions')
      .update({
        status,
        moderated_at: opts.moderatedAt,
      })
      .eq('id', id)
      .eq('status', 'pendiente')
      .select('id');
    if (error) {
      throw new Error(`Error al actualizar estado de la receta propuesta en Supabase (${error.code ?? 'desconocido'}).`);
    }
    return Array.isArray(data) && data.length > 0;
  }

  async subscribeNewsletter(input: SubscribeNewsletterInput): Promise<SubscribeNewsletterResult> {
    const { error } = await this.client.from('newsletter_subscribers').insert({
      email: input.email,
      email_normalized: input.emailNormalized,
      consented_at: input.consentedAt,
      created_at: input.createdAt,
    });
    if (error) {
      if (error.code === '23505') {
        return { ok: true, status: 'already_subscribed' };
      }
      throw new Error(`Error al guardar suscriptor de newsletter en Supabase (${error.code ?? 'desconocido'}).`);
    }
    return { ok: true, status: 'created' };
  }

  async listNewsletterSubscribers(): Promise<NewsletterSubscriberRecord[]> {
    const { data, error } = await this.client
      .from('newsletter_subscribers')
      .select('id, email, consented_at, created_at')
      .order('created_at', { ascending: false });
    if (error) {
      throw new Error(`Error al listar suscriptores de newsletter en Supabase (${error.code ?? 'desconocido'}).`);
    }
    return ((data ?? []) as NewsletterSubscriberRow[]).map((row) => ({
      id: row.id,
      email: row.email,
      consentedAt: row.consented_at,
      createdAt: row.created_at,
    }));
  }
}

type LocalNewsletterSubscriberRecord = NewsletterSubscriberRecord & {
  emailNormalized?: string;
};

type LocalStoreData = {
  submissions: SubmissionRecord[];
  recipeSubmissions: RecipeSubmissionRecord[];
  overrides: Record<string, StoredDishVideo[]>;
  dishOverrides: Record<string, DishOverrideData>;
  rateLimits: { ipHash: string; createdAt: string }[];
  newsletterSubscribers: LocalNewsletterSubscriberRecord[];
};

const EMPTY_LOCAL_DATA: LocalStoreData = {
  submissions: [],
  recipeSubmissions: [],
  overrides: {},
  dishOverrides: {},
  rateLimits: [],
  newsletterSubscribers: [],
};

function isEnoent(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && (err as { code?: unknown }).code === 'ENOENT';
}

/**
 * Local JSON file implementation of `SubmissionsStore` for `astro dev` without Supabase.
 * Stores data in `.local/submissions.json` (git-ignored).
 */
export class LocalFileSubmissionsStore implements SubmissionsStore {
  private readonly filePath: string;
  private writeQueue: Promise<unknown> = Promise.resolve();

  constructor(filePath = path.resolve(cwd(), '.local', 'submissions.json')) {
    this.filePath = filePath;
  }

  private async readData(): Promise<LocalStoreData> {
    try {
      const raw = await readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<LocalStoreData>;
      return {
        submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
        recipeSubmissions: Array.isArray(parsed.recipeSubmissions) ? parsed.recipeSubmissions : [],
        overrides:
          typeof parsed.overrides === 'object' && parsed.overrides !== null && !Array.isArray(parsed.overrides)
            ? parsed.overrides
            : {},
        dishOverrides:
          typeof parsed.dishOverrides === 'object' &&
          parsed.dishOverrides !== null &&
          !Array.isArray(parsed.dishOverrides)
            ? parsed.dishOverrides
            : {},
        rateLimits: Array.isArray(parsed.rateLimits) ? parsed.rateLimits : [],
        newsletterSubscribers: Array.isArray(parsed.newsletterSubscribers)
          ? parsed.newsletterSubscribers
          : [],
      };
    } catch (err) {
      if (isEnoent(err)) {
        return {
          submissions: [...EMPTY_LOCAL_DATA.submissions],
          recipeSubmissions: [...EMPTY_LOCAL_DATA.recipeSubmissions],
          overrides: { ...EMPTY_LOCAL_DATA.overrides },
          dishOverrides: { ...EMPTY_LOCAL_DATA.dishOverrides },
          rateLimits: [...EMPTY_LOCAL_DATA.rateLimits],
          newsletterSubscribers: [...EMPTY_LOCAL_DATA.newsletterSubscribers],
        };
      }
      throw err;
    }
  }

  private async writeData(data: LocalStoreData): Promise<void> {
    await mkdir(path.dirname(this.filePath), { recursive: true });
    await writeFile(this.filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  }

  private withWriteLock<T>(task: () => Promise<T>): Promise<T> {
    const next = this.writeQueue.then(task, task);
    this.writeQueue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  async getDishOverrides(): Promise<Map<string, DishOverrideData>> {
    const data = await this.readData();
    const map = new Map<string, DishOverrideData>();
    for (const [dishId, override] of Object.entries(data.dishOverrides)) {
      const parsed = parseStoredDishOverride(override);
      if (parsed !== undefined) map.set(dishId, parsed);
    }
    return map;
  }

  async getDishOverride(dishId: string): Promise<DishOverrideData | undefined> {
    const data = await this.readData();
    if (!Object.hasOwn(data.dishOverrides, dishId)) return undefined;
    return parseStoredDishOverride(data.dishOverrides[dishId]);
  }

  async setDishOverride(dishId: string, override: DishOverrideData): Promise<void> {
    await this.withWriteLock(async () => {
      const data = await this.readData();
      data.dishOverrides[dishId] = sanitizeDishOverrideData(override);
      await this.writeData(data);
    });
  }

  async deleteDishOverride(dishId: string): Promise<void> {
    await this.withWriteLock(async () => {
      const data = await this.readData();
      if (Object.hasOwn(data.dishOverrides, dishId)) {
        delete data.dishOverrides[dishId];
        await this.writeData(data);
      }
    });
  }

  async getDishVideoOverrides(): Promise<Map<string, StoredDishVideo[]>> {
    const data = await this.readData();
    const map = new Map<string, StoredDishVideo[]>();
    for (const [dishId, videos] of Object.entries(data.overrides)) {
      map.set(dishId, parseStoredVideos(videos));
    }
    return map;
  }

  async getDishVideoOverride(dishId: string): Promise<StoredDishVideo[] | undefined> {
    const data = await this.readData();
    if (!Object.hasOwn(data.overrides, dishId)) return undefined;
    return parseStoredVideos(data.overrides[dishId]);
  }

  async setDishVideoOverride(dishId: string, videos: readonly StoredDishVideo[]): Promise<void> {
    await this.withWriteLock(async () => {
      const data = await this.readData();
      data.overrides[dishId] = videos.map(sanitizeStoredVideo);
      await this.writeData(data);
    });
  }

  async listPendingSubmissions(): Promise<SubmissionRecord[]> {
    const data = await this.readData();
    return data.submissions
      .filter((record) => record.status === 'pendiente')
      .map((record) => ({ ...record }))
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.createdAt.localeCompare(b.createdAt));
  }

  async getPendingVideoKeysForDish(dishId: string): Promise<Set<string>> {
    const data = await this.readData();
    const keys = new Set<string>();
    for (const record of data.submissions) {
      if (record.dishId === dishId && record.status === 'pendiente') {
        keys.add(record.videoKey);
      }
    }
    return keys;
  }

  async getSubmissionById(id: string): Promise<SubmissionRecord | undefined> {
    const data = await this.readData();
    const found = data.submissions.find((record) => record.id === id);
    return found ? { ...found } : undefined;
  }

  async createSubmission(input: CreateSubmissionInput): Promise<CreateSubmissionResult> {
    return this.withWriteLock(async () => {
      const data = await this.readData();
      const hasPendingDuplicate = data.submissions.some(
        (record) =>
          record.dishId === input.dishId &&
          record.videoKey === input.videoKey &&
          record.status === 'pendiente',
      );
      if (hasPendingDuplicate) {
        return { ok: false, reason: 'duplicate_pending' };
      }

      const record: SubmissionRecord = {
        id: randomUUID(),
        dishId: input.dishId,
        url: input.url,
        videoKey: input.videoKey,
        platform: input.platform,
        creator: input.creator,
        email: input.email,
        marketingConsent: input.marketingConsent,
        status: 'pendiente',
        createdAt: input.createdAt,
      };
      if (input.profile !== undefined) record.profile = input.profile;
      if (input.note !== undefined) record.note = input.note;
      if (input.marketingConsentAt !== undefined) record.marketingConsentAt = input.marketingConsentAt;

      data.submissions.push(record);
      await this.writeData(data);
      return { ok: true, record: { ...record } };
    });
  }

  async markSubmissionStatus(
    id: string,
    status: 'aprobado' | 'rechazado',
    opts: MarkSubmissionStatusOptions,
  ): Promise<boolean> {
    return this.withWriteLock(async () => {
      const data = await this.readData();
      const record = data.submissions.find((entry) => entry.id === id);
      if (!record || record.status !== 'pendiente') return false;

      record.status = status;
      record.moderatedAt = opts.moderatedAt;
      if (opts.replacedVideoKey !== undefined) {
        record.replacedVideoKey = opts.replacedVideoKey;
      }
      await this.writeData(data);
      return true;
    });
  }

  async listRecentRateLimitTimestamps(ipHash: string, sinceIso: string): Promise<string[]> {
    const data = await this.readData();
    const sinceMs = Date.parse(sinceIso);
    return data.rateLimits
      .filter((entry) => entry.ipHash === ipHash && Date.parse(entry.createdAt) >= sinceMs)
      .map((entry) => entry.createdAt)
      .sort((a, b) => Date.parse(a) - Date.parse(b) || a.localeCompare(b));
  }

  async recordRateLimitHit(ipHash: string, createdAt: string): Promise<void> {
    await this.withWriteLock(async () => {
      const data = await this.readData();
      data.rateLimits.push({ ipHash, createdAt });
      await this.writeData(data);
    });
  }

  async listPendingRecipeSubmissions(): Promise<RecipeSubmissionRecord[]> {
    const data = await this.readData();
    return data.recipeSubmissions
      .filter((record) => record.status === 'pendiente')
      .map((record) => ({ ...record, tags: [...record.tags] }))
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.createdAt.localeCompare(b.createdAt));
  }

  async getRecipeSubmissionById(id: string): Promise<RecipeSubmissionRecord | undefined> {
    const data = await this.readData();
    const found = data.recipeSubmissions.find((record) => record.id === id);
    return found ? { ...found, tags: [...found.tags] } : undefined;
  }

  async createRecipeSubmission(input: CreateRecipeSubmissionInput): Promise<RecipeSubmissionRecord> {
    return this.withWriteLock(async () => {
      const data = await this.readData();
      const record: RecipeSubmissionRecord = {
        id: randomUUID(),
        name: input.name,
        tags: [...input.tags],
        servings: input.servings,
        totalMinutes: input.totalMinutes,
        difficulty: input.difficulty,
        ingredientsText: input.ingredientsText,
        stepsText: input.stepsText,
        creator: input.creator,
        email: input.email,
        marketingConsent: input.marketingConsent,
        status: 'pendiente',
        createdAt: input.createdAt,
      };
      if (input.description !== undefined) record.description = input.description;
      if (input.videoUrl !== undefined) record.videoUrl = input.videoUrl;
      if (input.profile !== undefined) record.profile = input.profile;
      if (input.marketingConsentAt !== undefined) record.marketingConsentAt = input.marketingConsentAt;

      data.recipeSubmissions.push(record);
      await this.writeData(data);
      return { ...record, tags: [...record.tags] };
    });
  }

  async markRecipeSubmissionStatus(
    id: string,
    status: 'aprobado' | 'rechazado',
    opts: { moderatedAt: string },
  ): Promise<boolean> {
    return this.withWriteLock(async () => {
      const data = await this.readData();
      const record = data.recipeSubmissions.find((entry) => entry.id === id);
      if (!record || record.status !== 'pendiente') return false;

      record.status = status;
      record.moderatedAt = opts.moderatedAt;
      await this.writeData(data);
      return true;
    });
  }

  async subscribeNewsletter(input: SubscribeNewsletterInput): Promise<SubscribeNewsletterResult> {
    return this.withWriteLock(async () => {
      const data = await this.readData();
      const exists = data.newsletterSubscribers.some(
        (entry) =>
          (entry.emailNormalized ?? normalizeSubscriberEmail(entry.email)) === input.emailNormalized,
      );
      if (exists) {
        return { ok: true, status: 'already_subscribed' };
      }
      data.newsletterSubscribers.push({
        id: randomUUID(),
        email: input.email,
        emailNormalized: input.emailNormalized,
        consentedAt: input.consentedAt,
        createdAt: input.createdAt,
      });
      await this.writeData(data);
      return { ok: true, status: 'created' };
    });
  }

  async listNewsletterSubscribers(): Promise<NewsletterSubscriberRecord[]> {
    const data = await this.readData();
    return data.newsletterSubscribers
      .map((entry) => ({
        id: entry.id,
        email: entry.email,
        consentedAt: entry.consentedAt,
        createdAt: entry.createdAt,
      }))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.createdAt.localeCompare(a.createdAt));
  }
}

let cachedStore: SubmissionsStore | undefined;

/**
 * Returns the active `SubmissionsStore`:
 * - `SupabaseSubmissionsStore` when `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set.
 * - `LocalFileSubmissionsStore` in `import.meta.env.DEV` when Supabase is not configured.
 * - `null` in production/build when Supabase is not configured (static builds skip overrides;
 *   server endpoints can return 503).
 */
export function getSubmissionsStore(): SubmissionsStore | null {
  const url = SUPABASE_URL?.trim();
  const serviceKey = SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (url && serviceKey) {
    cachedStore ??= new SupabaseSubmissionsStore(url, serviceKey);
    return cachedStore;
  }
  if (import.meta.env.DEV) {
    cachedStore ??= new LocalFileSubmissionsStore();
    return cachedStore;
  }
  return null;
}

const DEV_RATE_LIMIT_SALT = 'dev-local-rate-limit-salt';

/**
 * Hashes a client IP address with `RATE_LIMIT_SALT` using SHA-256 (RF-9).
 * Falls back to a fixed salt only in local development (`import.meta.env.DEV`).
 */
export function hashClientIp(ip: string): string {
  const configuredSalt = RATE_LIMIT_SALT?.trim();
  const salt = configuredSalt || (import.meta.env.DEV ? DEV_RATE_LIMIT_SALT : '');
  if (!salt) {
    throw new Error('RATE_LIMIT_SALT no está configurado.');
  }
  return createHash('sha256').update(`${ip.trim()}:${salt}`).digest('hex');
}

/**
 * Triggers the Vercel Deploy Hook via POST if `VERCEL_DEPLOY_HOOK_URL` is configured (RF-16, RF-17).
 * Best-effort: never throws on network/HTTP failures and never exposes the hook URL in errors.
 */
export async function triggerDeployHook(): Promise<DeployHookResult> {
  const hookUrl = VERCEL_DEPLOY_HOOK_URL?.trim();
  if (!hookUrl) {
    return { triggered: false, ok: false };
  }
  try {
    const response = await fetch(hookUrl, { method: 'POST' });
    if (!response.ok) {
      return { triggered: true, ok: false, error: `HTTP ${response.status}` };
    }
    return { triggered: true, ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error de red al disparar el despliegue';
    return { triggered: true, ok: false, error: message };
  }
}
