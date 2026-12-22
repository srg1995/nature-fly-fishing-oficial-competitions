import jsPDF from "jspdf";
import autoTable, { type RowInput } from "jspdf-autotable";
import { textoTallas, type ClasificacionComunidad, type FilaClasificacion } from "./clasificacion-detalle";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import type { PescadorStats } from "@/types";

export function generarPDFClasificacion(clasificacion: PescadorStats[]): void {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

  // Header
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text("VI Campeonato Nacional de Salmónidos Lance Mosca", 148, 20, {
    align: "center",
  });

  doc.setFontSize(12);
  doc.setFont("helvetica", "normal");
  doc.text(
    "Clasificación Individual — Modalidad Captura y Suelta Absoluta",
    148,
    28,
    { align: "center" },
  );

  doc.setFontSize(10);
  doc.text(
    `Generado el ${format(new Date(), "dd/MM/yyyy 'a las' HH:mm", { locale: es })}`,
    148,
    34,
    { align: "center" },
  );

  autoTable(doc, {
    startY: 42,
    head: [
      [
        "Pos.",
        "Pescador",
        "Club",
        "Plica",
        "Tramo",
        "Cap. Válidas",
        "< 19cm",
        "Total cm",
        "Mejor Pieza",
        "Puntos",
      ],
    ],
    body: clasificacion.map((p) => [
      String(p.posicion ?? ""),
      p.nombre,
      p.club,
      p.plica,
      p.tramo,
      String(p.capturasValidas),
      String(p.capturasMenores19),
      p.totalCm.toFixed(1),
      `${p.mejorPieza} cm`,
      String(p.totalPuntos),
    ]),
    headStyles: {
      fillColor: [3, 105, 161],
      textColor: 255,
      fontStyle: "bold",
      fontSize: 9,
    },
    bodyStyles: { fontSize: 8 },
    alternateRowStyles: { fillColor: [240, 249, 255] },
    columnStyles: {
      0: { halign: "center", cellWidth: 10 },
      1: { cellWidth: 45 },
      2: { cellWidth: 38 },
      5: { halign: "center", cellWidth: 18 },
      6: { halign: "center", cellWidth: 12 },
      7: { halign: "right", cellWidth: 16 },
      8: { halign: "right", cellWidth: 18 },
      9: { halign: "right", cellWidth: 18 },
    },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFontSize(8);
      doc.text(
        `Página ${data.pageNumber} de ${pageCount}`,
        148,
        doc.internal.pageSize.height - 5,
        { align: "center" },
      );
    },
  });

  const fecha = format(new Date(), "yyyy-MM-dd");
  doc.save(`clasificacion-campeonato-salmonidos-${fecha}.pdf`);
}

// ─── Clasificación con el detalle por manga y tramo ──────────────────────────

/** Etiqueta verde «SA» (titular de su comunidad) pegada a la derecha de la celda. */
function dibujarSA(doc: jsPDF, cell: { x: number; y: number; width: number; height: number }): void {
  const w = 6;
  const h = Math.min(cell.height - 1, 3.8);
  const x = cell.x + cell.width - w - 0.6;
  const y = cell.y + (cell.height - h) / 2;
  doc.setFillColor(22, 163, 74);
  doc.rect(x, y, w, h, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6);
  doc.text("SA", x + w / 2, y + h / 2, { align: "center", baseline: "middle" });
  doc.setTextColor(20, 20, 20);
}

/** Carga las banderas que se usan como data URL (jsPDF no lee rutas). */
async function cargarBanderas(rutas: string[]): Promise<Map<string, string>> {
  const res = new Map<string, string>();
  await Promise.all(
    [...new Set(rutas)].map(async (ruta) => {
      try {
        const blob = await (await fetch(ruta)).blob();
        const url = await new Promise<string>((ok, ko) => {
          const r = new FileReader();
          r.onload = () => ok(String(r.result));
          r.onerror = () => ko(r.error);
          r.readAsDataURL(blob);
        });
        res.set(ruta, url);
      } catch {
        // Sin bandera: se deja el hueco vacío.
      }
    }),
  );
  return res;
}

/** 21.850,00: con punto de miles también en números de 4 cifras. */
const puntosPdf = (n: number) => {
  const [ent, dec] = n.toFixed(2).split(".");
  return `${ent.replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${dec}`;
};
const cmPdf = (n: number) => (n > 0 ? String(n) : "—");

