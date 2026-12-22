import { describe, expect, it } from "vitest";
import {
  ALFABETO_LEGIBLE,
  aleatorioSeguro,
  asignarUsuarios,
  baseUsuario,
  enlaceLoginConCredenciales,
  esUsuarioDePescador,
  generarCodigoAcceso,
  generarPassword,
  generarUsuario,
  leerCredencialesDeHash,
  normalizarUsuario,
} from "./credenciales";

/** Generador fijo: devuelve 0, 1, 2… para que el resultado sea predecible. */
const secuencia = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Generador que devuelve las cifras indicadas, una tanda por llamada. */
function tandas(...valores: number[][]) {
  let i = 0;
  return (n: number) => valores[i++ % valores.length].slice(0, n);
}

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

  it("genera códigos de competición de 4 caracteres", () => {
    expect(generarCodigoAcceso(secuencia)).toBe("abcd");
    expect(generarCodigoAcceso()).toMatch(/^[a-z2-9]{4}$/);
  });

  it("el generador seguro respeta el rango", () => {
    const valores = aleatorioSeguro(50, 7);
    expect(valores).toHaveLength(50);
    expect(valores.every((v) => v >= 0 && v < 7)).toBe(true);
  });
});

describe("usuario del pescador", () => {
  it("usa la primera palabra del nombre sin tildes ni símbolos", () => {
    expect(baseUsuario("José Luis")).toBe("jose");
    expect(baseUsuario("  Íñigo ")).toBe("inigo");
    expect(baseUsuario("María-José")).toBe("mariajose");
    expect(baseUsuario("¡¡")).toBe("pescador");
  });

  it("añade 4 cifras y evita los usuarios ocupados", () => {
    expect(generarUsuario("Ana", new Set(), tandas([4, 8, 2, 1]))).toBe("ana-4821");
    const ocupados = new Set(["ana-4821"]);
    expect(generarUsuario("Ana", ocupados, tandas([4, 8, 2, 1], [0, 0, 0, 7]))).toBe("ana-0007");
  });

  it("falla si no encuentra un usuario libre", () => {
    expect(() => generarUsuario("Ana", new Set(["ana-0000"]), () => [0, 0, 0, 0])).toThrow(/usuario libre/);
  });

  it("conserva el usuario que ya tiene y no repite entre participantes", () => {
    const ocupados = new Set<string>();
    const asignados = asignarUsuarios(
      [
        { id: "1", nombre: "Ana", usuario: "ana-1111" },
        { id: "2", nombre: "Ana", usuario: null },
        { id: "3", nombre: "Ana", usuario: null },
      ],
      ocupados,
      tandas([1, 1, 1, 1], [2, 2, 2, 2], [2, 2, 2, 2], [3, 3, 3, 3])
    );
    expect(asignados.map((a) => a.usuario)).toEqual(["ana-1111", "ana-2222", "ana-3333"]);
    expect(ocupados.has("ana-3333")).toBe(true);
  });

  it("distingue email de staff y usuario de pescador", () => {
    expect(esUsuarioDePescador("ana-4821")).toBe(true);
    expect(esUsuarioDePescador("ana@club.es")).toBe(false);
  });

  it("normaliza lo que teclea el pescador", () => {
    expect(normalizarUsuario(" ANA - 4821 ")).toBe("ana-4821");
  });
});

describe("enlace del QR", () => {
  it("lleva las credenciales tras el # y se pueden leer de vuelta", () => {
    const enlace = enlaceLoginConCredenciales("https://app.es/", "ana-4821", "ab3k9x");
    expect(enlace).toBe("https://app.es/login#u=ana-4821&p=ab3k9x");
    expect(leerCredencialesDeHash(new URL(enlace).hash)).toEqual({
      usuario: "ana-4821",
      password: "ab3k9x",
    });
  });

  it("ignora un # sin credenciales completas", () => {
    expect(leerCredencialesDeHash("")).toBeNull();
    expect(leerCredencialesDeHash("#u=ana-4821")).toBeNull();
  });
});
