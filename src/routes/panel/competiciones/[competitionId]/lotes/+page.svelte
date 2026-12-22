<script lang="ts">
  import { enhance } from "$app/forms";
  import Alert from "$lib/components/ui/Alert.svelte";
  import {
    empiezaEnPorNumero,
    mangasPorDefecto,
    rolPorDefecto,
    siguienteNumeroLote,
    type MangaDeLote,
  } from "$lib/lotes";
  import type { SubmitFunction } from "@sveltejs/kit";
  import type { ActionData, PageData } from "./$types";

  let { data, form }: { data: PageData; form: ActionData } = $props();

  const mangas = $derived(Array.from({ length: data.totalMangas }, (_, i) => i + 1));

  let dialogo = $state<HTMLDialogElement | null>(null);
  let editandoId = $state<string | null>(null);
  let numero = $state(1);
  let filas = $state<MangaDeLote[]>([]);
  let guardando = $state(false);

  const loteJson = $derived(JSON.stringify({ numero, mangas: filas }));

  function nuevo() {
    editandoId = null;
    numero = siguienteNumeroLote(data.lotes);
    filas = mangasPorDefecto(data.totalMangas, empiezaEnPorNumero(numero));
    dialogo?.showModal();
  }

  function editar(lote: PageData["lotes"][number]) {
    editandoId = lote.id;
    numero = lote.numero;
    // Una fila por manga de la competición, aunque el lote se creara con otras.
    filas = mangas.map(
      (m) => lote.mangas.find((x) => x.manga === m) ?? { manga: m, tramo: "", rol: rolPorDefecto(m, 1) }
    );
    dialogo?.showModal();
  }

  function rotar(empiezaEn: 1 | 2) {
    filas = filas.map((f) => ({ ...f, rol: rolPorDefecto(f.manga, empiezaEn) }));
  }

  function numeroDeLote(id: string): number | string {
    return data.lotes.find((l) => l.id === id)?.numero ?? "?";
  }

  function celda(lote: PageData["lotes"][number], manga: number) {
    return lote.mangas.find((m) => m.manga === manga);
  }

  const guardar: SubmitFunction = () => {
    guardando = true;
    return async ({ result, update }) => {
      await update();
      guardando = false;
      if (result.type === "success") dialogo?.close();
    };
  };

  let importando = $state(false);
  const importar: SubmitFunction = () => {
    importando = true;
    return async ({ update }) => {
      await update();
      importando = false;
    };
  };

  const confirmarBorrado: SubmitFunction = ({ cancel }) => {
    if (!confirm("¿Borrar este lote? Los pescadores que lo tengan se quedarán sin lote.")) cancel();
  };
</script>

