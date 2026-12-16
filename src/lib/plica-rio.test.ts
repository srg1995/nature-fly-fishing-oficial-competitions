import { describe, expect, it } from "vitest";
import {
  borrarPendiente,
  cambiarHora,
  capturasDe,
  claveCola,
  claveParticipantes,
  formatearHora,
  leerMedida,
  marcarSincronizadas,
  MAX_CAPTURAS_POR_ENVIO,
  nuevaCaptura,
  paraEnviar,
  parsearCola,
  pendientes,
  pulsarTecla,
  sincronizarPlicaRioSchema,
  type CapturaLocal,
} from "./plica-rio";

const P1 = "11111111-1111-4111-8111-111111111111";
const P2 = "22222222-2222-4222-8222-222222222222";
const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function captura(n: number, extra: Partial<CapturaLocal> = {}): CapturaLocal {
  return {
    ...nuevaCaptura(
      { pescadorId: P1, plica: "7", nombre: "Ana", manga: 1, longitudCm: 20 + n },
      uid(n),
      new Date(2026, 11, 16, 9, n)
    ),
    ...extra,
  };
}

describe("claves y hora", () => {
  it("genera claves por competición", () => {
    expect(claveCola("c1")).toBe("plica-rio:c1:capturas");
    expect(claveParticipantes("c1")).toBe("plica-rio:c1:participantes");
  });

  it("formatea HH:MM", () => {
    expect(formatearHora(new Date(2026, 0, 1, 7, 5))).toBe("07:05");
  });
});

describe("leerMedida", () => {
  it("lee enteros y decimales con coma o punto", () => {
    expect(leerMedida("23")).toBe(23);
    expect(leerMedida("23,5")).toBe(23.5);
    expect(leerMedida(" 23.5 ")).toBe(23.5);
  });

  it("rechaza entradas incompletas o fuera de rango", () => {
    expect(leerMedida("")).toBeNull();
    expect(leerMedida("23,")).toBeNull();
    expect(leerMedida("23,55")).toBeNull();
    expect(leerMedida("0")).toBeNull();
    expect(leerMedida("201")).toBeNull();
  });
});

describe("pulsarTecla", () => {
  it("añade dígitos y una sola coma", () => {
    expect(["2", "3", ",", "5"].reduce(pulsarTecla, "")).toBe("23,5");
    expect(pulsarTecla("23,5", ",")).toBe("23,5");
    expect(pulsarTecla("", ",")).toBe("");
  });

  it("limita a 3 enteros y 1 decimal", () => {
    expect(pulsarTecla("123", "4")).toBe("123");
    expect(pulsarTecla("23,5", "6")).toBe("23,5");
  });

  it("sustituye un cero inicial, borra e ignora otras teclas", () => {
    expect(pulsarTecla("0", "7")).toBe("7");
    expect(pulsarTecla("23,5", "⌫")).toBe("23,");
    expect(pulsarTecla("23", "x")).toBe("23");
  });
});

describe("cola local", () => {
  it("crea capturas pendientes con hora", () => {
    const c = captura(3);
    expect(c).toMatchObject({ uid: uid(3), hora: "09:03", sincronizada: false, longitudCm: 23 });
  });

  it("parsea la cola guardada y descarta basura", () => {
    const buena = captura(1);
    expect(parsearCola(JSON.stringify([buena, { foo: 1 }]))).toEqual([buena]);
    expect(parsearCola(null)).toEqual([]);
    expect(parsearCola("no es json")).toEqual([]);
    expect(parsearCola('{"a":1}')).toEqual([]);
  });

  it("prepara el envío solo con pendientes y sin campos locales", () => {
    const cola = [captura(1), captura(2, { sincronizada: true })];
    expect(pendientes(cola)).toHaveLength(1);
    expect(paraEnviar(cola)).toEqual([
      { uid: uid(1), pescadorId: P1, manga: 1, longitudCm: 21, hora: "09:01" },
    ]);
  });

  it("limita el tamaño de cada envío", () => {
    const cola = Array.from({ length: MAX_CAPTURAS_POR_ENVIO + 5 }, (_, i) => captura(i));
    expect(paraEnviar(cola)).toHaveLength(MAX_CAPTURAS_POR_ENVIO);
  });

  it("marca sincronizadas y solo borra pendientes", () => {
    let cola = [captura(1), captura(2)];
    cola = marcarSincronizadas(cola, [uid(1)]);
    expect(cola.map((c) => c.sincronizada)).toEqual([true, false]);
    expect(borrarPendiente(cola, uid(1))).toHaveLength(2);
    expect(borrarPendiente(cola, uid(2))).toHaveLength(1);
  });

  it("corrige la hora solo de pendientes y con formato válido", () => {
    const cola = [captura(1), captura(2, { sincronizada: true })];
    expect(cambiarHora(cola, uid(1), "10:45")[0].hora).toBe("10:45");
    expect(cambiarHora(cola, uid(2), "10:45")[1].hora).toBe("09:02");
    expect(cambiarHora(cola, uid(1), "25:00")[0].hora).toBe("09:01");
  });

  it("filtra por pescador y manga, más recientes primero", () => {
    const cola = [captura(1), captura(2), captura(3, { pescadorId: P2 }), captura(4, { manga: 2 })];
    expect(capturasDe(cola, P1, 1).map((c) => c.uid)).toEqual([uid(2), uid(1)]);
  });
});

describe("sincronizarPlicaRioSchema", () => {
  it("valida el envío", () => {
    expect(sincronizarPlicaRioSchema.safeParse({ capturas: paraEnviar([captura(1)]) }).success).toBe(true);
    expect(sincronizarPlicaRioSchema.safeParse({ capturas: [] }).success).toBe(false);
    expect(
      sincronizarPlicaRioSchema.safeParse({ capturas: [{ ...paraEnviar([captura(1)])[0], hora: "9h" }] }).success
    ).toBe(false);
  });
});
