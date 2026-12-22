import { describe, expect, it } from "vitest";
import { MAX_TITULARES, campoTerritorio, errorTitular, territorioObligatorio, territorioParaNivel, usaTitulares } from "./territorio";

describe("territorio del participante según el nivel", () => {
  it("pide provincia en social, provincial y autonómica", () => {
    for (const nivel of ["social", "provincial", "autonomica"] as const) {
      expect(campoTerritorio(nivel)).toBe("provincia");
      expect(territorioObligatorio(nivel)).toBe(false);
    }
  });

  it("pide comunidad en nacional (obligatoria) y open (opcional)", () => {
    expect(campoTerritorio("nacional")).toBe("comunidad");
    expect(campoTerritorio("open")).toBe("comunidad");
    expect(territorioObligatorio("nacional")).toBe(true);
    expect(territorioObligatorio("open")).toBe(false);
  });

  it("en provincia descarta la comunidad", () => {
    expect(territorioParaNivel("provincial", { provinciaId: 24, comunidadAutonomaId: 8 })).toEqual({
      ok: true,
      datos: { provinciaId: 24, comunidadAutonomaId: null },
    });
    expect(territorioParaNivel("social", { provinciaId: null, comunidadAutonomaId: null })).toEqual({
      ok: true,
      datos: { provinciaId: null, comunidadAutonomaId: null },
    });
  });

  it("en comunidad descarta la provincia", () => {
    expect(territorioParaNivel("nacional", { provinciaId: 24, comunidadAutonomaId: 8 })).toEqual({
      ok: true,
      datos: { provinciaId: null, comunidadAutonomaId: 8 },
    });
  });

  it("la comunidad falta: error en nacional, vale en open", () => {
    const sin = { provinciaId: 24, comunidadAutonomaId: null };
    expect(territorioParaNivel("nacional", sin).ok).toBe(false);
    expect(territorioParaNivel("open", sin)).toEqual({
      ok: true,
      datos: { provinciaId: null, comunidadAutonomaId: null },
    });
  });
});

describe("titulares de cada comunidad", () => {
  const existentes = [
    { id: "a", comunidadAutonomaId: 7, titular: true },
    { id: "b", comunidadAutonomaId: 7, titular: true },
    { id: "c", comunidadAutonomaId: 7, titular: true },
    { id: "d", comunidadAutonomaId: 7, titular: true },
    { id: "e", comunidadAutonomaId: 7, titular: false },
    { id: "f", comunidadAutonomaId: 13, titular: true },
  ];

  it("solo en nacionales", () => {
    expect(usaTitulares("nacional")).toBe(true);
    expect(usaTitulares("open")).toBe(false);
    expect(errorTitular("open", { comunidadAutonomaId: 7, titular: true }, [])).toMatch(/nacionales/);
  });

  it("no titular siempre vale", () => {
    expect(errorTitular("social", { comunidadAutonomaId: null, titular: false }, existentes)).toBeNull();
  });

  it("pide comunidad", () => {
    expect(errorTitular("nacional", { comunidadAutonomaId: null, titular: true }, [])).toMatch(/comunidad/);
  });

  it(`como mucho ${MAX_TITULARES} por comunidad`, () => {
    expect(errorTitular("nacional", { id: "e", comunidadAutonomaId: 7, titular: true }, existentes)).toMatch(/ya tiene 4/);
    expect(errorTitular("nacional", { comunidadAutonomaId: 13, titular: true }, existentes)).toBeNull();
    // Uno de los 4 que ya es titular puede guardarse otra vez.
    expect(errorTitular("nacional", { id: "a", comunidadAutonomaId: 7, titular: true }, existentes)).toBeNull();
  });
});
