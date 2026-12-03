/**
 * Bridge between Astro and the pure catalog logic (plan, section 5). Not pure: it reads the
 * `dishes`, `nutrition` and `legal` collections, the photos in src/assets/dishes/ and the
 * server-only variables of astro:env. All the rules live in src/lib/catalog.ts and
 * src/lib/legal.ts; this file only wires them up.
 *
 * - Any error in the nutrition table, in a published dish or in the legal information throws ONE
 *   Error with every error (spec 001 RF-22, RF-25; spec 002 RF-5, RF-12, RF-29; spec 004 RF-12,
 *   RF-14, RF-16, RF-18): it makes `astro build` fail and shows Astro's error screen in
 *   `astro dev`. Table errors count even with only drafts. Legal drafts and a missing owner only
 *   block `astro build` without the local verification mode (ALLOW_DRAFT_LEGAL=1).
 * - Drafts are shown only in `astro dev` (RF-27, RF-28): `astro build` and `astro preview`
 *   are the published site.
 */
import { getCollection, type CollectionEntry } from 'astro:content';
import { ALLOW_DRAFT_LEGAL, LEGAL_OWNER_EMAIL, LEGAL_OWNER_NAME, VERCEL } from 'astro:env/server';
import type { ImageMetadata } from 'astro';
import { mergeDishOverrides } from '../lib/admin-dish';
import {
  formatAllErrors,
  selectVisibleDishes,
  validateCatalog,
  type Catalog,
  type DraftDish,
} from '../lib/catalog';
import type { Dish } from '../lib/dish-schema';
import {
  isVerificationMode,
  legalBuildIssues,
  validateLegalTexts,
  validateOwner,
  type LegalId,
  type LegalText,
  type Owner,
} from '../lib/legal';
import { validateFoodTable, type FoodIndex } from '../lib/nutrition-table';
import { mergeDishVideos, type StoredDishVideo } from '../lib/submissions';
import { watchUrl } from '../lib/video-url';
import type { Video } from '../lib/videos';
import { getSubmissionsStore } from './submissions-store';

/** Photos of the dishes, keyed by file name (e.g. "pollo-teriyaki.jpg"). */
const photoModules = import.meta.glob<ImageMetadata>('/src/assets/dishes/*.{jpg,jpeg,png,webp}', {
  eager: true,
  import: 'default',
});
const photos = new Map(
  Object.entries(photoModules).map(([path, image]) => [path.slice(path.lastIndexOf('/') + 1), image]),
);

const includeDrafts = import.meta.env.DEV;

/** The validated site: catalog of dishes plus the legal texts and the owner's data (spec 004). */
export type Site = {
  catalog: Catalog;
  foods: FoodIndex;
  legal: {
    texts: Map<LegalId, LegalText>;
    owner: Owner;
    entries: CollectionEntry<'legal'>[];
  };
};

let sitePromise: Promise<Site> | undefined;

/**
 * Validates the nutrition table, the dishes and the legal texts together (plan 004, section 4)
 * and throws ONE Error with every error (spec 001 RF-25, spec 004 RF-12, RF-14, RF-16, RF-18).
 * The owner's name and e-mail are read from astro:env (server secrets) and are never part of the
 * message (RF-15).
 */