/**
 * PDF de la clasificación como el listado oficial: una fila de color por
 * pescador (puesto, nombre y nº, AC, territorio y bandera, suma de puestos,
 * mejor puesto, puntos y mayor pieza) y debajo una fila por cada manga y tramo
 * con sus tallas, el puesto en la manga, los puntos y la mayor.
 */
export async function generarPDFClasificacionDetallada(
  filas: readonly FilaClasificacion[],
  titulo: string,
): Promise<void> {
  const banderas = await cargarBanderas(
    filas.map((f) => f.bandera).filter((b): b is string => !!b),
  );
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text(titulo, 148, 15, { align: "center" });
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(
    `Clasificación individual · ${format(new Date(), "dd/MM/yyyy HH:mm", { locale: es })}`,
    148,
    21,
    { align: "center" },
  );

  // Una fila de pescador y sus filas de manga. Se guarda qué es cada fila para
  // darle estilo y dibujar la bandera y la etiqueta AC.
  type Fila =
    | { tipo: "pescador"; f: FilaClasificacion; par: boolean }
    | { tipo: "manga" };
  const tipos: Fila[] = [];
  const body: RowInput[] = [];
  filas.forEach((f, i) => {
    tipos.push({ tipo: "pescador", f, par: i % 2 === 0 });
    body.push([
      String(f.posicion),
      `${f.nombre}  (${f.plica})`,
      f.altaCompeticion ? "AC" : "",
      f.territorio,
      "",
      f.sumaPuestos ? String(f.sumaPuestos) : "",
      f.mejorPuesto === null ? "" : String(f.mejorPuesto),
      puntosPdf(f.puntos),
      cmPdf(f.mayor),
    ]);
    for (const m of f.mangas) {
      tipos.push({ tipo: "manga" });
      body.push([
        "",
        `Manga ${m.manga} Tramo ${m.tramo}`,
        { content: textoTallas(m), colSpan: 3, styles: { halign: "left" } },
        String(m.puesto),
        "",
        puntosPdf(m.puntos),
        cmPdf(m.mayor),
      ]);
    }
  });

  autoTable(doc, {
    startY: 26,
    margin: { left: 10, right: 10 },
    head: [
      [
        "Pos.",
        "Pescador",
        "",
        "Territorio",
        "",
        "Puestos",
        "Mejor",
        "Puntos",
        "Mayor",
      ],
    ],
    body,
    theme: "grid",
    styles: {
      fontSize: 7.5,
      cellPadding: 1,
      lineColor: [150, 150, 150],
      lineWidth: 0.1,
      textColor: 20,
    },
    headStyles: {
      fillColor: [3, 105, 161],
      textColor: 255,
      fontStyle: "bold",
      fontSize: 8,
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 12 },
      2: { halign: "center", cellWidth: 10 },
      4: { cellWidth: 12 },
      5: { halign: "right", cellWidth: 18 },
      6: { halign: "right", cellWidth: 14 },
      7: { halign: "right", cellWidth: 26 },
      8: { halign: "right", cellWidth: 18 },
    },
    didParseCell: (data) => {
      if (data.section !== "body") return;
      const t = tipos[data.row.index];
      if (t.tipo === "pescador") {
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.fontSize = 9;
        data.cell.styles.fillColor = t.par ? [255, 247, 170] : [200, 240, 250];
        if (data.column.index === 2 && t.f.altaCompeticion) {
          data.cell.styles.fillColor = [220, 38, 38];
          data.cell.styles.textColor = 255;
          data.cell.styles.fontSize = 7;
        }
      } else {
        data.cell.styles.fillColor = 255;
        if (data.column.index === 2) data.cell.styles.fontSize = 7;
      }
    },
    didDrawCell: (data) => {
      if (data.section !== "body") return;
      const t = tipos[data.row.index];
      if (t.tipo === "pescador" && t.f.titular && data.column.index === 3) dibujarSA(doc, data.cell);
      if (data.column.index !== 4 || t.tipo !== "pescador" || !t.f.bandera) return;
      const img = banderas.get(t.f.bandera);
      if (!img) return;
      const h = Math.min(data.cell.height - 1, 5);
      doc.addImage(
        img,
        "PNG",
        data.cell.x + (data.cell.width - h * 1.5) / 2,
        data.cell.y + (data.cell.height - h) / 2,
        h * 1.5,
        h,
      );
    },
    didDrawPage: (data) => {
      doc.setFontSize(8);
      doc.text(
        `Página ${data.pageNumber}`,
        148,
        doc.internal.pageSize.height - 5,
        { align: "center" },
      );
    },
  });

  doc.save(`clasificacion-${format(new Date(), "yyyy-MM-dd")}.pdf`);
}

