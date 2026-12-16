-- =============================================================================
-- 0015 — Finalización de la plica por el controlador. Cuando el controlador
-- termina de apuntar las capturas de su pescador en una manga, finaliza la
-- plica: ya no puede añadir más y el pescador puede aceptarla.
-- =============================================================================

CREATE TABLE IF NOT EXISTS plica_finalizaciones (
  competition_id UUID NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
  pescador_id    UUID NOT NULL REFERENCES participantes(id) ON DELETE CASCADE,
  manga          INTEGER NOT NULL,
  controlador_id UUID REFERENCES participantes(id) ON DELETE SET NULL,
  finalizada_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (competition_id, pescador_id, manga)
);
