import { describe, expect, it } from "vitest";
import {
  buscarPorPlica,
  MAX_MEDIDAS_POR_PLICA,
  normalizarPlica,
  parsearMedidas,
  resumirPlica,
} from "./plica";

describe("parsearMedidas", () => {
  it("acepta espacios, saltos de línea y otros separadores", () => {
    expect(parsearMedidas("23 31\n18;40/22+19|25")).toEqual({
      medidas: [23, 31, 18, 40, 22, 19, 25],
      errores: [],
    });
  });

  it("devuelve lista vacía con texto vacío", () => {
    expect(parsearMedidas("   ")).toEqual({ medidas: [], errores: [] });
  });

  it("rechaza decimales: las medidas son en cm enteros", () => {
    const r = parsearMedidas("23,5 18.2 30");
    expect(r.medidas).toEqual([30]);
    expect(r.errores).toEqual([
      '"23,5": las medidas son en centímetros enteros',
      '"18.2": las medidas son en centímetros enteros',
    ]);
  });

  it("señala tokens no numéricos y fuera de rango", () => {
    const r = parsearMedidas("20 abc 0 250 21");
    expect(r.medidas).toEqual([20, 21]);
    expect(r.errores).toHaveLength(3);
    expect(r.errores[0]).toContain("abc");
    expect(r.errores[1]).toContain("fuera de rango");
  });

  it("limita el número de capturas", () => {
    const texto = Array.from({ length: MAX_MEDIDAS_POR_PLICA + 1 }, () => "20").join(" ");
    expect(parsearMedidas(texto).errores).toEqual([`Máximo ${MAX_MEDIDAS_POR_PLICA} capturas por plica`]);
  });
});

describe("normalizarPlica / buscarPorPlica", () => {
  const participantes = [
    { id: "a", plica: "007" },
    { id: "b", plica: "12b" },
    { id: "c", plica: "0" },
  ];

  it("normaliza ceros, espacios y mayúsculas", () => {
    expect(normalizarPlica(" 0 07 ")).toBe("7");
    expect(normalizarPlica("12b")).toBe("12B");
    expect(normalizarPlica("000")).toBe("0");
  });

  it("encuentra al participante por su plica", () => {
    expect(buscarPorPlica(participantes, "7")?.id).toBe("a");
    expect(buscarPorPlica(participantes, "12B")?.id).toBe("b");
    expect(buscarPorPlica(participantes, "00")?.id).toBe("c");
  });

  it("devuelve null si no existe o está vacía", () => {
    expect(buscarPorPlica(participantes, "99")).toBeNull();
    expect(buscarPorPlica(participantes, "  ")).toBeNull();
  });
});

describe("resumirPlica", () => {
  it("resume capturas, tallas y puntos", () => {
    expect(resumirPlica([23.5, 18, 30])).toEqual({
      capturas: 3,
      tallaMinima: 2,
      menores: 1,
      totalCm: 71.5,
      mejorPieza: 30,
      puntos: 570 + 15 + 700,
    });
  });

  it("plica vacía", () => {
    expect(resumirPlica([])).toEqual({
      capturas: 0,
      tallaMinima: 0,
      menores: 0,
      totalCm: 0,
      mejorPieza: 0,
      puntos: 0,
    });
  });
});