// ─── Clasificación por comunidad (nacionales) ────────────────────────────────

/**
 * PDF de la clasificación por comunidad: una fila de color por comunidad
 * (puesto, bandera, nombre y suma de puestos de sus titulares) y debajo todos
 * sus pescadores; los que no son titulares salen en gris porque no puntúan.
 */
export async function generarPDFClasificacionComunidades(
  comunidades: readonly ClasificacionComunidad[],
  titulo: string,
): Promise<void> {
  const banderas = await cargarBanderas(
    comunidades.map((c) => c.bandera).filter((b): b is string => !!b),
  );
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const centro = doc.internal.pageSize.width / 2;

  doc.setFontSize(15);
  doc.setFont("helvetica", "bold");
  doc.text(titulo, centro, 15, { align: "center" });
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(
    `Clasificación por comunidad autónoma · ${format(new Date(), "dd/MM/yyyy HH:mm", { locale: es })}`,
    centro,
    21,
    { align: "center" },
  );

  type Fila =
    | { tipo: "comunidad"; c: ClasificacionComunidad; par: boolean }
    | { tipo: "pescador"; titular: boolean };
  const tipos: Fila[] = [];
  const body: RowInput[] = [];
  comunidades.forEach((c, i) => {
    tipos.push({ tipo: "comunidad", c, par: i % 2 === 0 });
    body.push([String(c.posicion), "", `${c.comunidad}  (${c.titulares} titulares)`, "", "", "", String(c.suma)]);
    for (const f of c.pescadores) {
      tipos.push({ tipo: "pescador", titular: f.titular });
      body.push([
        "",
        "",
        f.titular ? `${f.nombre}  (${f.plica})` : `${f.nombre}  (${f.plica})  · no puntúa`,
        String(f.posicion),
        String(f.capturas),
        puntosPdf(f.puntos),
        f.titular ? String(f.posicion) : "",
      ]);
    }
  });

  autoTable(doc, {
    startY: 26,
    margin: { left: 10, right: 10 },
    head: [["Pos.", "", "Comunidad / pescador", "Puesto ind.", "Capturas", "Puntos", "Σ puestos"]],
    body,
    theme: "grid",
    styles: { fontSize: 8, cellPadding: 1, lineColor: [150, 150, 150], lineWidth: 0.1, textColor: 20 },
    headStyles: { fillColor: [3, 105, 161], textColor: 255, fontStyle: "bold", fontSize: 8 },
    columnStyles: {
      0: { halign: "center", cellWidth: 12 },
      1: { cellWidth: 12 },
      3: { halign: "right", cellWidth: 20 },
      4: { halign: "right", cellWidth: 18 },
      5: { halign: "right", cellWidth: 26 },
      6: { halign: "right", cellWidth: 20 },
    },
    didParseCell: (data) => {
      if (data.section !== "body") return;
      const t = tipos[data.row.index];
      if (t.tipo === "comunidad") {
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.fontSize = 9;
        data.cell.styles.fillColor = t.par ? [255, 247, 170] : [200, 240, 250];
      } else if (!t.titular) {
        // No titular: en gris, no puntúa.
        data.cell.styles.textColor = [165, 165, 165];
        data.cell.styles.fontStyle = "italic";
      }
    },
    didDrawCell: (data) => {
      if (data.section !== "body") return;
      const t = tipos[data.row.index];
      if (t.tipo === "pescador" && t.titular && data.column.index === 2) dibujarSA(doc, data.cell);
      if (data.column.index !== 1 || t.tipo !== "comunidad" || !t.c.bandera) return;
      const img = banderas.get(t.c.bandera);
      if (!img) return;
      const h = Math.min(data.cell.height - 1, 5);
      doc.addImage(img, "PNG", data.cell.x + (data.cell.width - h * 1.5) / 2, data.cell.y + (data.cell.height - h) / 2, h * 1.5, h);
    },
    didDrawPage: (data) => {
      doc.setFontSize(8);
      doc.text(`Página ${data.pageNumber}`, centro, doc.internal.pageSize.height - 5, { align: "center" });
    },
  });

  doc.save(`clasificacion-comunidades-${format(new Date(), "yyyy-MM-dd")}.pdf`);
}
