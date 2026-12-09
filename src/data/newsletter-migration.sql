-- Migración independiente para Supabase (Postgres) — Spec 012 (Newsletter)
-- Ejecutar una sola vez en el editor SQL del proyecto Supabase.
-- RLS activado sin políticas públicas (`anon`): solo `service_role` (servidor) puede leer y escribir.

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
