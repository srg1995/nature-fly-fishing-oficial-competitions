-- =============================================================================
-- 0012 — Un lote por participante: ningún lote puede tener dos pescadores.
-- =============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS participantes_lote_id_key
  ON participantes (lote_id)
  WHERE lote_id IS NOT NULL;
