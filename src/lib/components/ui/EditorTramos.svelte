<script lang="ts">
  import { onDestroy } from "svelte";
  import { completarTramos, leerMapaUrl, leerPunto, sustituirTramos, unirTramos, urlKml, type TramoMapa } from "$lib/mapas";

  /** Editor del mapa y los tramos. Se envía con el formulario que lo contiene. */
  let { mapaUrl = $bindable(""), tramos = $bindable([]) }: { mapaUrl?: string; tramos?: TramoMapa[] } = $props();

  let nuevos = $state("");
  let leyendo = $state(false);
  let aviso = $state("");

  const error = (lectura: ReturnType<typeof leerPunto>) => (lectura.ok ? null : lectura.error);
  const errorMapa = $derived(error(leerMapaUrl(mapaUrl)));

  function cambiar(i: number, cambio: Partial<TramoMapa>) {
    tramos = tramos.map((t, j) => (j === i ? { ...t, ...cambio } : t));
  }

  function anadir() {
    tramos = unirTramos(tramos, nuevos.split(","));
    nuevos = "";
  }

  /**
   * Lee los tramos y aparcamientos marcados en el mapa. Con `sustituir` la lista
   * pasa a ser la del mapa; si no, se completa la que hay. No se guarda nada
   * hasta enviar el formulario.
   */
  let lectura = 0;
  async function leerDelMapa(sustituir: boolean) {
    // Si se pega otro enlace mientras tanto, solo cuenta la última lectura.
    const esta = ++lectura;
    leyendo = true;
    aviso = "";
    let cuerpo: { data?: TramoMapa[]; error?: string } = {};
    try {
      const res = await fetch(`/api/mapas/tramos?mapa=${encodeURIComponent(mapaUrl.trim())}`);
      cuerpo = await res.json();
    } catch {
      // Sin respuesta: se avisa abajo.
    }
    if (esta !== lectura) return;
    leyendo = false;
    if (!cuerpo.data) {
      aviso = cuerpo.error ?? "No se ha podido leer el mapa.";
      return;
    }
    if (cuerpo.data.length === 0) {
      aviso = "El mapa no tiene marcas con nombres como «T 1» (tramo) o «P 1» (aparcamiento).";
      return;
    }
    tramos = sustituir ? sustituirTramos(tramos, cuerpo.data) : completarTramos(tramos, cuerpo.data);
    const faltan = (campo: "tramo" | "aparcamiento") =>
      tramos.filter((t) => !t[campo]).map((t) => t.nombre).join(", ");
    const [sinAparcamiento, sinPunto] = [faltan("aparcamiento"), faltan("tramo")];
    aviso = [
      "Tramos leídos del mapa. Revísalos antes de guardar.",
      sinAparcamiento && `Sin aparcamiento: ${sinAparcamiento}.`,
      sinPunto && `Sin punto del tramo: ${sinPunto}.`,
    ]
      .filter(Boolean)
      .join(" ");
  }

  // Al pegar o escribir un mapa se cambian los tramos por los suyos, sin pulsar nada.
  let espera: ReturnType<typeof setTimeout> | undefined;
  function alCambiarMapa(valor: string) {
    mapaUrl = valor;
    clearTimeout(espera);
    lectura++;
    leyendo = false;
    aviso = "";
    if (urlKml(valor.trim())) espera = setTimeout(() => void leerDelMapa(true), 300);
  }
  onDestroy(() => clearTimeout(espera));

  const input = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm";
</script>

