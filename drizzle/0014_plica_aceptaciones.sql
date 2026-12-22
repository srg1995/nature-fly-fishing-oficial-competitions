-- =============================================================================
-- 0014 — Aceptación de la plica por el pescador. En cada manga que pesca, el
-- pescador acepta la plica que le ha hecho su controlador. Se guarda una
-- huella de las capturas aceptadas: si cambian después, la aceptación deja de
-- valer y la organización lo ve.
-- =============================================================================

CREATE TABLE IF NOT EXISTS plica_aceptaciones (
  competition_id UUID NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
  pescador_id    UUID NOT NULL REFERENCES participantes(id) ON DELETE CASCADE,
  manga          INTEGER NOT NULL,
  huella         TEXT NOT NULL,
  aceptada_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (competition_id, pescador_id, manga)
);
