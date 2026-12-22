-- =============================================================================
-- 0019 — Mapa de la competición y punto de cada tramo.
-- `mapa_url` es el enlace al mapa general (Google My Maps o Google Maps).
-- `tramos_mapa` guarda, por tramo, su punto y su aparcamiento:
--   [{ "nombre": "T1", "tramo": "42.5,-5.8" | "https://…" | null, "aparcamiento": … }]
-- `tramos` (la lista de nombres) no se toca: las competiciones existentes
-- siguen igual, con sus tramos sin punto hasta que el admin los rellene.
-- =============================================================================

ALTER TABLE competitions ADD COLUMN IF NOT EXISTS mapa_url TEXT;
ALTER TABLE competitions ADD COLUMN IF NOT EXISTS tramos_mapa JSONB NOT NULL DEFAULT '[]'::jsonb;
