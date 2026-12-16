-- =============================================================================
-- 0008 — Datos de alta de los participantes: apellidos, DNI/NIE, nº de
-- licencia, nº de federativa y fecha de nacimiento. El DNI no se repite
-- dentro de una competición.
-- =============================================================================

ALTER TABLE participantes
  ADD COLUMN IF NOT EXISTS apellidos VARCHAR(255) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS dni VARCHAR(20),
  ADD COLUMN IF NOT EXISTS numero_licencia VARCHAR(50) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS numero_federativa VARCHAR(50) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS fecha_nacimiento DATE;

CREATE UNIQUE INDEX IF NOT EXISTS participantes_competition_dni_key
  ON participantes (competition_id, dni);
