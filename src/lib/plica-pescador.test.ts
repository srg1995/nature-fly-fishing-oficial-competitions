import { describe, expect, it } from "vitest";
import { capturasAjenas, estadoAceptacion, huellaPlica, puedeAceptar, puedeAnotar, puedeFinalizar } from "./plica-pescador";
import type { MangaDelPescador } from "./publicacion-mangas";

const mangas: MangaDelPescador[] = [
  { manga: 1, visible: true, rol: "pesca", tramo: "2", leControla: "Luis" },
  { manga: 2, visible: true, rol: "control", tramo: "3", controlaA: "Luis", controlaAId: "b" },
  { manga: 3, visible: true, rol: "control", tramo: "5", controlaA: null, controlaAId: null },
  { manga: 4, visible: false },
];
const abierta = { enCurso: true, cerradas: 0 };

describe("puedeAnotar", () => {
  it("en la manga que controla, con el pescador de su tramo", () => {
    expect(puedeAnotar(2, mangas, abierta)).toEqual({ ok: true, tramo: "3", controladoId: "b", controladoNombre: "Luis" });
  });

  it("no en las que pesca, ocultas, sin pescador, cerradas o fuera de curso", () => {
    expect(puedeAnotar(1, mangas, abierta)).toEqual({ ok: false, motivo: "En esa manga no controlas a nadie" });
    expect(puedeAnotar(4, mangas, abierta)).toEqual({ ok: false, motivo: "Esa manga todavía no está publicada" });
    expect(puedeAnotar(9, mangas, abierta)).toEqual({ ok: false, motivo: "Esa manga todavía no está publicada" });
    expect(puedeAnotar(3, mangas, abierta)).toEqual({ ok: false, motivo: "Nadie pesca en el tramo que controlas" });
    expect(puedeAnotar(2, mangas, { enCurso: true, cerradas: 2 })).toEqual({
      ok: false,
      motivo: "La manga 2 ya está cerrada por la organización",
    });
    expect(puedeAnotar(2, mangas, { enCurso: false, cerradas: 0 })).toEqual({
      ok: false,
      motivo: "La competición no está en curso",
    });
  });
});

describe("puedeAceptar", () => {
  it("solo en las mangas que pesca y abiertas", () => {
    expect(puedeAceptar(1, mangas, abierta, true)).toEqual({ ok: true });
    expect(puedeAceptar(2, mangas, abierta, true)).toEqual({ ok: false, motivo: "En esa manga no pescas" });
    expect(puedeAceptar(4, mangas, abierta, true).ok).toBe(false);
    expect(puedeAceptar(1, mangas, { enCurso: true, cerradas: 1 }, true).ok).toBe(false);
  });

  it("no hasta que el controlador la finaliza", () => {
    expect(puedeAceptar(1, mangas, abierta, false)).toEqual({
      ok: false,
      motivo: "Tu controlador todavía no ha finalizado la plica",
    });
  });
});

describe("puedeFinalizar", () => {
  it("con todo enviado y sin finalizar", () => {
    expect(puedeFinalizar(false, 0)).toEqual({ ok: true });
    expect(puedeFinalizar(true, 0)).toEqual({ ok: false, motivo: "La plica ya está finalizada" });
    expect(puedeFinalizar(false, 2).ok).toBe(false);
  });
});

describe("capturasAjenas", () => {
  it("detecta capturas de otro pescador o de otra manga", () => {
    expect(capturasAjenas([{ pescadorId: "b", manga: 2 }], "b", 2)).toBe(false);
    expect(capturasAjenas([{ pescadorId: "c", manga: 2 }], "b", 2)).toBe(true);
    expect(capturasAjenas([{ pescadorId: "b", manga: 1 }], "b", 2)).toBe(true);
  });
});

describe("huella y aceptación", () => {
  const capturas = [
    { id: "x", longitudCm: "23.5", valida: true },
    { id: "y", longitudCm: 30, valida: true },
  ];

  it("la huella no depende del orden ni del formato del número", () => {
    expect(huellaPlica(capturas)).toBe(huellaPlica([{ id: "y", longitudCm: "30.0", valida: true }, capturas[0]]));
    expect(huellaPlica([])).toBe("vacia");
  });

  it("pendiente, aceptada o cambiada después de aceptarla", () => {
    const huella = huellaPlica(capturas);
    expect(estadoAceptacion(null, capturas)).toBe("pendiente");
    expect(estadoAceptacion(huella, capturas)).toBe("aceptada");
    expect(estadoAceptacion(huella, [...capturas, { id: "z", longitudCm: 20, valida: true }])).toBe("cambiada");
    expect(estadoAceptacion(huella, [capturas[0], { ...capturas[1], valida: false }])).toBe("cambiada");
    expect(estadoAceptacion(huella, [capturas[0], { ...capturas[1], longitudCm: 31 }])).toBe("cambiada");
  });
});
