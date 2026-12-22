import { describe, expect, it } from "vitest";
import {
  completarTramos,
  enlaceEnMapa,
  enlaceRuta,
  enlaceVer,
  leerFormularioMapa,
  leerMapaUrl,
  leerPunto,
  puntoDeTramo,
  sustituirTramos,
  tramosDeKml,
  unirTramos,
  urlEmbebida,
  urlKml,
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

describe("enlaceEnMapa y urlKml", () => {
  it("abre el mapa de la competición centrado en el punto", () => {
    expect(enlaceEnMapa(MY_MAPS, "42.5,-5.8")).toBe(
      "https://www.google.com/maps/d/viewer?mid=abc123&ll=42.5%2C-5.8&z=16"
    );
  });

  it("no hay enlace si el mapa no es de My Maps o no se sabe el punto", () => {
    expect(enlaceEnMapa(null, "42.5,-5.8")).toBeNull();
    expect(enlaceEnMapa(MY_MAPS, "https://maps.app.goo.gl/AbCd")).toBeNull();
  });

  it("el KML solo se pide a Google y de mapas de My Maps", () => {
    expect(urlKml(MY_MAPS)).toBe("https://www.google.com/maps/d/kml?mid=abc123&forcekml=1");
    expect(urlKml("https://malo.com/maps/d/viewer?mid=abc123")).toBeNull();
    expect(urlKml(null)).toBeNull();
  });
});

describe("tramosDeKml", () => {
  const marca = (nombre: string, lng: string, lat: string) =>
    `<Placemark><name>${nombre}</name><Point><coordinates>\n ${lng},${lat},0\n</coordinates></Point></Placemark>`;
  const kml = [
    marca("LIMITE SUPERIOR T1", "-5.1", "42.1"),
    marca("T 2", "-5.2", "42.2"),
    marca("T1 ", "-5.3", "42.3"),
    marca("CAMINO CORTADO", "-5.4", "42.4"),
    marca("<![CDATA[P 1 Y 2]]>", "-5.5", "42.5"),
    marca("Parking 3", "-5.6", "42.6"),
    "<Placemark><name>T 9</name><LineString><coordinates>-5,42,0</coordinates></LineString></Placemark>",
  ].join("");

  it("lee tramos y aparcamientos por número, y uno compartido por varios", () => {
    expect(tramosDeKml(kml)).toEqual([
      { nombre: "T1", tramo: "42.3,-5.3", aparcamiento: "42.5,-5.5" },
      { nombre: "T2", tramo: "42.2,-5.2", aparcamiento: "42.5,-5.5" },
      { nombre: "T3", tramo: null, aparcamiento: "42.6,-5.6" },
    ]);
    expect(tramosDeKml("<html></html>")).toEqual([]);
  });

  it("al cambiar de mapa la lista es la del mapa nuevo, con los nombres y las notas que ya había", () => {
    const actuales = [
      { nombre: "1", tramo: "40,-4", aparcamiento: "40,-4", notas: "Camino cortado" },
      { nombre: "T20", tramo: "40,-4", aparcamiento: null },
    ];
    expect(sustituirTramos(actuales, tramosDeKml(kml))).toEqual([
      { nombre: "1", tramo: "42.3,-5.3", aparcamiento: "42.5,-5.5", notas: "Camino cortado" },
      { nombre: "T2", tramo: "42.2,-5.2", aparcamiento: "42.5,-5.5" },
      { nombre: "T3", tramo: null, aparcamiento: "42.6,-5.6" },
    ]);
  });

  it("completa la lista respetando los nombres y lo que el mapa no trae", () => {
    const actuales = [
      { nombre: "1", tramo: null, aparcamiento: null },
      { nombre: "Tramo 3", tramo: "42,-5", aparcamiento: null },
      { nombre: "Coto", tramo: null, aparcamiento: null },
    ];
    expect(completarTramos(actuales, tramosDeKml(kml))).toEqual([
      { nombre: "1", tramo: "42.3,-5.3", aparcamiento: "42.5,-5.5" },
      { nombre: "T2", tramo: "42.2,-5.2", aparcamiento: "42.5,-5.5" },
      { nombre: "Tramo 3", tramo: "42,-5", aparcamiento: "42.6,-5.6" },
      { nombre: "Coto", tramo: null, aparcamiento: null },
    ]);
  });
});

describe("tramos", () => {
  const t1 = { nombre: "T 1", tramo: "42.5,-5.8", aparcamiento: null };
  const t2 = { nombre: "T2", tramo: null, aparcamiento: null };

  it("busca el punto por nombre y solo si tiene alguno", () => {
    for (const nombre of ["t1", "Tramo 1", "1"]) expect(puntoDeTramo([t1, t2], nombre)).toBe(t1);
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

  it("las notas son opcionales y tienen un máximo", () => {
    const notas = (texto: string) => leerFormularioMapa(formulario([{ nombre: "T1", notas: texto }]));
    expect(notas(" Camino cortado ")).toMatchObject({ ok: true, tramosMapa: [{ notas: "Camino cortado" }] });
    expect(notas("  ")).toMatchObject({ ok: true, tramosMapa: [{ notas: undefined }] });
    expect(notas("a".repeat(501))).toEqual({
      ok: false,
      error: "Tramo 1 de la lista: Las notas no pueden pasar de 500 caracteres",
    });
    expect(puntoDeTramo([{ nombre: "T1", tramo: null, aparcamiento: null, notas: "Ojo" }], "1")?.notas).toBe("Ojo");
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
