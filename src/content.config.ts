/**
 * Content collections. The `dishes` schema is deliberately LAX (plan, decision 1): it accepts
 * ANY content, so no file can break the collection on its own. Drafts may be incomplete
 * (RF-29) and every error of every dish must be reported together, in Spanish (RF-25,
 * RNF-1); the real validation runs in `validateCatalog` (src/lib/catalog.ts), called from
 * src/data/catalog.ts. Not even "is an object" is checked here: Astro would stop at that
 * file with an English error and hide the errors of the other dishes. An empty YAML reaches
 * the catalog as `undefined` (Astro 7 `parseYaml`), a lone text or a list as that value.
 */
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const dishes = defineCollection({
  // One YAML file per dish; the id is the file name without extension (plan, decision 9),
  // so the address is /platos/<file name>/. A `slug` field in the data never changes it.
  // Only .yaml (plan, decision 6): also accepting .yml would let pollo.yaml and pollo.yml
  // share an id, and Astro would silently drop one of them.
  loader: glob({
    pattern: '*.yaml',
    base: './src/content/dishes',
    generateId: ({ entry }) => entry.replace(/\.ya?ml$/i, ''),
  }),
  schema: z.unknown(),
});

export const collections = { dishes };
