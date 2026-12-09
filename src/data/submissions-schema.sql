-- Esquema de referencia para Supabase (Postgres) — Spec 005
-- Ejecutar una sola vez en el editor SQL del proyecto Supabase.
-- Todas las tablas tienen RLS activado sin políticas públicas (`anon`):
-- solo `service_role` (servidor) puede leer y escribir.

CREATE TABLE IF NOT EXISTS video_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dish_id TEXT NOT NULL,
  url TEXT NOT NULL,
  video_key TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('youtube', 'tiktok', 'instagram')),
  creator TEXT NOT NULL,
  profile TEXT,
  email TEXT NOT NULL,
  note TEXT,
  marketing_consent BOOLEAN NOT NULL DEFAULT FALSE,
  marketing_consent_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'aprobado', 'rechazado')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  moderated_at TIMESTAMPTZ,
  replaced_video_key TEXT
);

-- Evita duplicados concurrentes mientras hay un envío pendiente para el mismo plato y vídeo.
CREATE UNIQUE INDEX IF NOT EXISTS idx_video_submissions_pending_unique
  ON video_submissions (dish_id, video_key)
  WHERE status = 'pendiente';

-- Ordenación rápida de la cola de moderación (más antiguos primero).
CREATE INDEX IF NOT EXISTS idx_video_submissions_status_created
  ON video_submissions (status, created_at);

-- Vídeos aprobados efectivos por plato (lista de 0 a 3 objetos { url, creator, profile? }).
-- Nunca almacena correo, nota ni consentimiento.
CREATE TABLE IF NOT EXISTS dish_video_overrides (
  dish_id TEXT PRIMARY KEY,
  videos JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Registro mínimo de envíos por hash de IP (con sal de servidor) para el límite por tiempo.
CREATE TABLE IF NOT EXISTS submission_rate_limits (
  id BIGSERIAL PRIMARY KEY,
  ip_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_submission_rate_limits_ip_created
  ON submission_rate_limits (ip_hash, created_at);

-- Seguridad: activar RLS sin políticas públicas; solo service_role omite RLS.
ALTER TABLE video_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE dish_video_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE submission_rate_limits ENABLE ROW LEVEL SECURITY;

-- Permisos explícitos para service_role (y ninguno para anon/authenticated).
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL ON TABLE public.video_submissions, public.dish_video_overrides, public.submission_rate_limits TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- Propuestas de recetas nuevas desde cero — Spec 010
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

-- Ordenación rápida de la cola de moderación de recetas (más antiguas primero).
CREATE INDEX IF NOT EXISTS idx_recipe_submissions_status_created
  ON recipe_submissions (status, created_at);

ALTER TABLE recipe_submissions ENABLE ROW LEVEL SECURITY;

GRANT ALL ON TABLE public.recipe_submissions TO service_role;

-- Ediciones completas de recetas desde el panel de administración — Spec 011
CREATE TABLE IF NOT EXISTS dish_overrides (
  dish_id TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE dish_overrides ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL ON TABLE public.dish_overrides TO service_role;

-- Suscriptores de la newsletter — Spec 012
CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  email_normalized TEXT NOT NULL UNIQUE,
  consented_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE newsletter_subscribers ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL ON TABLE public.newsletter_subscribers TO service_role;
