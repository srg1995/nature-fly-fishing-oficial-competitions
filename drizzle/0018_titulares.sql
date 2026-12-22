-- =============================================================================
-- 0018 — Titulares de cada comunidad en las competiciones nacionales: como
-- mucho 4 por comunidad, y solo ellos puntúan en la clasificación por comunidad.
-- =============================================================================

ALTER TABLE participantes
  ADD COLUMN IF NOT EXISTS titular BOOLEAN NOT NULL DEFAULT false;
