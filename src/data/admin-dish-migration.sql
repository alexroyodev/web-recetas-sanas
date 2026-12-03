-- Migración incremental para Supabase (Postgres) — Spec 011
-- Ejecutar una sola vez en el editor SQL de proyectos Supabase existentes.
-- Almacena ediciones completas de recetas realizadas desde el panel privado `/moderar/editar/<id>`.

CREATE TABLE IF NOT EXISTS dish_overrides (
  dish_id TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE dish_overrides ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL ON TABLE public.dish_overrides TO service_role;
