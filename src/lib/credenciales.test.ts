import { describe, expect, it } from "vitest";
import {
  ALFABETO_LEGIBLE,
  aleatorioSeguro,
  enlaceLoginConCredenciales,
  esCodigoAccesoValido,
  esUsuarioDePescador,
  formarUsuario,
  generarCodigoAcceso,
  generarPassword,
  leerCredencialesDeHash,
  normalizarPlica,
  normalizarUsuario,
  planificarCredenciales,
} from "./credenciales";

/** Generador fijo: devuelve 0, 1, 2… para que el resultado sea predecible. */
const secuencia = (n: number) => Array.from({ length: n }, (_, i) => i);

describe("generación aleatoria", () => {
  it("genera contraseñas de 6 caracteres legibles", () => {
    expect(generarPassword(secuencia)).toBe("abcdef");
    const password = generarPassword();
    expect(password).toHaveLength(6);
    expect([...password].every((c) => ALFABETO_LEGIBLE.includes(c))).toBe(true);
  });

  it("no usa caracteres que se confunden al leer", () => {
    for (const c of "01ilo") expect(ALFABETO_LEGIBLE).not.toContain(c);
  });

  it("genera códigos de acceso de 4 caracteres válidos", () => {
    expect(generarCodigoAcceso(secuencia)).toBe("abcd");
    expect(esCodigoAccesoValido(generarCodigoAcceso())).toBe(true);
  });

  it("el generador seguro respeta el rango", () => {
    const valores = aleatorioSeguro(50, 7);
    expect(valores).toHaveLength(50);
    expect(valores.every((v) => v >= 0 && v < 7)).toBe(true);
  });
});

describe("código de acceso", () => {
  it("acepta de 2 a 12 minúsculas o números", () => {
    expect(esCodigoAccesoValido("kz")).toBe(true);
    expect(esCodigoAccesoValido("leon2026")).toBe(true);
    expect(esCodigoAccesoValido("k")).toBe(false);
    expect(esCodigoAccesoValido("KZT4")).toBe(false);
    expect(esCodigoAccesoValido("kz-4")).toBe(false);
    expect(esCodigoAccesoValido("a".repeat(13))).toBe(false);
  });
});

describe("usuario del pescador", () => {
  it("rellena las plicas numéricas a 3 cifras", () => {
    expect(normalizarPlica("7")).toBe("007");
    expect(normalizarPlica("007")).toBe("007");
    expect(normalizarPlica(" 0012 ")).toBe("012");
    expect(normalizarPlica("1234")).toBe("1234");
  });

  it("limpia las plicas con letras y rechaza las vacías", () => {
    expect(normalizarPlica("A-12")).toBe("a12");
    expect(normalizarPlica("  ")).toBeNull();
    expect(normalizarPlica("--")).toBeNull();
  });

  it("forma el usuario con el código y la plica", () => {
    expect(formarUsuario("kzt4", "7")).toBe("kzt4-007");
    expect(formarUsuario("kzt4", "")).toBeNull();
  });

  it("distingue email de staff y usuario de pescador", () => {
    expect(esUsuarioDePescador("kzt4-007")).toBe(true);
    expect(esUsuarioDePescador("ana@club.es")).toBe(false);
  });

  it("normaliza lo que teclea el pescador", () => {
    expect(normalizarUsuario(" KZT4 - 007 ")).toBe("kzt4-007");
  });
});

describe("planificarCredenciales", () => {
  it("asigna usuario a cada pescador con plica única", () => {
    const plan = planificarCredenciales("kzt4", [
      { id: "1", nombre: "Ana", plica: "7" },
      { id: "2", nombre: "Luis", plica: "12" },
    ]);
    expect(plan.errores).toEqual([]);
    expect(plan.asignables.map((a) => a.usuario)).toEqual(["kzt4-007", "kzt4-012"]);
  });

  it("señala plicas vacías y repetidas (7 y 007 son la misma)", () => {
    const plan = planificarCredenciales("kzt4", [
      { id: "1", nombre: "Ana", plica: "7" },
      { id: "2", nombre: "Luis", plica: "007" },
      { id: "3", nombre: "Eva", plica: "" },
      { id: "4", nombre: "Pío", plica: "3" },
    ]);
    expect(plan.asignables.map((a) => a.id)).toEqual(["4"]);
    expect(plan.errores).toEqual([
      "Eva: no tiene nº de plica",
      "Plica 7 repetida: Ana, Luis",
    ]);
  });
});

describe("enlace del QR", () => {
  it("lleva las credenciales tras el # y se pueden leer de vuelta", () => {
    const enlace = enlaceLoginConCredenciales("https://app.es/", "kzt4-007", "ab3k9x");
    expect(enlace).toBe("https://app.es/login#u=kzt4-007&p=ab3k9x");
    expect(leerCredencialesDeHash(new URL(enlace).hash)).toEqual({
      usuario: "kzt4-007",
      password: "ab3k9x",
    });
  });

  it("ignora un # sin credenciales completas", () => {
    expect(leerCredencialesDeHash("")).toBeNull();
    expect(leerCredencialesDeHash("#u=kzt4-007")).toBeNull();
  });
});
