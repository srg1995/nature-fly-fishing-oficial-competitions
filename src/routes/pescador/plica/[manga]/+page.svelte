<script lang="ts">
  import { onMount } from "svelte";
  import { enhance } from "$app/forms";
  import { invalidateAll } from "$app/navigation";
  import {
    borrarPendiente,
    cambiarHora,
    leerMedida,
    marcarSincronizadas,
    nuevaCaptura,
    paraEnviar,
    parsearCola,
    pendientes,
    pulsarTecla,
    type CapturaLocal,
  } from "$lib/plica-rio";
  import type { ActionData, PageData } from "./$types";

  let { data, form }: { data: PageData; form: ActionData } = $props();

  const TECLAS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "⌫"];

  let cola = $state<CapturaLocal[]>([]);
  let cargado = $state(false);
  let online = $state(true);
  let sincronizando = $state(false);
  let errorEnvio = $state("");
  let medida = $state("");

  const plica = $derived(data.plica);
  // Cola propia de este móvil para este pescador y esta manga.
  const clave = $derived(plica ? `plica-pescador:${plica.competitionId}:${plica.pescador.id}:${data.manga}` : "");
  const valorMedida = $derived(leerMedida(medida));
  const sinEnviar = $derived(pendientes(cola).sort((a, b) => b.creadaEn - a.creadaEn));
  const cm = (n: number) => `${n.toLocaleString("es-ES")} cm`;
  const llega = (n: number) => (plica ? n >= plica.tallaMinima : true);
  const resumen = $derived.by(() => {
    const todas = [
      ...sinEnviar.map((c) => ({ longitudCm: c.longitudCm, valida: true })),
      ...(plica?.enviadas ?? []),
    ];
    return { capturas: todas.length, validas: todas.filter((c) => c.valida && llega(c.longitudCm)).length };
  });

  onMount(() => {
    if (!clave) return;
    cola = parsearCola(localStorage.getItem(clave));
    cargado = true;

    online = navigator.onLine;
    const alConectar = () => {
      online = true;
      void sincronizar();
    };
    const alDesconectar = () => (online = false);
    window.addEventListener("online", alConectar);
    window.addEventListener("offline", alDesconectar);
    const intervalo = setInterval(() => void sincronizar(), 20_000);
    void sincronizar();
    return () => {
      window.removeEventListener("online", alConectar);
      window.removeEventListener("offline", alDesconectar);
      clearInterval(intervalo);
    };
  });

  $effect(() => {
    if (cargado && clave) localStorage.setItem(clave, JSON.stringify(cola));
  });

  async function sincronizar() {
    if (sincronizando || !navigator.onLine) return;
    const envio = paraEnviar(cola);
    if (envio.length === 0) return;
    sincronizando = true;
    try {
      const res = await fetch(`/pescador/plica/${data.manga}/sincronizar`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ capturas: envio }),
      });
      if (res.ok) {
        const body = (await res.json()) as { data: { sincronizadas: string[] } };
        // Las enviadas pasan a la lista del servidor; en el móvil quedan las pendientes.
        cola = pendientes(marcarSincronizadas(cola, body.data.sincronizadas));
        errorEnvio = "";
        await invalidateAll();
      } else if (res.status === 401) {
        errorEnvio = "La sesión ha caducado. Vuelve a entrar: las capturas siguen guardadas en el móvil.";
      } else {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        errorEnvio = body?.error ?? `Error al enviar (${res.status})`;
      }
    } catch {
      // Sin red real aunque el móvil diga que sí: se reintentará
      errorEnvio = "";
    } finally {
      sincronizando = false;
    }
  }

  function anadir() {
    if (!plica || valorMedida === null) return;
    cola = [
      ...cola,
      nuevaCaptura(
        {
          pescadorId: plica.pescador.id,
          plica: plica.pescador.plica,
          nombre: plica.pescador.nombre,
          manga: data.manga,
          longitudCm: valorMedida,
        },
        crypto.randomUUID(),
        new Date()
      ),
    ];
    medida = "";
    navigator.vibrate?.(40);
    void sincronizar();
  }

  function borrar(c: CapturaLocal) {
    if (confirm(`¿Borrar la captura de ${cm(c.longitudCm)}?`)) cola = borrarPendiente(cola, c.uid);
  }
</script>