<div class="space-y-6">
  <div class="flex flex-wrap items-start justify-between gap-4">
    <div>
      <h2 class="text-2xl font-bold">Lotes</h2>
      <p class="text-sm text-muted-foreground">
        Cada lote dice, en cada manga, en qué tramo se pesca o qué tramo se controla (se controla al que pesca en ese
        tramo). Tiene que haber un lote por participante: cada pescador tiene el mismo lote toda la competición y
        se le asigna en el sorteo.
      </p>
    </div>
    <button
      type="button"
      onclick={nuevo}
      disabled={data.lotes.length >= data.pescadores.length}
      title={data.lotes.length >= data.pescadores.length ? "Ya hay un lote por participante" : undefined}
      class="disabled:opacity-50 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
    >
      + Nuevo lote
    </button>
  </div>

  <details class="rounded-xl border bg-card p-4">
    <summary class="cursor-pointer text-sm font-semibold">Subir todos los lotes desde Excel</summary>
    <div class="mt-3 space-y-3">
      <p class="text-sm text-muted-foreground">
        Una fila por lote: columna <strong>Lote</strong> con el número y, por cada manga, dos columnas:
        <strong>Manga N rol</strong> («Pesca» o «Controla») y <strong>Manga N tramo</strong> (el tramo donde pesca o
        el tramo que controla). Los lotes que ya existan con ese número se actualizan y los demás se crean.
        <a href="lotes/plantilla" class="underline" data-sveltekit-reload>Descargar plantilla</a>
        (trae una fila por participante con los roles alternos ya puestos y una hoja de ejemplo rellenada).
      </p>
      <form method="POST" action="?/importar" enctype="multipart/form-data" use:enhance={importar} class="flex flex-wrap items-end gap-3">
        <div class="space-y-1">
          <label for="file-lotes" class="text-sm font-medium">Archivo</label>
          <input id="file-lotes" name="file" type="file" accept=".xlsx,.xls" required class="block text-sm" />
        </div>
        <button disabled={importando} class="rounded-md border border-input px-4 py-2 text-sm hover:bg-muted disabled:opacity-50">
          Importar
        </button>
      </form>
    </div>
  </details>

  {#if form && "errorImportar" in form && form.errorImportar}
    <Alert message={form.errorImportar} />
  {/if}
  {#if form && "importados" in form}
    <Alert kind="success" message={`Lotes importados: ${form.importados}.`} />
  {/if}
  {#if form && "erroresImportar" in form && form.erroresImportar && form.erroresImportar.length > 0}
    <div class="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
      <p class="font-medium">Filas que no se han importado:</p>
      <ul class="mt-1 list-disc pl-5">
        {#each form.erroresImportar as e}<li>{e}</li>{/each}
      </ul>
    </div>
  {/if}

  {#if form && "guardado" in form}
    <Alert kind="success" message={`Lote ${form.guardado} guardado.`} />
  {:else if form && "asignado" in form}
    <Alert
      kind="success"
      message={form.pescador
        ? `Lote ${form.asignado} asignado a ${form.pescador}.`
        : `Lote ${form.asignado} sin pescador.`}
    />
  {:else if form && "borrado" in form}
    <Alert kind="success" message={`Lote ${form.borrado} borrado.`} />
  {:else if form && "error" in form && form.error}
    <Alert message={form.error} />
  {/if}

  {#if data.problemas.length > 0}
    <div class="rounded-lg border border-warning-border bg-warning-soft p-3 text-sm text-warning">
      <p class="font-medium">Revisa los lotes antes del sorteo:</p>
      <ul class="mt-1 list-disc pl-5">
        {#each data.problemas as p}<li>{p}</li>{/each}
      </ul>
    </div>
  {/if}

  <div class="rounded-xl border overflow-x-auto bg-card">
    <table class="w-full text-sm">
      <thead class="bg-muted/40">
        <tr>
          <th class="text-left px-4 py-2">Lote</th>
          {#each mangas as m}<th class="text-left px-4 py-2">Manga {m}</th>{/each}
          <th class="text-left px-4 py-2">Pescador</th>
          <th class="px-4 py-2"><span class="sr-only">Acciones</span></th>
        </tr>
      </thead>
      <tbody class="divide-y divide-border">
        {#each data.lotes as lote (lote.id)}
          <tr>
            <td class="px-4 py-2 font-semibold">{lote.numero}</td>
            {#each mangas as m}
              {@const c = celda(lote, m)}
              <td class="px-4 py-2">
                {#if c}
                  <span
                    class="rounded px-2 py-0.5 text-xs font-medium {c.rol === 'pesca'
                      ? 'bg-success-soft text-success'
                      : 'bg-warning-soft text-warning'}"
                  >
                    {c.rol === "pesca" ? "Pesca" : "Controla"}
                  </span>
                  <span class="ml-1">tramo {c.tramo}</span>
                {:else}
                  <span class="text-muted-foreground">—</span>
                {/if}
              </td>
            {/each}
            <td class="px-4 py-2">
              <form method="POST" action="?/asignar" use:enhance>
                <input type="hidden" name="loteId" value={lote.id} />
                <label for="pescador-{lote.id}" class="sr-only">Pescador del lote {lote.numero}</label>
                <select
                  id="pescador-{lote.id}"
                  name="pescadorId"
                  value={lote.pescadorId}
                  onchange={(e) => e.currentTarget.form?.requestSubmit()}
                  class="h-8 max-w-56 rounded-md border border-input bg-background px-2 text-sm"
                >
                  <option value="">Sin asignar</option>
                  {#each data.pescadores as p (p.id)}
                    <option value={p.id}>
                      {p.nombre}{p.loteId && p.loteId !== lote.id ? ` (lote ${numeroDeLote(p.loteId)})` : ""}
                    </option>
                  {/each}
                </select>
              </form>
            </td>
            <td class="px-4 py-2 text-right whitespace-nowrap">
              <button type="button" class="text-sm underline" onclick={() => editar(lote)}>Editar</button>
              <form method="POST" action="?/borrar" use:enhance={confirmarBorrado} class="ml-3 inline">
                <input type="hidden" name="id" value={lote.id} />
                <button class="text-sm text-destructive underline">Borrar</button>
              </form>
            </td>
          </tr>
        {:else}
          <tr>
            <td colspan={mangas.length + 3} class="px-4 py-3 text-muted-foreground">
              Todavía no hay lotes. Crea el primero con «Nuevo lote».
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <dialog
    bind:this={dialogo}
    aria-labelledby="titulo-lote"
    class="w-full max-w-lg rounded-xl border bg-card p-0 backdrop:bg-black/40"
  >
    <form method="POST" action="?/guardar" use:enhance={guardar} class="space-y-4 p-6">
      <h2 id="titulo-lote" class="text-lg font-bold">{editandoId ? `Editar lote ${numero}` : "Nuevo lote"}</h2>

      {#if form && "errorLote" in form && form.errorLote}
        <Alert message={form.errorLote} />
      {/if}

      <input type="hidden" name="id" value={editandoId ?? ""} />
      <input type="hidden" name="lote" value={loteJson} />

      <div class="space-y-1">
        <label for="lote-numero" class="text-sm font-medium">Número de lote</label>
        <input
          id="lote-numero"
          type="number"
          min="1"
          required
          bind:value={numero}
          class="h-9 w-28 rounded-md border border-input bg-background px-2"
        />
      </div>

      <div class="flex flex-wrap items-center gap-2 text-sm">
        <span class="text-muted-foreground">Rotación:</span>
        <button type="button" onclick={() => rotar(1)} class="rounded-md border border-input px-2 py-1 hover:bg-muted">
          Empieza pescando en la manga 1
        </button>
        <button type="button" onclick={() => rotar(2)} class="rounded-md border border-input px-2 py-1 hover:bg-muted">
          Empieza pescando en la manga 2
        </button>
      </div>

      <ul class="space-y-2 max-h-80 overflow-y-auto">
        {#each filas as f, i (f.manga)}
          <li class="grid grid-cols-[5rem_1fr_1fr] items-end gap-2">
            <span class="pb-2 text-sm font-medium">Manga {f.manga}</span>
            <div class="space-y-1">
              <label for="rol-{f.manga}" class="text-xs text-muted-foreground">Qué hace</label>
              <select
                id="rol-{f.manga}"
                bind:value={filas[i].rol}
                class="h-9 w-full rounded-md border border-input bg-background px-2"
              >
                <option value="pesca">Pesca</option>
                <option value="control">Controla</option>
              </select>
            </div>
            <div class="space-y-1">
              <label for="tramo-{f.manga}" class="text-xs text-muted-foreground">Tramo</label>
              <input
                id="tramo-{f.manga}"
                required
                maxlength="100"
                bind:value={filas[i].tramo}
                class="h-9 w-full rounded-md border border-input bg-background px-2"
              />
            </div>
          </li>
        {/each}
      </ul>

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
          Guardar lote
        </button>
      </div>
    </form>
  </dialog>
</div>
