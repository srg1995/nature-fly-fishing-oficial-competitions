-- =============================================================================
-- 0011 — Lotes del sorteo. Cada lote dice, para cada manga, un tramo y si en
-- ella se pesca o se controla (al que pesca en ese tramo). El pescador tiene
-- el mismo lote toda la competición; se le asigna en el sorteo.
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS lotes (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  competition_id UUID NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
  numero         INTEGER NOT NULL CHECK (numero > 0),
  -- [{ "manga": 1, "tramo": "2", "rol": "pesca" | "control" }, ...]
  mangas         JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (competition_id, numero)
);

CREATE INDEX IF NOT EXISTS lotes_competition_id_idx ON lotes (competition_id);

ALTER TABLE participantes
  ADD COLUMN IF NOT EXISTS lote_id UUID REFERENCES lotes(id) ON DELETE SET NULL;

COMMIT;
