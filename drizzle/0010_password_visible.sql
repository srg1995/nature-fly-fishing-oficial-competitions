-- =============================================================================
-- 0010 — Contraseña del pescador en texto plano para que el admin la vea en la
-- tabla de participantes y pueda reimprimirla (decidido por el usuario: son
-- contraseñas de una sola competición que ya se entregan en papel).
-- El login sigue comprobando password_hash (bcrypt).
-- =============================================================================

ALTER TABLE participantes
  ADD COLUMN IF NOT EXISTS password_visible VARCHAR(50);
