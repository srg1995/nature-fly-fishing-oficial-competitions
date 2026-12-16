import { describe, expect, it } from "vitest";
import {
  createCatchSchema,
  createParticipanteSchema,
  createUserSchema,
  loginSchema,
} from "./validations";

const uuid = "123e4567-e89b-12d3-a456-426614174000";

describe("createParticipanteSchema", () => {
  it("aplica valores por defecto", () => {
    const r = createParticipanteSchema.parse({ nombre: "Juan" });
    expect(r).toMatchObject({ turno: "A", club: "", plica: "" });
  });

  it("rechaza nombres cortos y turnos inválidos", () => {
    expect(createParticipanteSchema.safeParse({ nombre: "J" }).success).toBe(false);
    expect(
      createParticipanteSchema.safeParse({ nombre: "Juan", turno: "C" }).success
    ).toBe(false);
  });
});

describe("createCatchSchema", () => {
  const base = { pescadorId: uuid, manga: 1, longitudCm: 25 };

  it("acepta una captura mínima válida", () => {
    expect(createCatchSchema.parse(base).valida).toBe(true);
  });

  it("valida longitud, manga, hora y uuid", () => {
    expect(createCatchSchema.safeParse({ ...base, longitudCm: 0 }).success).toBe(false);
    expect(createCatchSchema.safeParse({ ...base, longitudCm: 201 }).success).toBe(false);
    expect(createCatchSchema.safeParse({ ...base, manga: 11 }).success).toBe(false);
    expect(createCatchSchema.safeParse({ ...base, hora: "9:5" }).success).toBe(false);
    expect(createCatchSchema.safeParse({ ...base, hora: "09:05" }).success).toBe(true);
    expect(createCatchSchema.safeParse({ ...base, pescadorId: "x" }).success).toBe(false);
  });
});

describe("loginSchema", () => {
  it("acepta email o usuario y exige contraseña de 6+ caracteres", () => {
    expect(loginSchema.parse({ email: "a@b.es", password: "123456" })).toEqual({
      usuario: "a@b.es",
      password: "123456",
    });
    expect(loginSchema.parse({ usuario: " kzt4-007 ", password: "abc234" }).usuario).toBe("kzt4-007");
    expect(loginSchema.safeParse({ password: "123456" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@b.es", password: "123" }).success).toBe(false);
  });
});

describe("createUserSchema", () => {
  it("solo crea admins: no permite super_admin ni roles antiguos", () => {
    const base = { email: "a@b.es", nombre: "Ana", password: "123456" };
    expect(createUserSchema.parse(base).rol).toBe("admin");
    expect(createUserSchema.safeParse({ ...base, rol: "juez" }).success).toBe(false);
    expect(createUserSchema.safeParse({ ...base, rol: "super_admin" }).success).toBe(false);
  });
});
