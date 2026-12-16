-- =============================================================================
-- 0006 — Roles por competición y credenciales de pescadores.
--   * competition_admins: qué admins gestionan cada competición.
--   * competitions.codigo_acceso: prefijo del usuario de los pescadores.
--   * participantes.usuario / password_hash / credenciales_at: acceso del
--     pescador a su competición.
--   * Los roles 'organizador' y 'juez' dejan de usarse: pasan a 'admin'.
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS competition_admins (
  competition_id UUID NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
  user_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (competition_id, user_id)
);

CREATE INDEX IF NOT EXISTS competition_admins_user_id_idx
  ON competition_admins (user_id);

-- Código de acceso: 4 caracteres hexadecimales al azar para las existentes.
ALTER TABLE competitions
  ADD COLUMN IF NOT EXISTS codigo_acceso VARCHAR(12);

UPDATE competitions
SET codigo_acceso = substr(md5(id::text || random()::text), 1, 4)
WHERE codigo_acceso IS NULL;

ALTER TABLE competitions
  ALTER COLUMN codigo_acceso SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS competitions_codigo_acceso_key
  ON competitions (codigo_acceso);

ALTER TABLE participantes
  ADD COLUMN IF NOT EXISTS usuario VARCHAR(40),
  ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255),
  ADD COLUMN IF NOT EXISTS credenciales_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS participantes_usuario_key
  ON participantes (usuario);

-- Los organizadores pasan a admin de las competiciones que organizaban.
INSERT INTO competition_admins (competition_id, user_id)
SELECT c.id, c.organizador_user_id
FROM competitions c
JOIN users u ON u.id = c.organizador_user_id
WHERE u.rol IN ('organizador', 'admin')
ON CONFLICT DO NOTHING;

UPDATE users SET rol = 'admin' WHERE rol IN ('organizador', 'juez');

ALTER TABLE users ALTER COLUMN rol SET DEFAULT 'admin';

COMMIT;
