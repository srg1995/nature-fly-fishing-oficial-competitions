import { describe, expect, it } from "vitest";
import {
  buscarComunidadId,
  buscarProvinciaId,
  esDocumentoValido,
  esFechaNacimientoValida,
  normalizarDocumento,
  normalizarFechaNacimiento,
  siguienteNumeroInscripcion,
} from "./participante";

describe("documento de identidad", () => {
  it("normaliza espacios, puntos, guiones y minúsculas", () => {
    expect(normalizarDocumento(" 12.345.678-z ")).toBe("12345678Z");
  });

  it("valida la letra del DNI", () => {
    expect(esDocumentoValido("12345678Z")).toBe(true);
    expect(esDocumentoValido("12345678z")).toBe(true);
    expect(esDocumentoValido("12345678A")).toBe(false);
    expect(esDocumentoValido("1234567Z")).toBe(false);
    expect(esDocumentoValido("hola")).toBe(false);
  });

  it("valida la letra del NIE", () => {
    expect(esDocumentoValido("X1234567L")).toBe(true);
    expect(esDocumentoValido("Y1234567X")).toBe(true);
    expect(esDocumentoValido("Z1234567R")).toBe(true);
    expect(esDocumentoValido("X1234567A")).toBe(false);
    expect(esDocumentoValido("X12345678L")).toBe(false);
  });
});

describe("fecha de nacimiento", () => {
  it("acepta AAAA-MM-DD y DD/MM/AAAA", () => {
    expect(normalizarFechaNacimiento("1985-03-07")).toBe("1985-03-07");
    expect(normalizarFechaNacimiento("7/3/1985")).toBe("1985-03-07");
    expect(normalizarFechaNacimiento("07-03-1985")).toBe("1985-03-07");
  });

  it("acepta fechas de Excel como número o como Date", () => {
    expect(normalizarFechaNacimiento(31113)).toBe("1985-03-07");
    expect(normalizarFechaNacimiento(new Date(1985, 2, 7))).toBe("1985-03-07");
    expect(normalizarFechaNacimiento(new Date("no"))).toBeNull();
  });

  it("rechaza fechas imposibles o vacías", () => {
    expect(normalizarFechaNacimiento("31/02/1990")).toBeNull();
    expect(normalizarFechaNacimiento("")).toBeNull();
    expect(normalizarFechaNacimiento(null)).toBeNull();
  });

  it("exige una fecha entre 1900 y hoy", () => {
    const hoy = new Date("2026-12-16");
    expect(esFechaNacimientoValida("1985-03-07", hoy)).toBe(true);
    expect(esFechaNacimientoValida("1899-12-31", hoy)).toBe(false);
    expect(esFechaNacimientoValida("2027-01-01", hoy)).toBe(false);
  });
});

describe("siguienteNumeroInscripcion", () => {
  it("da el siguiente al mayor número usado", () => {
    expect(siguienteNumeroInscripcion([])).toBe("1");
    expect(siguienteNumeroInscripcion(["1", "007", "3"])).toBe("8");
    expect(siguienteNumeroInscripcion(["A-1", "", "2"])).toBe("3");
  });
});

describe("buscarProvinciaId", () => {
  const provincias = [
    { id: 24, nombre: "León" },
    { id: 33, nombre: "Asturias" },
  ];

  it("encuentra la provincia sin distinguir tildes ni mayúsculas", () => {
    expect(buscarProvinciaId("  LEON ", provincias)).toBe(24);
    expect(buscarProvinciaId("asturias", provincias)).toBe(33);
  });

  it("devuelve null si no se indica provincia", () => {
    expect(buscarProvinciaId("   ", provincias)).toBeNull();
  });

  it("devuelve undefined si la provincia no existe", () => {
    expect(buscarProvinciaId("Atlántida", provincias)).toBeUndefined();
  });
});

describe("buscarComunidadId", () => {
  const comunidades = [
    { id: 7, nombre: "Castilla y León" },
    { id: 13, nombre: "Madrid, Comunidad de" },
  ];

  it("encuentra la comunidad por su nombre oficial o el corto", () => {
    expect(buscarComunidadId("castilla y leon", comunidades)).toBe(7);
    expect(buscarComunidadId("Madrid, Comunidad de", comunidades)).toBe(13);
    expect(buscarComunidadId(" MADRID ", comunidades)).toBe(13);
  });

  it("devuelve null si está vacía y undefined si no existe", () => {
    expect(buscarComunidadId("", comunidades)).toBeNull();
    expect(buscarComunidadId("Atlántida", comunidades)).toBeUndefined();
  });
});
