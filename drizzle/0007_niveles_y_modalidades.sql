-- =============================================================================
-- 0007 — Niveles social y open, y las cuatro modalidades de competición.
-- Ninguno de los dos lleva comunidad ni provincia, como nacional.
-- =============================================================================

ALTER TYPE nivel_competicion ADD VALUE IF NOT EXISTS 'social';
ALTER TYPE nivel_competicion ADD VALUE IF NOT EXISTS 'open';

-- Se compara con nivel::text porque un valor de enum recién añadido no puede
-- usarse en la misma transacción en la que se crea.
ALTER TABLE competitions
  DROP CONSTRAINT IF EXISTS competitions_nivel_territorio_check;

ALTER TABLE competitions
  ADD CONSTRAINT competitions_nivel_territorio_check CHECK (
    (nivel::text IN ('nacional', 'social', 'open')
      AND comunidad_autonoma_id IS NULL AND provincia_id IS NULL)
    OR (nivel::text = 'autonomica'
      AND comunidad_autonoma_id IS NOT NULL AND provincia_id IS NULL)
    OR (nivel::text = 'provincial'
      AND comunidad_autonoma_id IS NOT NULL AND provincia_id IS NOT NULL)
  );

-- =============================================================================
-- Modalidades: solo cuatro valores posibles.
-- La antigua 'lance_mosca_duos' pasa a 'salmonidos_lance_duos'.
-- =============================================================================

UPDATE competitions
SET modalidad = 'salmonidos_lance_duos'
WHERE modalidad NOT IN (
  'salmonidos_mosca', 'salmonidos_lance', 'salmonidos_mosca_duos', 'salmonidos_lance_duos'
);

ALTER TABLE competitions
  ALTER COLUMN modalidad SET DEFAULT 'salmonidos_mosca';

ALTER TABLE competitions
  DROP CONSTRAINT IF EXISTS competitions_modalidad_check;

ALTER TABLE competitions
  ADD CONSTRAINT competitions_modalidad_check CHECK (
    modalidad IN ('salmonidos_mosca', 'salmonidos_lance', 'salmonidos_mosca_duos', 'salmonidos_lance_duos')
  );
