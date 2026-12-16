import { describe, expect, it } from "vitest";
import {
  adminsAsignables,
  filtrarAdminIds,
  competicionDeRuta,
  esApiPermitidaParaPescador,
  esPescador,
  esRutaSoloSuperAdmin,
  esSuperAdmin,
  filtroCompeticionesDeSesion,
  inicioDeSesion,
  sesionPescadorVigente,
} from "./acceso";
import type { JwtPayload } from "./auth-server";

const ID = "3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90";

function sesion(rol: JwtPayload["rol"], extra: Partial<JwtPayload> = {}): JwtPayload {
  return { sub: "u1", email: "a@b.es", nombre: "A", rol, iat: 1000, exp: 2000, ...extra };
}

describe("competicionDeRuta", () => {
  it("reconoce rutas de una competición en el panel y en la API", () => {
    expect(competicionDeRuta(`/panel/competiciones/${ID}`)).toEqual({ tipo: "panel", competitionId: ID });
    expect(competicionDeRuta(`/panel/competiciones/${ID}/capturas`)).toEqual({ tipo: "panel", competitionId: ID });
    expect(competicionDeRuta(`/api/competiciones/${ID}/stats`)).toEqual({ tipo: "api", competitionId: ID });
  });

  it("ignora el resto de rutas", () => {
    expect(competicionDeRuta("/panel/competiciones")).toBeNull();
    expect(competicionDeRuta("/panel/competiciones/nueva")).toBeNull();
    expect(competicionDeRuta(`/competiciones/${ID}`)).toBeNull();
    expect(competicionDeRuta(`/panel/competiciones/${ID}x`)).toBeNull();
  });
});

describe("roles", () => {
  it("identifica superadmin y pescador", () => {
    expect(esSuperAdmin(sesion("super_admin"))).toBe(true);
    expect(esSuperAdmin(sesion("admin"))).toBe(false);
    expect(esSuperAdmin(null)).toBe(false);
    expect(esPescador(sesion("pescador"))).toBe(true);
    expect(esPescador(null)).toBe(false);
  });

  it("manda a cada uno a su inicio", () => {
    expect(inicioDeSesion(sesion("pescador"))).toBe("/pescador");
    expect(inicioDeSesion(sesion("admin"))).toBe("/panel");
  });

  it("reserva al superadmin la creación de competiciones y los usuarios", () => {
    expect(esRutaSoloSuperAdmin("/panel/competiciones/nueva")).toBe(true);
    expect(esRutaSoloSuperAdmin("/panel/usuarios")).toBe(true);
    expect(esRutaSoloSuperAdmin("/panel/usuarios/x")).toBe(true);
    expect(esRutaSoloSuperAdmin("/panel/competiciones")).toBe(false);
  });

  it("el pescador solo llama a la API de login y pública", () => {
    expect(esApiPermitidaParaPescador("/api/auth/logout")).toBe(true);
    expect(esApiPermitidaParaPescador("/api/public/competiciones")).toBe(true);
    expect(esApiPermitidaParaPescador(`/api/competiciones/${ID}/capturas`)).toBe(false);
  });

  it("filtra el listado de competiciones del admin", () => {
    expect(filtroCompeticionesDeSesion(sesion("super_admin"))).toEqual({});
    expect(filtroCompeticionesDeSesion(sesion("admin"))).toEqual({ adminUserId: "u1" });
  });
});

describe("sesionPescadorVigente", () => {
  const pescador = sesion("pescador", { competitionId: ID, iat: 1_000 });
  const vigente = {
    competitionId: ID,
    credencialesAt: new Date(999_500),
    estadoCompeticion: "en_curso",
  };

  it("vale si la competición sigue activa y la contraseña no ha cambiado", () => {
    expect(sesionPescadorVigente(pescador, vigente)).toBe(true);
  });

  it("deja de valer al regenerar la contraseña", () => {
    expect(sesionPescadorVigente(pescador, { ...vigente, credencialesAt: new Date(1_005_000) })).toBe(false);
    expect(sesionPescadorVigente(pescador, { ...vigente, credencialesAt: null })).toBe(false);
  });

  it("deja de valer al archivar, al cambiar de competición o si no existe", () => {
    expect(sesionPescadorVigente(pescador, { ...vigente, estadoCompeticion: "archivada" })).toBe(false);
    expect(sesionPescadorVigente(pescador, { ...vigente, competitionId: "otra" })).toBe(false);
    expect(sesionPescadorVigente(pescador, null)).toBe(false);
  });
});

describe("admins asignables", () => {
  const usuarios = [
    { id: "s", rol: "super_admin" },
    { id: "a", rol: "admin" },
    { id: "o", rol: "organizador" },
    { id: "j", rol: "juez" },
  ];

  it("solo ofrece admins, no superadmins", () => {
    expect(adminsAsignables(usuarios).map((u) => u.id)).toEqual(["a", "o", "j"]);
  });

  it("descarta ids que no son admins y los repetidos", () => {
    expect(filtrarAdminIds(["a", "s", "x", "a", "j"], usuarios)).toEqual(["a", "j"]);
  });
});
