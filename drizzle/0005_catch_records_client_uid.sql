-- =============================================================================
-- 0005 — Plica digital a pie de río: identificador generado en el móvil.
-- Permite reenviar capturas tomadas sin cobertura sin duplicarlas.
-- =============================================================================

ALTER TABLE catch_records
  ADD COLUMN IF NOT EXISTS client_uid UUID;

CREATE UNIQUE INDEX IF NOT EXISTS catch_records_client_uid_key
  ON catch_records (client_uid);
