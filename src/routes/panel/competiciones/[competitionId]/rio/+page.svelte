<script lang="ts">
  import { onMount } from "svelte";
  import { formatPuntos } from "$lib/utils";
  import { buscarPorPlica, resumirPlica } from "$lib/plica";
  import { calcularPuntos, esTallaMinima } from "$lib/puntuacion";
  import {
    borrarPendiente,
    cambiarHora,
    capturasDe,
    claveCola,
    claveParticipantes,
    leerMedida,
    marcarSincronizadas,
    nuevaCaptura,
    paraEnviar,
    parsearCola,
    pendientes,
    pulsarTecla,
    type CapturaLocal,
  } from "$lib/plica-rio";
  import type { PageData } from "./$types";

  let { data }: { data: PageData } = $props();

  type ParticipanteRio = PageData["participantes"][number];

  const competitionId = $derived(data.competition.id);
  const totalMangas = $derived(data.competition.totalMangas);
  const TECLAS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "⌫"];

  let participantes = $state<ParticipanteRio[]>([]);
  let cola = $state<CapturaLocal[]>([]);
  let cargado = $state(false);
  let online = $state(true);
  let sincronizando = $state(false);
  let errorEnvio = $state("");

  let plica = $state("");
  let manga = $state(1);
  let actual = $state<ParticipanteRio | null>(null);
  let medida = $state("");

  const encontrado = $derived(buscarPorPlica(participantes, plica));
  const valorMedida = $derived(leerMedida(medida));
  const capturasActuales = $derived(actual ? capturasDe(cola, actual.id, manga) : []);
  const resumen = $derived(resumirPlica(capturasActuales.map((c) => c.longitudCm)));
  const numPendientes = $derived(pendientes(cola).length);

  const claveSeleccion = $derived(`plica-rio:${competitionId}:seleccion`);

  onMount(() => {
    // Participantes: los del servidor si hay; si no, los guardados la última vez
    if (data.participantes.length > 0) {
      participantes = data.participantes;
      localStorage.setItem(claveParticipantes(competitionId), JSON.stringify(data.participantes));
    } else {
      try {
        participantes = JSON.parse(localStorage.getItem(claveParticipantes(competitionId)) ?? "[]");
      } catch {
        participantes = [];
      }
    }
    cola = parsearCola(localStorage.getItem(claveCola(competitionId)));

    // Si se recarga la página (móvil bloqueado, etc.) se vuelve a la misma plica
    try {
      const sel = JSON.parse(localStorage.getItem(claveSeleccion) ?? "null") as { id: string; manga: number } | null;
      if (sel) {
        actual = participantes.find((p) => p.id === sel.id) ?? null;
        manga = sel.manga;
      }
    } catch {
      /* selección corrupta: se ignora */
    }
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
    if (cargado) localStorage.setItem(claveCola(competitionId), JSON.stringify(cola));
  });

  $effect(() => {
    if (!cargado) return;
    localStorage.setItem(claveSeleccion, JSON.stringify(actual ? { id: actual.id, manga } : null));
  });

  async function sincronizar() {
    if (sincronizando || !navigator.onLine) return;
    const envio = paraEnviar(cola);
    if (envio.length === 0) return;
    sincronizando = true;
    try {
      const res = await fetch(`/api/competiciones/${competitionId}/plica-rio`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ capturas: envio }),
      });
      if (res.ok) {
        const body = (await res.json()) as { data: { sincronizadas: string[] } };
        cola = marcarSincronizadas(cola, body.data.sincronizadas);
        errorEnvio = "";
      } else if (res.status === 401) {
        errorEnvio = "La sesión ha caducado. Vuelve a iniciar sesión: las capturas siguen guardadas en el móvil.";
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

  function empezar() {
    if (!encontrado) return;
    actual = encontrado;
    plica = "";
    medida = "";
  }

  function anadir() {
    if (!actual || valorMedida === null) return;
    cola = [
      ...cola,
      nuevaCaptura(
        { pescadorId: actual.id, plica: actual.plica, nombre: actual.nombre, manga, longitudCm: valorMedida },
        crypto.randomUUID(),
        new Date()
      ),
    ];
    medida = "";
    navigator.vibrate?.(40);
    void sincronizar();
  }

  function borrar(c: CapturaLocal) {
    if (confirm(`¿Borrar la captura de ${c.longitudCm.toLocaleString("es-ES")} cm?`)) cola = borrarPendiente(cola, c.uid);
  }
</script>

<div class="mx-auto max-w-md space-y-4">
  <div class="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm {online ? 'bg-card' : 'border-warning-border bg-warning-soft text-warning'}">
    <span>
      {online ? "● Con conexión" : "○ Sin conexión"} ·
      {numPendientes === 0 ? "todo enviado" : `${numPendientes} ${numPendientes === 1 ? "pendiente" : "pendientes"} de enviar`}
    </span>
    {#if numPendientes > 0 && online}
      <button type="button" onclick={() => sincronizar()} disabled={sincronizando} class="font-medium text-primary hover:underline disabled:opacity-50">
        {sincronizando ? "Enviando…" : "Enviar ahora"}
      </button>
    {/if}
  </div>
  {#if errorEnvio}
    <p role="alert" class="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{errorEnvio}</p>
  {/if}

  {#if !actual}
    <section class="space-y-4 rounded-xl border bg-card p-4">
      <h2 class="text-xl font-bold">Plica en el río</h2>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label for="plica" class="mb-1 block text-sm font-medium">Nº de plica</label>
          <input
            id="plica"
            bind:value={plica}
            onkeydown={(e) => e.key === "Enter" && empezar()}
            inputmode="numeric"
            autocomplete="off"
            class="w-full rounded-md border border-input px-3 py-3 font-mono text-2xl"
          />
        </div>
        <div>
          <label for="manga" class="mb-1 block text-sm font-medium">Manga</label>
          <select id="manga" bind:value={manga} class="w-full rounded-md border border-input px-3 py-3 text-2xl">
            {#each Array.from({ length: totalMangas }, (_, i) => i + 1) as m}
              <option value={m}>{m}</option>
            {/each}
          </select>
        </div>
      </div>
      {#if encontrado}
        <p class="text-sm"><strong>{encontrado.nombre}</strong> · {encontrado.club || "Sin club"}{encontrado.tramo ? ` · ${encontrado.tramo}` : ""}</p>
      {:else if plica.trim()}
        <p class="text-sm text-destructive">No hay ningún participante con esa plica.</p>
      {/if}
      <button
        type="button"
        onclick={empezar}
        disabled={!encontrado}
        class="w-full rounded-lg bg-primary py-3 text-lg font-semibold text-primary-foreground disabled:opacity-50"
      >
        Empezar plica
      </button>
      <p class="text-center text-sm text-muted-foreground">
        ¿No se puede usar el móvil? <a href="capturas/plica" class="underline">Registro manual de plica</a>
      </p>
    </section>
  {:else}
    <section class="space-y-3 rounded-xl border bg-card p-4">
      <div class="flex items-start justify-between gap-2">
        <div>
          <p class="text-xs text-muted-foreground">Plica #{actual.plica} · Manga {manga}</p>
          <p class="text-lg font-bold">{actual.nombre}</p>
        </div>
        <button type="button" onclick={() => (actual = null)} class="rounded-md border border-input px-3 py-1.5 text-sm">
          Cambiar
        </button>
      </div>

      <output for="teclado" class="block rounded-lg border bg-background px-4 py-3 text-right font-mono text-4xl" aria-live="polite">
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
        Añadir captura{valorMedida !== null ? ` · ${formatPuntos(Math.round(calcularPuntos(valorMedida)))} pts` : ""}
      </button>
    </section>

    <section class="space-y-2 rounded-xl border bg-card p-4">
      <div class="flex justify-between text-sm">
        <span><strong>{resumen.capturas}</strong> capturas ({resumen.tallaMinima} ≥ talla)</span>
        <span><strong>{formatPuntos(resumen.puntos)}</strong> pts</span>
      </div>
      <ul class="divide-y divide-border">
        {#each capturasActuales as c (c.uid)}
          <li class="flex items-center justify-between py-2 text-sm">
            <span class="font-mono text-base {esTallaMinima(c.longitudCm) ? '' : 'text-muted-foreground'}">{c.longitudCm.toLocaleString("es-ES")} cm</span>
            {#if c.sincronizada}
              <span class="text-muted-foreground">{c.hora}</span>
            {:else}
              <label for="hora-{c.uid}" class="sr-only">Hora de la captura de {c.longitudCm} cm</label>
              <input
                id="hora-{c.uid}"
                type="time"
                value={c.hora}
                onchange={(e) => (cola = cambiarHora(cola, c.uid, e.currentTarget.value))}
                class="w-24 rounded border border-input bg-background px-1 py-0.5 text-sm"
              />
            {/if}
            <span>{c.sincronizada ? "✓ enviada" : "⏳ pendiente"}</span>
            {#if !c.sincronizada}
              <button type="button" onclick={() => borrar(c)} class="text-destructive hover:underline">Borrar</button>
            {:else}
              <span class="w-10"></span>
            {/if}
          </li>
        {:else}
          <li class="py-2 text-sm text-muted-foreground">Aún no hay capturas en esta plica.</li>
        {/each}
      </ul>
    </section>
  {/if}
</div>
