-- =============================================================================
-- 0009 — Provincia (opcional) de cada participante. La comunidad autónoma no
-- se guarda: sale de la provincia.
-- =============================================================================

ALTER TABLE participantes
  ADD COLUMN IF NOT EXISTS provincia_id INTEGER REFERENCES provincias(id) ON DELETE SET NULL;
