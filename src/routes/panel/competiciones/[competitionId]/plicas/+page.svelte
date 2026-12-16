<script lang="ts">
  import { enhance } from "$app/forms";
  import Alert from "$lib/components/ui/Alert.svelte";
  import type { FilaPlica } from "$lib/plicas-manga";
  import type { SubmitFunction } from "@sveltejs/kit";
  import type { ActionData, PageData } from "./$types";

  let { data, form }: { data: PageData; form: ActionData } = $props();

  interface Linea {
    clave: number;
    id?: string;
    longitudCm: number | null;
    valida: boolean;
    hora: string;
  }

  let dialogo = $state<HTMLDialogElement | null>(null);
  let editando = $state<FilaPlica | null>(null);
  let lineas = $state<Linea[]>([]);
  let siguienteClave = 0;
  let guardando = $state(false);

  const capturasJson = $derived(
    JSON.stringify(
      lineas.map((l) => ({
        ...(l.id ? { id: l.id } : {}),
        longitudCm: l.longitudCm,
        valida: l.valida,
        hora: l.hora ? l.hora.slice(0, 5) : null,
      }))
    )
  );

  function abrir(fila: FilaPlica) {
    editando = fila;
    lineas = fila.capturas.map((c) => ({
      clave: siguienteClave++,
      id: c.id,
      longitudCm: c.longitudCm,
      valida: c.valida,
      hora: c.hora ? c.hora.slice(0, 5) : "",
    }));
    dialogo?.showModal();
  }

  function confirmarCierre(manga: number): SubmitFunction {
    return ({ cancel }) => {
      if (!confirm(`¿Cerrar la manga ${manga}? Confirmas que sus plicas están revisadas.`)) cancel();
    };
  }

  function anadir() {
    lineas = [...lineas, { clave: siguienteClave++, longitudCm: null, valida: true, hora: "" }];
  }

  function quitar(clave: number) {
    lineas = lineas.filter((l) => l.clave !== clave);
  }

  const tallaCm = $derived(`${data.tallaMinima.toLocaleString("es-ES")} cm`);
  const totales = $derived({
    capturas: data.filas.reduce((n, f) => n + f.validas, 0),
    puntos: data.filas.reduce((n, f) => n + f.puntos, 0),
  });
</script>