{#snippet punto(i: number, campo: "aparcamiento" | "tramo", etiqueta: string)}
  {@const fallo = error(leerPunto(tramos[i][campo] ?? ""))}
  <div class="space-y-1">
    <label for="tramo-{i}-{campo}" class="text-xs font-medium">{etiqueta}</label>
    <input
      id="tramo-{i}-{campo}"
      class={input}
      value={tramos[i][campo] ?? ""}
      oninput={(e) => cambiar(i, { [campo]: e.currentTarget.value || null })}
      placeholder="Enlace o 42.5298, -5.8483"
      aria-invalid={fallo !== null}
      aria-describedby={fallo ? `tramo-${i}-${campo}-error` : undefined}
    />
    {#if fallo}<p id="tramo-{i}-{campo}-error" class="text-xs text-destructive">{fallo}</p>{/if}
  </div>
{/snippet}

<div class="space-y-4">
  <div class="space-y-1.5">
    <label for="mapa-url" class="text-sm font-medium">Mapa de la competición (enlace de Google Maps)</label>
    <input
      id="mapa-url"
      class={input}
      value={mapaUrl}
      oninput={(e) => alCambiarMapa(e.currentTarget.value)}
      placeholder="https://www.google.com/maps/d/viewer?mid=…"
      aria-invalid={errorMapa !== null}
      aria-describedby="mapa-url-ayuda"
    />
    <p id="mapa-url-ayuda" class="text-xs {errorMapa ? 'text-destructive' : 'text-muted-foreground'}">
      {errorMapa ?? "Si es un mapa de My Maps compartido con enlace, se verá en la ficha pública y los tramos pasarán a ser los marcados como «T 1» y los aparcamientos como «P 1»."}
    </p>
    {#if urlKml(mapaUrl.trim())}
      <button
        type="button"
        onclick={() => leerDelMapa(false)}
        disabled={leyendo}
        class="rounded-md border border-input px-3 py-2 text-sm hover:bg-muted disabled:opacity-50"
      >
        {leyendo ? "Leyendo el mapa…" : "Volver a leer los tramos del mapa"}
      </button>
    {/if}
    <p role="status" class="text-sm">{aviso}</p>
  </div>

  <fieldset class="space-y-3">
    <legend class="text-sm font-medium">Tramos</legend>
    {#if tramos.length > 0}
      <ul class="divide-y rounded-xl border">
        {#each tramos as tramo, i}
          <li class="grid gap-3 p-3 md:grid-cols-[8rem_1fr_1fr_auto] md:items-start">
            <div class="space-y-1">
              <label for="tramo-{i}-nombre" class="text-xs font-medium">Nombre</label>
              <input
                id="tramo-{i}-nombre"
                class={input}
                maxlength="100"
                value={tramo.nombre}
                oninput={(e) => cambiar(i, { nombre: e.currentTarget.value })}
              />
            </div>
            {@render punto(i, "aparcamiento", "Aparcamiento")}
            {@render punto(i, "tramo", "Punto del tramo")}
            <button
              type="button"
              onclick={() => (tramos = tramos.filter((_, j) => j !== i))}
              class="text-sm text-destructive underline md:mt-7"
              aria-label="Quitar el tramo {tramo.nombre}"
            >
              Quitar
            </button>
            <div class="space-y-1 md:col-span-full">
              <label for="tramo-{i}-notas" class="text-xs font-medium">Notas para los pescadores (opcional)</label>
              <textarea
                id="tramo-{i}-notas"
                class={input}
                rows="1"
                maxlength="500"
                placeholder="Ej.: camino cortado, entrar por el puente"
                value={tramo.notas ?? ""}
                oninput={(e) => cambiar(i, { notas: e.currentTarget.value || undefined })}
              ></textarea>
            </div>
          </li>
        {/each}
      </ul>
    {/if}
    <div class="flex items-end gap-2">
      <div class="flex-1 space-y-1">
        <label for="tramos-nuevos" class="text-xs font-medium">Añadir tramos (separados por coma)</label>
        <input
          id="tramos-nuevos"
          class={input}
          bind:value={nuevos}
          placeholder="T1, T2, T3"
          onkeydown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            anadir();
          }}
        />
      </div>
      <button type="button" onclick={anadir} disabled={!nuevos.trim()} class="rounded-md border border-input px-3 py-2 text-sm hover:bg-muted disabled:opacity-50">
        Añadir
      </button>
    </div>
  </fieldset>
</div>
