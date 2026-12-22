<script lang="ts">
  import { enhance } from "$app/forms";
  import { formatPuntos } from "$lib/utils";
  import { buscarPorPlica, parsearMedidas, resumirPlica } from "$lib/plica";
  import { esTallaMinima, calcularPuntos } from "$lib/puntuacion";
  import type { ActionData, PageData } from "./$types";

  let { data, form }: { data: PageData; form: ActionData } = $props();

  let plica = $state("");
  let manga = $state(1);
  let medidas = $state("");
  let observaciones = $state("");
  let enviando = $state(false);
  let plicaInput: HTMLInputElement | undefined = $state();
  let medidasInput: HTMLTextAreaElement | undefined = $state();

  const totalMangas = $derived(data.competition.totalMangas);
  const participante = $derived(buscarPorPlica(data.participantes, plica));
  const parseo = $derived(parsearMedidas(medidas));
  const resumen = $derived(resumirPlica(parseo.medidas));
  const yaRegistradas = $derived(
    participante ? (data.registradas[`${participante.id}:${manga}`] ?? 0) : 0
  );
  const puedeGuardar = $derived(
    !!participante && parseo.medidas.length > 0 && parseo.errores.length === 0 && !enviando
  );

  function plicaKeydown(e: KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      medidasInput?.focus();
    }
  }

  function medidasKeydown(e: KeyboardEvent) {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      (e.currentTarget as HTMLTextAreaElement).form?.requestSubmit();
    }
  }
</script>

<div class="space-y-6 max-w-3xl">
  <div class="flex items-start justify-between gap-4">
    <div>
      <h2 class="text-2xl font-bold">Registrar plica</h2>
      <p class="text-sm text-muted-foreground">
        Escribe el nº de plica, la manga y todas las medidas seguidas (en cm enteros, ej. <code>23 31 18</code>).
        <kbd class="rounded border px-1">Enter</kbd> en la plica salta a las medidas;
        <kbd class="rounded border px-1">Ctrl</kbd>+<kbd class="rounded border px-1">Enter</kbd> guarda.
      </p>
    </div>
    <a href="../capturas" class="text-sm text-muted-foreground hover:underline whitespace-nowrap">← Capturas</a>
  </div>

  {#if form && "error" in form && form.error}
    <div role="alert" class="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
      {form.error}
    </div>
  {:else if form && "guardada" in form && form.guardada}
    <div role="status" class="rounded-lg border border-success-border bg-success-soft p-3 text-sm text-success">
      Guardada la plica <strong>#{form.guardada.plica}</strong> ({form.guardada.nombre}) · manga {form.guardada.manga}:
      {form.guardada.capturas} capturas, {formatPuntos(form.guardada.puntos)} pts.
    </div>
  {/if}

  <form
    method="POST"
    class="space-y-4 rounded-xl border p-4 bg-card"
    use:enhance={() => {
      enviando = true;
      return async ({ result, update }) => {
        await update({ reset: false });
        enviando = false;
        if (result.type === "success") {
          plica = "";
          medidas = "";
          observaciones = "";
          plicaInput?.focus();
        }
      };
    }}
  >
    <div class="grid grid-cols-2 gap-3 md:grid-cols-4">
      <div class="col-span-1">
        <label for="plica" class="block text-sm font-medium mb-1">Nº de plica</label>
        <!-- svelte-ignore a11y_autofocus -->
        <input
          id="plica"
          name="plica"
          bind:this={plicaInput}
          bind:value={plica}
          onkeydown={plicaKeydown}
          autocomplete="off"
          inputmode="numeric"
          autofocus
          required
          class="w-full rounded-md border border-input px-3 py-2 text-lg font-mono"
        />
      </div>
      <div class="col-span-1">
        <label for="manga" class="block text-sm font-medium mb-1">Manga</label>
        <select id="manga" name="manga" bind:value={manga} class="w-full rounded-md border border-input px-3 py-2 text-lg">
          {#each Array.from({ length: totalMangas }, (_, i) => i + 1) as m}
            <option value={m}>{m}</option>
          {/each}
        </select>
      </div>
      <div class="col-span-2 flex items-end">
        {#if participante}
          <div class="text-sm">
            <p class="font-semibold">{participante.nombre}</p>
            <p class="text-muted-foreground">
              {participante.club || "Sin club"}{participante.rio ? ` · ${participante.rio}` : ""}{participante.tramo ? ` · ${participante.tramo}` : ""}
            </p>
          </div>
        {:else if plica.trim()}
          <p class="text-sm text-destructive">No hay ningún participante con esa plica.</p>
        {/if}
      </div>
    </div>

    {#if yaRegistradas > 0}
      <p role="alert" class="rounded-md border border-warning-border bg-warning-soft p-2 text-sm text-warning">
        Esta plica ya tiene {yaRegistradas} capturas registradas en la manga {manga}. Si la guardas otra vez se sumarán.
      </p>
    {/if}

    <div>
      <label for="medidas" class="block text-sm font-medium mb-1">Medidas (cm)</label>
      <textarea
        id="medidas"
        name="medidas"
        rows="3"
        bind:this={medidasInput}
        bind:value={medidas}
        onkeydown={medidasKeydown}
        placeholder="23 31 18 27"
        class="w-full rounded-md border border-input px-3 py-2 text-lg font-mono"
      ></textarea>
      {#if parseo.errores.length > 0}
        <ul class="mt-1 text-sm text-destructive">
          {#each parseo.errores as err}<li>{err}</li>{/each}
        </ul>
      {/if}
    </div>

    {#if parseo.medidas.length > 0}
      <div class="flex flex-wrap gap-1.5" aria-label="Capturas de la plica">
        {#each parseo.medidas as m}
          <span
            class="rounded-md border px-2 py-1 text-sm font-mono {esTallaMinima(m)
              ? 'border-primary/40 bg-primary/10'
              : 'border-input bg-muted text-muted-foreground'}"
            title="{formatPuntos(Math.round(calcularPuntos(m)))} pts"
          >
            {m.toLocaleString("es-ES")} cm
          </span>
        {/each}
      </div>
      <dl class="grid grid-cols-3 gap-2 text-sm md:grid-cols-5">
        <div><dt class="text-muted-foreground">Capturas</dt><dd class="font-semibold">{resumen.capturas}</dd></div>
        <div><dt class="text-muted-foreground">≥ talla</dt><dd class="font-semibold">{resumen.tallaMinima}</dd></div>
        <div><dt class="text-muted-foreground">&lt; talla</dt><dd class="font-semibold">{resumen.menores}</dd></div>
        <div><dt class="text-muted-foreground">Mejor pieza</dt><dd class="font-semibold">{resumen.mejorPieza} cm</dd></div>
        <div><dt class="text-muted-foreground">Puntos</dt><dd class="font-semibold">{formatPuntos(resumen.puntos)}</dd></div>
      </dl>
    {/if}

    <div>
      <label for="observaciones" class="block text-sm font-medium mb-1">Observaciones</label>
      <input
        id="observaciones"
        name="observaciones"
        bind:value={observaciones}
        maxlength="500"
        class="w-full rounded-md border border-input px-3 py-2"
      />
    </div>

    <button
      disabled={!puedeGuardar}
      class="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
    >
      {enviando ? "Guardando…" : "Guardar plica"}
    </button>
  </form>
</div>
