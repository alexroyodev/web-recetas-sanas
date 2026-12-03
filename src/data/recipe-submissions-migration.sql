-- Migración para proyectos Supabase existentes — Spec 010 (Propuesta de recetas nuevas)
-- Ejecutar una sola vez en el editor SQL del proyecto Supabase.
-- RLS activado sin políticas públicas (`anon`): solo `service_role` (servidor) puede leer y escribir.

CREATE TABLE IF NOT EXISTS recipe_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  servings INTEGER NOT NULL,
  total_minutes INTEGER NOT NULL,
  difficulty TEXT NOT NULL,
  ingredients_text TEXT NOT NULL,
  steps_text TEXT NOT NULL,
  video_url TEXT,
  creator TEXT NOT NULL,
  profile TEXT,
  email TEXT NOT NULL,
  marketing_consent BOOLEAN NOT NULL DEFAULT FALSE,
  marketing_consent_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'aprobado', 'rechazado')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  moderated_at TIMESTAMPTZ
);

-- Ordenación rápida de la cola de moderación (más antiguas primero).
CREATE INDEX IF NOT EXISTS idx_recipe_submissions_status_created
  ON recipe_submissions (status, created_at);

-- Seguridad: activar RLS sin políticas públicas; solo service_role omite RLS.
ALTER TABLE recipe_submissions ENABLE ROW LEVEL SECURITY;

-- Permisos explícitos para service_role (y ninguno para anon/authenticated).
GRANT ALL ON TABLE public.recipe_submissions TO service_role;
