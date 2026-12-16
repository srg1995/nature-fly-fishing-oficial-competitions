-- =============================================================================
-- 0013 — Publicación de las mangas a los pescadores. Los pescadores solo ven
-- dónde pescan y a quién controlan en las mangas que el admin ha publicado
-- (mangas_visibles), y el admin solo puede publicar las siguientes cuando ha
-- cerrado (confirmado las plicas de) todas las ya publicadas (mangas_cerradas).
-- =============================================================================

ALTER TABLE competitions
  ADD COLUMN IF NOT EXISTS mangas_visibles INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS mangas_cerradas INTEGER NOT NULL DEFAULT 0;