async function readSite(): Promise<Site> {
  const legalEntries = await getCollection('legal');
  const { texts, issues: textIssues } = validateLegalTexts(
    legalEntries.map(({ id, data }) => ({ id, data })),
  );
  const { owner, issues: ownerIssues } = validateOwner({
    name: LEGAL_OWNER_NAME,
    email: LEGAL_OWNER_EMAIL,
  });
  const legalErrors = legalBuildIssues({
    issues: [...textIssues, ...ownerIssues],
    texts,
    isDev: import.meta.env.DEV,
    verificationMode: isVerificationMode(ALLOW_DRAFT_LEGAL),
    onVercel: VERCEL === '1',
  });

  // data/nutrition/foods.yaml: no entry = no file (RF-6); its data may be anything (RF-7).
  const table = await getCollection('nutrition');
  const foods = validateFoodTable(table[0]?.data, { exists: table.length > 0 });
  const entries = await getCollection('dishes');
  let rawEntries = entries.map(({ id, data }) => ({ id, data }));
  const store = getSubmissionsStore();
  if (store !== null) {
    const [dishOverrides, videoOverrides] = await Promise.all([
      store.getDishOverrides(),
      store.getDishVideoOverrides(),
    ]);
    rawEntries = mergeDishOverrides(rawEntries, dishOverrides);
    rawEntries = mergeDishVideos(rawEntries, videoOverrides);
  }
  const catalog = validateCatalog(rawEntries, new Set(photos.keys()), foods);
  if (legalErrors.length > 0 || foods.errors.length > 0 || catalog.errors.length > 0) {
    throw new Error(
      `Hay datos no válidos.\n${formatAllErrors(foods.errors, catalog.errors, legalErrors)}`,
    );
  }
  return { catalog, foods: foods.index, legal: { texts, owner, entries: legalEntries } };
}

/** Validated once per build (or per dev request cycle) and reused by every page. */
export function loadSite(): Promise<Site> {
  if (import.meta.env.DEV) return readSite(); // dev: re-read so edits to the content show up
  sitePromise ??= readSite();
  return sitePromise;
}

/** Dishes for the listing, sorted by name; drafts only in `astro dev`. */
export async function getVisibleDishes(): Promise<(Dish | DraftDish)[]> {
  return selectVisibleDishes((await loadSite()).catalog, { includeDrafts });
}

/** A visible dish by its id (file name), or `undefined` if it does not exist or is hidden. */
export async function getDish(id: string): Promise<Dish | DraftDish | undefined> {
  return (await getVisibleDishes()).find((dish) => dish.id === id);
}

/** The image of a photo file name already validated by the catalog. */
export function getPhoto(fileName: string): ImageMetadata | undefined {
  return photos.get(fileName);
}

function videoToStoredDishVideo(video: Video): StoredDishVideo {
  const stored: StoredDishVideo = {
    url: watchUrl(video.url),
    creator: video.creator,
  };
  if (video.profile !== undefined) stored.profile = video.profile;
  return stored;
}

export type PublishedDishVideoSummary = {
  id: string;
  name: string;
  videos: StoredDishVideo[];
};

/** Published dishes only (never drafts), sorted by name. */
export async function getPublishedDishes(): Promise<Dish[]> {
  return [...(await loadSite()).catalog.published];
}

/**
 * Published dishes with their latest effective videos (YAML + live store overrides),
 * keyed by `dishId`. Reads fresh overrides from the store when available so on-demand
 * routes (`/enviar-video`, `/moderar`) never act on stale warm-instance data.
 */
export async function getPublishedDishIdsAndVideos(): Promise<Map<string, PublishedDishVideoSummary>> {
  const published = (await loadSite()).catalog.published;
  const store = getSubmissionsStore();
  const overrides = store !== null ? await store.getDishVideoOverrides() : undefined;
  const result = new Map<string, PublishedDishVideoSummary>();
  for (const dish of published) {
    const videos = overrides?.get(dish.id) ?? dish.videos.map(videoToStoredDishVideo);
    result.set(dish.id, { id: dish.id, name: dish.name, videos });
  }
  return result;
}

/**
 * Effective published videos for a single published dish (live store override if present,
 * otherwise YAML videos), or `undefined` if `dishId` does not exist or is a draft.
 */
export async function getEffectiveDishVideos(dishId: string): Promise<StoredDishVideo[] | undefined> {
  const dish = (await loadSite()).catalog.published.find((entry) => entry.id === dishId);
  if (!dish) return undefined;
  const store = getSubmissionsStore();
  if (store !== null) {
    const override = await store.getDishVideoOverride(dishId);
    if (override !== undefined) return override;
  }
  return dish.videos.map(videoToStoredDishVideo);
}
