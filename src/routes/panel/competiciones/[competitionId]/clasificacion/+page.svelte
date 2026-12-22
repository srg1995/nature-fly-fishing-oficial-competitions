<script lang="ts">
  import ExportButton from "$lib/components/resultados/ExportButton.svelte";
  import { textoTallas } from "$lib/clasificacion-detalle";
  import type { PageData } from "./$types";

  let { data }: { data: PageData } = $props();

  const puntos = (n: number) => n.toLocaleString("es-ES");
  const cm = (n: number) => (n > 0 ? n.toLocaleString("es-ES") : "—");

  // Nacionales: pestañas con la clasificación individual y la de comunidades.
  type Pestana = "individual" | "comunidad";
  let pestana = $state<Pestana>("individual");
  const pestanas: { id: Pestana; etiqueta: string }[] = [
    { id: "individual", etiqueta: "Individual" },
    { id: "comunidad", etiqueta: "Por comunidad autónoma" },
  ];

  /** Flechas izquierda/derecha para moverse entre pestañas (patrón ARIA de tabs). */
  function teclaPestana(e: KeyboardEvent) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    pestana = pestana === "individual" ? "comunidad" : "individual";
    document.getElementById(`pestana-${pestana}`)?.focus();
  }
</script>

<div class="space-y-6">
  <div class="flex flex-wrap items-start justify-between gap-3">
    <div>
      <h2 class="text-2xl font-bold">Clasificación</h2>
      <p class="text-sm text-muted-foreground">
        Ranking en vivo. Debajo de cada pescador, una fila por manga con su tramo, las tallas, el puesto en la manga,
        los puntos y la mayor pieza.
      </p>
    </div>
    <ExportButton
      competitionId={data.competitionId}
      filas={data.filas}
      comunidades={data.porComunidad ?? undefined}
      titulo={`${data.competition.nombre} ${data.competition.edicion ?? ""}`.trim()}
    />
  </div>

  {#if data.porComunidad}
    <div role="tablist" aria-label="Clasificaciones" class="flex gap-1 border-b">
      {#each pestanas as t (t.id)}
        <button
          type="button"
          role="tab"
          id="pestana-{t.id}"
          aria-selected={pestana === t.id}
          aria-controls="panel-{t.id}"
          tabindex={pestana === t.id ? 0 : -1}
          onclick={() => (pestana = t.id)}
          onkeydown={teclaPestana}
          class="-mb-px rounded-t-md border-b-2 px-4 py-2 text-sm font-medium {pestana === t.id
            ? 'border-primary text-foreground'
            : 'border-transparent text-muted-foreground hover:text-foreground'}"
        >
          {t.etiqueta}
        </button>
      {/each}
    </div>

    <div id="panel-comunidad" role="tabpanel" aria-labelledby="pestana-comunidad" hidden={pestana !== "comunidad"} class="space-y-2">
      <p class="text-sm text-muted-foreground">
        Puntúa la suma de los puestos individuales de los titulares de cada comunidad (hasta 4); cada titular que falte
        cuenta como el último puesto más uno. Los no titulares salen en gris: no puntúan.
      </p>
      <div class="overflow-x-auto rounded-xl border bg-card">
        <table class="w-full text-sm">
          <thead class="bg-muted/40">
            <tr>
              <th class="px-3 py-2 text-left">Pos</th>
              <th class="px-3 py-2 text-left">Comunidad / pescador</th>
              <th class="px-3 py-2 text-right" title="Puesto en la clasificación individual">Puesto ind.</th>
              <th class="px-3 py-2 text-right">Capturas</th>
              <th class="px-3 py-2 text-right">Puntos</th>
              <th class="px-3 py-2 text-right" title="Suma de los puestos de los titulares">Σ puestos</th>
            </tr>
          </thead>
          {#each data.porComunidad as c (c.comunidad)}
            <tbody class="border-t-2 border-border">
              <tr class="bg-primary/10 font-semibold">
                <td class="px-3 py-2">{c.posicion}</td>
                <td class="px-3 py-2">
                  <span class="inline-flex items-center gap-2">
                    {#if c.bandera}<img src={c.bandera} alt="Bandera de {c.comunidad}" class="h-4 w-6 border object-cover" />{/if}
                    {c.comunidad}
                    <span class="font-normal text-muted-foreground">({c.titulares} titulares)</span>
                  </span>
                </td>
                <td></td>
                <td></td>
                <td></td>
                <td class="px-3 py-2 text-right">{c.suma}</td>
              </tr>
              {#each c.pescadores as f (f.pescadorId)}
                <tr class={f.titular ? "" : "text-muted-foreground opacity-50"} data-titular={f.titular}>
                  <td></td>
                  <td class="px-3 py-1.5">
                    {f.nombre} <span class="text-muted-foreground">({f.plica})</span>
                    {#if f.titular}<span class="ml-1"><span class="rounded bg-success px-1.5 py-0.5 text-xs font-bold text-background" title="Titular de su comunidad (selección)">SA</span></span>{:else}<span class="ml-1 text-xs italic">no puntúa</span>{/if}
                  </td>
                  <td class="px-3 py-1.5 text-right">{f.posicion}</td>
                  <td class="px-3 py-1.5 text-right">{f.capturas}</td>
                  <td class="px-3 py-1.5 text-right">{puntos(f.puntos)}</td>
                  <td class="px-3 py-1.5 text-right">{f.titular ? f.posicion : ""}</td>
                </tr>
              {/each}
            </tbody>
          {:else}
            <tbody>
              <tr><td class="px-3 py-4 text-muted-foreground" colspan="6">Todavía no hay pescadores con comunidad.</td></tr>
            </tbody>
          {/each}
        </table>
      </div>
    </div>
  {/if}

  <div
    id="panel-individual"
    role={data.porComunidad ? "tabpanel" : undefined}
    aria-labelledby={data.porComunidad ? "pestana-individual" : undefined}
    hidden={!!data.porComunidad && pestana !== "individual"}
    class="overflow-x-auto rounded-xl border bg-card"
  >
    <table class="w-full text-sm">
      <thead class="bg-muted/40">
        <tr>
          <th class="px-3 py-2 text-left">Pos</th>
          <th class="px-3 py-2 text-left">Pescador</th>
          <th class="px-3 py-2 text-left">Territorio</th>
          <th class="px-3 py-2 text-right" title="Suma de los puestos en cada manga">Σ puestos</th>
          <th class="px-3 py-2 text-right" title="Mejor puesto en una manga">Mejor puesto</th>
          <th class="px-3 py-2 text-right">Capturas</th>
          <th class="px-3 py-2 text-right">Puntos</th>
          <th class="px-3 py-2 text-right">Mayor (cm)</th>
        </tr>
      </thead>
      {#each data.filas as f (f.pescadorId)}
        <tbody class="border-t-2 border-border">
          <tr class="bg-primary/10 font-semibold">
            <td class="px-3 py-2">{f.posicion}</td>
            <td class="px-3 py-2">
              {f.nombre} <span class="font-normal text-muted-foreground">({f.plica})</span>
              {#if f.altaCompeticion}
                <span class="ml-1 rounded bg-destructive px-1.5 py-0.5 text-xs font-bold text-destructive-foreground" title="Alta competición">AC</span>
              {/if}
            </td>
            <td class="px-3 py-2">
              <span class="inline-flex items-center gap-2">
                {#if f.bandera}
                  <img src={f.bandera} alt="Bandera de {f.territorio}" class="h-4 w-6 border object-cover" />
                {/if}
                {f.territorio}
                {#if f.titular}<span class="rounded bg-success px-1.5 py-0.5 text-xs font-bold text-background" title="Titular de su comunidad (selección)">SA</span>{/if}
              </span>
            </td>
            <td class="px-3 py-2 text-right">{f.sumaPuestos || "—"}</td>
            <td class="px-3 py-2 text-right">{f.mejorPuesto ?? "—"}</td>
            <td class="px-3 py-2 text-right">{f.capturas}</td>
            <td class="px-3 py-2 text-right">{puntos(f.puntos)}</td>
            <td class="px-3 py-2 text-right">{cm(f.mayor)}</td>
          </tr>
          {#each f.mangas as m (m.manga)}
            <tr class="text-xs text-muted-foreground">
              <td></td>
              <td class="px-3 py-1">Manga {m.manga} · Tramo {m.tramo || "—"}</td>
              <td class="px-3 py-1 font-mono">{textoTallas(m)}</td>
              <td class="px-3 py-1 text-right" title="Puesto en la manga">{m.puesto}</td>
              <td></td>
              <td class="px-3 py-1 text-right">{m.capturas}</td>
              <td class="px-3 py-1 text-right">{puntos(m.puntos)}</td>
              <td class="px-3 py-1 text-right">{cm(m.mayor)}</td>
            </tr>
          {:else}
            <tr class="text-xs text-muted-foreground">
              <td></td>
              <td class="px-3 py-1" colspan="7">Todavía no ha pescado ninguna manga.</td>
            </tr>
          {/each}
        </tbody>
      {:else}
        <tbody>
          <tr><td class="px-3 py-4 text-muted-foreground" colspan="8">Todavía no hay pescadores.</td></tr>
        </tbody>
      {/each}
    </table>
  </div>
</div>