<div class="space-y-6">
  <div>
    <h2 class="text-2xl font-bold">Plicas</h2>
    <p class="text-sm text-muted-foreground">
      En cada manga salen los pescadores que pescan en ella según su lote, también los que aún no tienen capturas,
      para revisar que no falte ninguna plica antes de publicar la clasificación.
    </p>
  </div>

  {#if form && "editada" in form}
    <Alert kind="success" message={`Plica de ${form.editada} guardada.`} />
  {:else if form && "cerrada" in form}
    <Alert kind="success" message={`Manga ${form.cerrada} cerrada: sus plicas quedan confirmadas.`} />
  {:else if form && "publicadas" in form && form.publicadas}
    <Alert
      kind="success"
      message={form.publicadas.desde === form.publicadas.hasta
        ? `Manga ${form.publicadas.desde} publicada: los pescadores ya ven dónde pescan y a quién controlan.`
        : `Mangas ${form.publicadas.desde} a ${form.publicadas.hasta} publicadas: los pescadores ya ven dónde pescan y a quién controlan.`}
    />
  {:else if form && "error" in form && form.error}
    <Alert message={form.error} />
  {/if}

  <section class="rounded-xl border bg-card p-4 space-y-3">
    <div>
      <h3 class="font-semibold">Publicación a los pescadores</h3>
      <p class="text-sm text-muted-foreground">
        Los pescadores solo ven dónde pescan y a quién controlan en las mangas publicadas. Para publicar las
        siguientes, cierra antes las ya publicadas cuando hayas revisado sus plicas.
      </p>
    </div>
    <p class="text-sm">
      {data.publicacion.visibles === 0
        ? "Todavía no hay ninguna manga publicada."
        : `Publicadas hasta la manga ${data.publicacion.visibles}. Cerradas: ${data.publicacion.cerradas === 0 ? "ninguna" : `hasta la ${data.publicacion.cerradas}`}.`}
    </p>
    <div class="flex flex-wrap items-center gap-2">
      {#if data.publicacion.cerrable !== null}
        <form method="POST" action="?/cerrar" use:enhance={confirmarCierre(data.publicacion.cerrable)}>
          <button class="rounded-md border border-input px-3 py-2 text-sm hover:bg-muted">
            Cerrar manga {data.publicacion.cerrable} (plicas revisadas)
          </button>
        </form>
      {/if}
      {#if !data.publicacion.enCurso && data.publicacion.visibles < data.publicacion.total}
        <span class="text-sm text-muted-foreground">
          Para publicar mangas, comienza la competición desde el
          <a href="/panel/competiciones/{data.competition.id}" class="underline">Dashboard</a>.
        </span>
      {:else if "desde" in data.publicacion.siguiente}
        <form method="POST" action="?/publicar" use:enhance>
          <button class="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">
            Publicar {data.publicacion.siguiente.desde === data.publicacion.siguiente.hasta
              ? `la manga ${data.publicacion.siguiente.desde}`
              : `las mangas ${data.publicacion.siguiente.desde} y ${data.publicacion.siguiente.hasta}`}
          </button>
        </form>
      {:else}
        <span class="text-sm text-muted-foreground">{data.publicacion.siguiente.motivo}</span>
      {/if}
    </div>
  </section>

  {#if data.sinLote > 0}
    <div class="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
      {data.sinLote === 1 ? "Hay 1 pescador sin lote" : `Hay ${data.sinLote} pescadores sin lote`}: sale en todas
      las mangas hasta que se lo asignes en <a href="lotes" class="underline">Lotes</a>.
    </div>
  {/if}

  <nav aria-label="Mangas" class="flex flex-wrap gap-2 border-b pb-2">
    {#each data.mangas as m (m.manga)}
      <a
        href="?manga={m.manga}"
        aria-current={m.manga === data.manga ? "page" : undefined}
        class="rounded-t-md border-b-2 px-4 py-2 text-sm {m.manga === data.manga
          ? 'border-primary font-semibold text-foreground'
          : 'border-transparent text-muted-foreground hover:text-foreground'}"
      >
        Manga {m.manga}
        <span class="ml-1 text-xs text-muted-foreground">{m.conCapturas}/{m.total}</span>
        <span
          class="ml-1 rounded px-1.5 py-0.5 text-[10px] font-medium {m.estado === 'cerrada'
            ? 'bg-muted text-muted-foreground'
            : m.estado === 'publicada'
              ? 'bg-emerald-100 text-emerald-800'
              : 'bg-amber-100 text-amber-800'}"
        >
          {m.estado === "cerrada" ? "cerrada" : m.estado === "publicada" ? "publicada" : "oculta"}
        </span>
      </a>
    {/each}
  </nav>

  <p class="text-sm text-muted-foreground">
    Manga {data.manga}: {totales.capturas} capturas válidas, {totales.puntos} puntos. Son válidas las de
    {tallaCm} o más (talla mínima de la competición); las de menos salen en gris y las anuladas, tachadas.
    El número de la pestaña indica cuántos de los que pescan en esa manga tienen ya capturas.
  </p>

  <div class="rounded-xl border overflow-x-auto bg-card">
    <table class="w-full text-sm">
      <thead class="bg-muted/40">
        <tr>
          <th class="text-left px-4 py-2">Nº</th>
          <th class="text-left px-4 py-2">Pescador</th>
          <th class="text-left px-4 py-2">Tramo</th>
          <th class="text-left px-4 py-2">Le controla</th>
          <th class="text-left px-4 py-2">Capturas (cm)</th>
          <th class="text-right px-4 py-2">Válidas <span class="font-normal text-muted-foreground">(≥ {tallaCm})</span></th>
          <th class="text-right px-4 py-2">Mayor</th>
          <th class="text-right px-4 py-2">Puntos</th>
          <th class="text-left px-4 py-2">Aceptada</th>
          <th class="px-4 py-2"><span class="sr-only">Acciones</span></th>
        </tr>
      </thead>
      <tbody class="divide-y divide-border">
        {#each data.filas as f (f.pescador.id)}
          <tr class={f.capturas.length === 0 ? "text-muted-foreground" : ""}>
            <td class="px-4 py-2">{f.pescador.plica}</td>
            <td class="px-4 py-2">
              {f.pescador.nombre} {f.pescador.apellidos ?? ""}
              {#if f.pescador.sinLote}
                <span class="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800">sin lote</span>
              {/if}
            </td>
            <td class="px-4 py-2">{[f.rio, f.tramo].filter(Boolean).join(" · ") || "—"}</td>
            <td class="px-4 py-2">{f.pescador.controlador ?? "—"}</td>
            <td class="px-4 py-2">
              {#if f.capturas.length === 0}
                Sin capturas
              {:else}
                <ul class="flex flex-wrap gap-1">
                  {#each f.capturas as c (c.id)}
                    <li
                      class="rounded border px-1.5 py-0.5 font-mono text-xs {!c.valida
                        ? 'bg-destructive/10 text-destructive line-through'
                        : c.bajoTalla
                          ? 'border-dashed text-muted-foreground'
                          : 'bg-background'}"
                      title={!c.valida
                        ? "Anulada"
                        : `${c.bajoTalla ? `Bajo talla (< ${tallaCm}) · ` : ""}${c.puntos} puntos${c.hora ? ` · ${c.hora.slice(0, 5)}` : ""}`}
                    >
                      {c.longitudCm.toLocaleString("es-ES")}
                    </li>
                  {/each}
                </ul>
              {/if}
            </td>
            <td class="px-4 py-2 text-right">{f.validas}</td>
            <td class="px-4 py-2 text-right">{f.mayorCm === null ? "—" : `${f.mayorCm.toLocaleString("es-ES")} cm`}</td>
            <td class="px-4 py-2 text-right font-semibold">{f.puntos}</td>
            <td class="px-4 py-2">
              {#if f.aceptacion === "aceptada"}
                <span class="text-emerald-700">✓ Sí</span>
              {:else if f.aceptacion === "cambiada"}
                <span class="text-amber-700" title="La plica cambió después de que el pescador la aceptara">Cambiada</span>
              {:else if f.finalizada}
                <span class="text-muted-foreground" title="El controlador la ha finalizado">Pendiente</span>
              {:else}
                <span class="text-muted-foreground" title="El controlador aún no la ha finalizado">Sin finalizar</span>
              {/if}
            </td>
            <td class="px-4 py-2 text-right">
              <button type="button" class="text-sm underline" onclick={() => abrir(f)}>Editar</button>
            </td>
          </tr>
        {:else}
          <tr><td colspan="10" class="px-4 py-3 text-muted-foreground">Todavía no hay participantes.</td></tr>
        {/each}
      </tbody>
    </table>
  </div>

  <dialog
    bind:this={dialogo}
    aria-labelledby="titulo-editar-plica"
    class="w-full max-w-lg rounded-xl border bg-card p-0 backdrop:bg-black/40"
    onclose={() => (editando = null)}
  >
    {#if editando}
      <form
        method="POST"
        action="?/editar"
        class="space-y-4 p-6"
        use:enhance={() => {
          guardando = true;
          return async ({ result, update }) => {
            await update();
            guardando = false;
            if (result.type === "success") dialogo?.close();
          };
        }}
      >
        <div>
          <h2 id="titulo-editar-plica" class="text-lg font-bold">
            Plica de {editando.pescador.nombre} {editando.pescador.apellidos ?? ""}
          </h2>
          <p class="text-xs text-muted-foreground">Nº {editando.pescador.plica} · Manga {data.manga}</p>
        </div>

        {#if form && "errorEdicion" in form && form.errorEdicion}
          <Alert message={form.errorEdicion} />
        {/if}

        <input type="hidden" name="pescadorId" value={editando.pescador.id} />
        <input type="hidden" name="manga" value={data.manga} />
        <input type="hidden" name="capturas" value={capturasJson} />

        {#if lineas.length === 0}
          <p class="text-sm text-muted-foreground">Sin capturas. Añade las que falten.</p>
        {:else}
          <ul class="space-y-2 max-h-80 overflow-y-auto">
            {#each lineas as l, i (l.clave)}
              <li class="grid grid-cols-[1fr_6rem_auto_auto] items-start gap-2">
                <div class="space-y-1">
                  <label for="medida-{l.clave}" class="text-xs text-muted-foreground">Captura {i + 1} (cm)</label>
                  <input
                    id="medida-{l.clave}"
                    type="number"
                    step="1"
                    min="1"
                    max="200"
                    required
                    bind:value={l.longitudCm}
                    aria-describedby="talla-{l.clave}"
                    class="h-9 w-full rounded-md border border-input bg-background px-2"
                  />
                  <p id="talla-{l.clave}" class="text-xs {l.longitudCm !== null && l.longitudCm < data.tallaMinima
                    ? 'text-amber-600'
                    : 'text-muted-foreground'}">
                    {l.longitudCm === null
                      ? `Mínima ${tallaCm}`
                      : l.longitudCm < data.tallaMinima
                        ? `Bajo talla (< ${tallaCm})`
                        : "Válida por talla"}
                  </p>
                </div>
                <div class="space-y-1">
                  <label for="hora-{l.clave}" class="text-xs text-muted-foreground">Hora</label>
                  <input
                    id="hora-{l.clave}"
                    type="time"
                    bind:value={l.hora}
                    class="h-9 w-full rounded-md border border-input bg-background px-2"
                  />
                </div>
                <div class="mt-5 flex h-9 items-center gap-1.5">
                  <input
                    id="anulada-{l.clave}"
                    type="checkbox"
                    checked={!l.valida}
                    onchange={(e) => (l.valida = !e.currentTarget.checked)}
                    class="h-4 w-4"
                  />
                  <label for="anulada-{l.clave}" class="text-sm">Anulada</label>
                </div>
                <button
                  type="button"
                  onclick={() => quitar(l.clave)}
                  aria-label="Quitar la captura {i + 1}"
                  class="mt-5 h-9 rounded-md px-2 text-sm text-destructive hover:bg-destructive/10"
                >
                  Quitar
                </button>
              </li>
            {/each}
          </ul>
        {/if}

        <button type="button" onclick={anadir} class="rounded-md border border-input px-3 py-2 text-sm hover:bg-muted">
          + Añadir captura
        </button>

        <div class="flex justify-end gap-2 border-t pt-4">
          <button
            type="button"
            onclick={() => dialogo?.close()}
            class="rounded-md border border-input px-4 py-2 text-sm hover:bg-muted"
          >
            Cancelar
          </button>
          <button
            disabled={guardando}
            class="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            Guardar plica
          </button>
        </div>
      </form>
    {/if}
  </dialog>
</div>
