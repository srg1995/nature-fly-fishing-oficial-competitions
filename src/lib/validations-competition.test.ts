import { describe, expect, it } from "vitest";
import {
  MODALIDADES_COMPETICION,
  NIVELES_COMPETICION,
  createCompetitionSchema,
  esModalidadCompeticion,
  esModalidadDuos,
  esNivelCompeticion,
  modalidadLabel,
  generateSlug,
  territorioDeNivel,
  updateCompetitionSchema,
} from "./validations-competition";

const base = {
  nombre: "Campeonato Nacional",
  slug: "campeonato-nacional",
  fechaInicio: "2026-05-01",
  fechaFin: "2026-05-03",
};

describe("createCompetitionSchema", () => {
  it("acepta una competición nacional sin territorio", () => {
    const r = createCompetitionSchema.parse({ ...base, nivel: "nacional" });
    expect(r.totalMangas).toBe(4);
    expect(r.estado).toBe("borrador");
  });

  it("acepta social y open sin territorio y los rechaza con territorio", () => {
    for (const nivel of ["social", "open"]) {
      const r = createCompetitionSchema.parse({ ...base, nivel });
      expect(r.comunidadAutonomaId).toBeNull();
      expect(r.provinciaId).toBeNull();
      expect(
        createCompetitionSchema.safeParse({ ...base, nivel, comunidadAutonomaId: 1 }).success
      ).toBe(false);
    }
  });

  it("exige comunidad en autonómica y provincia en provincial", () => {
    expect(createCompetitionSchema.safeParse({ ...base, nivel: "autonomica" }).success).toBe(false);
    expect(
      createCompetitionSchema.safeParse({ ...base, nivel: "autonomica", comunidadAutonomaId: 3 }).success
    ).toBe(true);
    expect(
      createCompetitionSchema.safeParse({ ...base, nivel: "provincial", comunidadAutonomaId: 3 }).success
    ).toBe(false);
    expect(
      createCompetitionSchema.safeParse({
        ...base,
        nivel: "provincial",
        comunidadAutonomaId: 3,
        provinciaId: 7,
      }).success
    ).toBe(true);
  });

  it("rechaza fecha fin anterior al inicio", () => {
    const r = createCompetitionSchema.safeParse({
      ...base,
      nivel: "nacional",
      fechaFin: "2026-04-01",
    });
    expect(r.success).toBe(false);
  });

  it("rechaza slugs inválidos", () => {
    expect(
      createCompetitionSchema.safeParse({ ...base, nivel: "nacional", slug: "Mal Slug" }).success
    ).toBe(false);
  });
});

describe("updateCompetitionSchema", () => {
  it("permite actualizaciones parciales", () => {
    expect(updateCompetitionSchema.safeParse({ estado: "en_curso" }).success).toBe(true);
    expect(updateCompetitionSchema.safeParse({ estado: "otro" }).success).toBe(false);
  });
});

describe("generateSlug", () => {
  it("normaliza acentos y símbolos", () => {
    expect(generateSlug("Campeonato Nacional Salmónidos", "VI")).toBe(
      "campeonato-nacional-salmonidos-vi"
    );
  });

  it("queda vacío si no hay nombre ni edición útiles", () => {
    expect(generateSlug("")).toBe("");
    expect(generateSlug("¡¡¡")).toBe("");
  });
});

describe("niveles de competición", () => {
  it("lista los cinco niveles en orden", () => {
    expect(NIVELES_COMPETICION).toEqual(["nacional", "autonomica", "provincial", "social", "open"]);
  });

  it("reconoce solo los niveles válidos", () => {
    expect(esNivelCompeticion("social")).toBe(true);
    expect(esNivelCompeticion("open")).toBe(true);
    expect(esNivelCompeticion("local")).toBe(false);
  });

  it("indica el territorio que exige cada nivel", () => {
    expect(territorioDeNivel("nacional")).toBe("ninguno");
    expect(territorioDeNivel("social")).toBe("ninguno");
    expect(territorioDeNivel("open")).toBe("ninguno");
    expect(territorioDeNivel("autonomica")).toBe("comunidad");
    expect(territorioDeNivel("provincial")).toBe("provincia");
  });
});

describe("modalidades de competición", () => {
  it("tiene las cuatro modalidades con su nombre", () => {
    expect(MODALIDADES_COMPETICION.map((m) => modalidadLabel[m])).toEqual([
      "Salmónidos mosca",
      "Salmónidos lance",
      "Salmónidos mosca dúos",
      "Salmónidos lance dúos",
    ]);
  });

  it("solo acepta esas modalidades", () => {
    expect(esModalidadCompeticion("salmonidos_lance")).toBe(true);
    expect(esModalidadCompeticion("lance_mosca_duos")).toBe(false);
    expect(createCompetitionSchema.parse({ ...base, nivel: "nacional" }).modalidad).toBe("salmonidos_mosca");
    expect(
      createCompetitionSchema.safeParse({ ...base, nivel: "nacional", modalidad: "carpfishing" }).success
    ).toBe(false);
  });

  it("distingue las de dúos", () => {
    expect(esModalidadDuos("salmonidos_mosca_duos")).toBe(true);
    expect(esModalidadDuos("salmonidos_lance_duos")).toBe(true);
    expect(esModalidadDuos("salmonidos_mosca")).toBe(false);
  });
});

describe("mapa y tramos", () => {
  it("son opcionales y se normalizan al crear", () => {
    const sin = createCompetitionSchema.parse({ ...base, nivel: "nacional" });
    expect(sin.mapaUrl).toBeNull();
    expect(sin.tramosMapa).toEqual([]);
    const con = createCompetitionSchema.parse({
      ...base,
      nivel: "nacional",
      tramosMapa: [{ nombre: "T1", aparcamiento: "42.5, -5.8" }],
    });
    expect(con.tramosMapa).toEqual([{ nombre: "T1", tramo: null, aparcamiento: "42.5,-5.8" }]);
  });

  it("al actualizar otra cosa no se tocan", () => {
    expect(updateCompetitionSchema.parse({ estado: "en_curso" })).toEqual({ estado: "en_curso" });
    expect(updateCompetitionSchema.safeParse({ mapaUrl: "https://malo.com" }).success).toBe(false);
  });
});