<div class="min-h-screen bg-background">
  <header class="border-b bg-card">
    <div class="mx-auto flex max-w-md items-center justify-between gap-4 p-4">
      <h1 class="text-lg font-bold">Plica de la manga {data.manga}</h1>
      <a href="/pescador" class="rounded-md border border-input px-3 py-1.5 text-sm hover:bg-muted">Volver</a>
    </div>
  </header>

  <main class="mx-auto max-w-md space-y-4 p-4">
    {#if !plica}
      <p class="rounded-lg border bg-card p-4 text-sm">{data.motivo}</p>
    {:else}
      <div
        class="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm {online
          ? 'bg-card'
          : 'border-warning-border bg-warning-soft text-warning'}"
      >
        <span>
          {online ? "● Con conexión" : "○ Sin conexión"} ·
          {sinEnviar.length === 0
            ? "todo enviado"
            : `${sinEnviar.length} ${sinEnviar.length === 1 ? "pendiente" : "pendientes"} de enviar`}
        </span>
        {#if sinEnviar.length > 0 && online}
          <button
            type="button"
            onclick={() => sincronizar()}
            disabled={sincronizando}
            class="font-medium text-primary hover:underline disabled:opacity-50"
          >
            {sincronizando ? "Enviando…" : "Enviar ahora"}
          </button>
        {/if}
      </div>
      {#if errorEnvio}
        <p role="alert" class="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {errorEnvio}
        </p>
      {/if}

      <section class="space-y-3 rounded-xl border bg-card p-4">
        <div>
          <p class="text-xs text-muted-foreground">Nº {plica.pescador.plica} · Tramo {plica.tramo}</p>
          <p class="text-lg font-bold">{plica.pescador.nombre}</p>
        </div>

        {#if plica.finalizada}
          <p class="rounded-lg border border-success-border bg-success-soft p-3 text-sm font-medium text-success">
            ✓ Plica finalizada. {plica.pescador.nombre} ya puede revisarla y aceptarla desde su móvil.
          </p>
        {:else}
        <output
          for="teclado"
          class="block rounded-lg border bg-background px-4 py-3 text-right font-mono text-4xl"
          aria-live="polite"
        >
          {medida || "—"} <span class="text-xl text-muted-foreground">cm</span>
        </output>

        <div id="teclado" class="grid grid-cols-3 gap-2" role="group" aria-label="Teclado de medidas">
          {#each TECLAS as t}
            <button
              type="button"
              onclick={() => (medida = pulsarTecla(medida, t))}
              class="rounded-lg border border-input bg-background py-4 text-2xl font-semibold active:bg-muted {t === '0' ? 'col-span-2' : ''}"
              aria-label={t === "⌫" ? "Borrar" : t}
            >
              {t}
            </button>
          {/each}
        </div>

        <button
          type="button"
          onclick={anadir}
          disabled={valorMedida === null}
          class="w-full rounded-lg bg-primary py-4 text-xl font-semibold text-primary-foreground disabled:opacity-50"
        >
          Añadir captura{valorMedida !== null && !llega(valorMedida) ? " (bajo talla)" : ""}
        </button>
        {/if}
      </section>

      <section class="space-y-2 rounded-xl border bg-card p-4">
        <p class="text-sm">
          <strong>{resumen.capturas}</strong> capturas · <strong>{resumen.validas}</strong> válidas
          (≥ {cm(plica.tallaMinima)})
        </p>
        <ul class="divide-y divide-border">
          {#each sinEnviar as c (c.uid)}
            <li class="flex items-center justify-between gap-2 py-2 text-sm">
              <span class="font-mono text-base {llega(c.longitudCm) ? '' : 'text-muted-foreground'}">{cm(c.longitudCm)}</span>
              <label for="hora-{c.uid}" class="sr-only">Hora de la captura de {cm(c.longitudCm)}</label>
              <input
                id="hora-{c.uid}"
                type="time"
                value={c.hora}
                onchange={(e) => (cola = cambiarHora(cola, c.uid, e.currentTarget.value))}
                class="w-24 rounded border border-input bg-background px-1 py-0.5 text-sm"
              />
              <span>⏳ pendiente</span>
              <button type="button" onclick={() => borrar(c)} class="text-destructive hover:underline">Borrar</button>
            </li>
          {/each}
          {#each plica.enviadas as c (c.id)}
            <li class="flex items-center justify-between gap-2 py-2 text-sm">
              <span
                class="font-mono text-base {!c.valida
                  ? 'text-destructive line-through'
                  : llega(c.longitudCm)
                    ? ''
                    : 'text-muted-foreground'}">{cm(c.longitudCm)}</span
              >
              <span class="text-muted-foreground">{c.hora ?? ""}</span>
              <span>{c.valida ? "✓ enviada" : "anulada"}</span>
            </li>
          {/each}
          {#if sinEnviar.length === 0 && plica.enviadas.length === 0}
            <li class="py-2 text-sm text-muted-foreground">Aún no hay capturas en esta plica.</li>
          {/if}
        </ul>
        <p class="text-xs text-muted-foreground">
          Las enviadas ya no se pueden borrar desde aquí; si hay un error, avisa a la organización. Al terminar,
          finaliza la plica para que {plica.pescador.nombre} pueda aceptarla desde su móvil.
        </p>
      </section>

      {#if form && "error" in form && form.error}
        <p role="alert" class="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {form.error}
        </p>
      {/if}

      {#if !plica.finalizada}
        <form
          method="POST"
          action="?/finalizar"
          use:enhance={({ cancel }) => {
            if (!confirm(`¿Finalizar la plica de ${plica.pescador.nombre}? Después ya no podrás añadir capturas.`)) cancel();
          }}
        >
          <input type="hidden" name="pendientes" value={sinEnviar.length} />
          <button
            disabled={sinEnviar.length > 0}
            class="w-full rounded-lg border-2 border-primary py-3 text-lg font-semibold text-primary disabled:opacity-50"
          >
            Finalizar plica
          </button>
          {#if sinEnviar.length > 0}
            <p class="mt-1 text-xs text-muted-foreground">Envía las capturas pendientes antes de finalizar.</p>
          {/if}
        </form>
      {/if}
    {/if}
  </main>
</div>
