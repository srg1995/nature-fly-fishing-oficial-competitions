import { describe, expect, it } from "vitest";
import {
  enlaceRuta,
  enlaceVer,
  leerFormularioMapa,
  leerMapaUrl,
  leerPunto,
  puntoDeTramo,
  unirTramos,
  urlEmbebida,
} from "./mapas";

const MY_MAPS = "https://www.google.com/maps/d/viewer?mid=abc123&ll=42.5298%2C-5.8483&z=12";

describe("leerPunto", () => {
  it("normaliza coordenadas y deja vacío lo vacío", () => {
    expect(leerPunto(" 42.5298, -5.8483 ")).toEqual({ ok: true, valor: "42.5298,-5.8483" });
    expect(leerPunto("42.5298 -5.8483")).toEqual({ ok: true, valor: "42.5298,-5.8483" });
    expect(leerPunto("  ")).toEqual({ ok: true, valor: null });
  });

  it("acepta los enlaces de Google Maps, también los cortos", () => {
    for (const url of [
      "https://maps.app.goo.gl/AbCd",
      "https://goo.gl/maps/AbCd",
      "https://maps.google.com/?q=42.5,-5.8",
      "https://www.google.es/maps/place/Sitio",
    ]) {
      expect(leerPunto(url)).toEqual({ ok: true, valor: url });
    }
  });

  it("rechaza coordenadas imposibles y enlaces que no son de Google Maps", () => {
    for (const malo of [
      "95, 10",
      "42, 200",
      "aparcamiento del puente",
      "javascript:alert(1)",
      "http://www.google.com/maps",
      "https://www.google.com/search?q=maps",
      "https://goo.gl/otro",
      "https://google.com.malo.com/maps",
      "https://www.google.com@malo.com/maps",
    ]) {
      expect(leerPunto(malo).ok, malo).toBe(false);
    }
  });
});

describe("leerMapaUrl", () => {
  it("acepta un enlace de mapa o nada, pero no coordenadas", () => {
    expect(leerMapaUrl(MY_MAPS)).toEqual({ ok: true, valor: MY_MAPS });
    expect(leerMapaUrl("")).toEqual({ ok: true, valor: null });
    expect(leerMapaUrl("42.5,-5.8").ok).toBe(false);
  });
});

describe("enlaces", () => {
  it("abre la ruta hasta unas coordenadas", () => {
    expect(enlaceRuta("42.5,-5.8")).toBe("https://www.google.com/maps/dir/?api=1&destination=42.5%2C-5.8");
    expect(enlaceVer("42.5,-5.8")).toBe("https://www.google.com/maps/search/?api=1&query=42.5%2C-5.8");
  });

  it("saca la ruta del sitio marcado en el enlace, no del centro de la pantalla", () => {
    const sitio = "https://www.google.com/maps/place/X/@42.1,-5.1,15z/data=!3d42.5!4d-5.8";
    expect(enlaceRuta(sitio)).toContain("destination=42.5%2C-5.8");
    expect(enlaceVer(sitio)).toBe(sitio);
  });

  it("usa el enlace tal cual si no se sabe el punto", () => {
    expect(enlaceRuta("https://maps.app.goo.gl/AbCd")).toBe("https://maps.app.goo.gl/AbCd");
  });
});

describe("urlEmbebida", () => {
  it("convierte un mapa de My Maps en su versión para iframe", () => {
    expect(urlEmbebida(MY_MAPS)).toBe("https://www.google.com/maps/d/embed?mid=abc123&ll=42.5298%2C-5.8483&z=12");
    expect(urlEmbebida("https://www.google.com/maps/d/u/0/edit?mid=abc123")).toBe(
      "https://www.google.com/maps/d/embed?mid=abc123"
    );
  });

  it("no embebe otros enlaces", () => {
    expect(urlEmbebida(null)).toBeNull();
    expect(urlEmbebida("https://maps.app.goo.gl/AbCd")).toBeNull();
    expect(urlEmbebida("https://www.google.com/maps/d/viewer")).toBeNull();
  });
});

describe("tramos", () => {
  const t1 = { nombre: "T 1", tramo: "42.5,-5.8", aparcamiento: null };
  const t2 = { nombre: "T2", tramo: null, aparcamiento: null };

  it("busca el punto por nombre y solo si tiene alguno", () => {
    expect(puntoDeTramo([t1, t2], "t1")).toBe(t1);
    expect(puntoDeTramo([t1, t2], "T2")).toBeNull();
    expect(puntoDeTramo([t1, t2], "T3")).toBeNull();
    expect(puntoDeTramo([t1, t2], undefined)).toBeNull();
  });

  it("une las listas sin repetir ni perder los puntos", () => {
    expect(unirTramos([t1], ["T1", " T2 ", ""], ["t2", "T3"])).toEqual([
      t1,
      t2,
      { nombre: "T3", tramo: null, aparcamiento: null },
    ]);
  });
});

describe("leerFormularioMapa", () => {
  const formulario = (tramosMapa: unknown, mapaUrl = "") => {
    const f = new FormData();
    f.set("mapaUrl", mapaUrl);
    f.set("tramosMapa", typeof tramosMapa === "string" ? tramosMapa : JSON.stringify(tramosMapa));
    return f;
  };

  it("devuelve el mapa, los tramos con sus puntos y la lista de nombres", () => {
    expect(
      leerFormularioMapa(formulario([{ nombre: " T1 ", tramo: null, aparcamiento: "42.5, -5.8" }], MY_MAPS))
    ).toEqual({
      ok: true,
      mapaUrl: MY_MAPS,
      tramosMapa: [{ nombre: "T1", tramo: null, aparcamiento: "42.5,-5.8" }],
      tramos: ["T1"],
    });
    expect(leerFormularioMapa(new FormData())).toEqual({ ok: true, mapaUrl: null, tramosMapa: [], tramos: [] });
  });

  it("dice en qué tramo está el fallo", () => {
    const r = leerFormularioMapa(formulario([{ nombre: "T1" }, { nombre: "T2", tramo: "nada" }]));
    expect(r).toEqual({ ok: false, error: expect.stringMatching(/^Tramo 2 de la lista: Pega un enlace/) });
  });

  it("rechaza repetidos, nombres vacíos, mapas ajenos y JSON roto", () => {
    expect(leerFormularioMapa(formulario([{ nombre: "T1" }, { nombre: "t 1" }]))).toEqual({
      ok: false,
      error: "El tramo t 1 está repetido",
    });
    expect(leerFormularioMapa(formulario([{ nombre: " " }])).ok).toBe(false);
    expect(leerFormularioMapa(formulario([], "https://malo.com/maps")).ok).toBe(false);
    expect(leerFormularioMapa(formulario("{")).ok).toBe(false);
  });
});
