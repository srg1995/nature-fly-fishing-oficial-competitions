-- =============================================================================
-- 0016 — Pescadores de alta competición (AC). Se marca en el alta, a mano o
-- desde la plantilla de Excel, y sale en la clasificación.
-- =============================================================================

ALTER TABLE participantes
  ADD COLUMN IF NOT EXISTS alta_competicion BOOLEAN NOT NULL DEFAULT false;
