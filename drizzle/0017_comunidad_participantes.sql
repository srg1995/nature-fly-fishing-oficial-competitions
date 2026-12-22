-- =============================================================================
-- 0017 — Comunidad autónoma de cada participante. En nacionales (obligatoria)
-- y open (opcional) se pide la comunidad en lugar de la provincia; en el resto
-- sigue saliendo de la provincia.
-- =============================================================================

ALTER TABLE participantes
  ADD COLUMN IF NOT EXISTS comunidad_autonoma_id INTEGER REFERENCES comunidades_autonomas(id) ON DELETE SET NULL;
