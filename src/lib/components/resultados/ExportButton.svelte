<script lang="ts">
  import type { ClasificacionComunidad, FilaClasificacion } from "$lib/clasificacion-detalle";
  import type { PescadorStats } from "@/types";

  interface Props {
    competitionId: string;
    /** Con la clasificación detallada, el PDF sale con una fila por manga y tramo. */
    filas?: readonly FilaClasificacion[];
    /** Nacionales: añade el PDF de la clasificación por comunidad. */
    comunidades?: readonly ClasificacionComunidad[];
    titulo?: string;
  }

  let { competitionId, filas, comunidades, titulo = "Clasificación" }: Props = $props();
  let busy = $state(false);
  let error = $state("");

  async function exportPdfComunidades() {
    if (!comunidades) return;
    busy = true;
    error = "";
    try {
      const { generarPDFClasificacionComunidades } = await import("$lib/pdf");
      await generarPDFClasificacionComunidades(comunidades, titulo);
    } catch (e) {
      error = e instanceof Error ? e.message : "Error al exportar";
    } finally {
      busy = false;
    }
  }

  async function exportPdf() {
    busy = true;
    error = "";
    try {
      if (filas) {
        const { generarPDFClasificacionDetallada } = await import("$lib/pdf");
        await generarPDFClasificacionDetallada(filas, titulo);
        return;
      }
      const res = await fetch(`/api/competiciones/${competitionId}/clasificacion`);
      if (!res.ok) throw new Error("No se pudo obtener la clasificación");
      const { data } = (await res.json()) as { data: PescadorStats[] };
      const { generarPDFClasificacion } = await import("$lib/pdf");
      generarPDFClasificacion(data);
    } catch (e) {
      error = e instanceof Error ? e.message : "Error al exportar";
    } finally {
      busy = false;
    }
  }
</script>

<div class="flex items-center gap-2">
  <a
    href={`/api/competiciones/${competitionId}/exportar`}
    download
    class="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90"
  >
    Excel (.xlsx)
  </a>
  <button
    type="button"
    onclick={exportPdf}
    disabled={busy}
    class="rounded-md border border-input px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-50"
  >
    {busy ? "Generando…" : "PDF clasificación"}
  </button>
  {#if comunidades}
    <button
      type="button"
      onclick={exportPdfComunidades}
      disabled={busy}
      class="rounded-md border border-input px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-50"
    >
      PDF por comunidad
    </button>
  {/if}
  {#if error}
    <span class="text-sm text-destructive">{error}</span>
  {/if}
</div>
