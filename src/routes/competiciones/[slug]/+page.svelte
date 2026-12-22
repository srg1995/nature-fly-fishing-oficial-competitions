<script lang="ts">
  import { estadoLabel, formatRange, nivelLabel } from "$lib/public-competitions";
  import EnlacesTramo from "$lib/components/ui/EnlacesTramo.svelte";
  import { puntoDeTramo, urlEmbebida } from "$lib/mapas";
  import type { PageData } from "./$types";

  export let data: PageData;

  $: mapaEmbebido = urlEmbebida(data.competition.mapaUrl);
</script>

<div class="min-h-screen bg-background">
  <div class="max-w-5xl mx-auto p-6 space-y-6">
    <a
      href="/competiciones"
      class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
    >
      Volver a competiciones
    </a>

    <div class="space-y-3">
      <div class="flex flex-wrap gap-2">
        <span class="inline-flex rounded-full border border-border px-2 py-0.5 text-xs">
          {nivelLabel[data.competition.nivel]}
        </span>
        <span class="inline-flex rounded-full bg-primary/10 text-primary px-2 py-0.5 text-xs">
          {estadoLabel[data.competition.estado]}
        </span>
      </div>
      <h1 class="text-3xl font-bold">{data.competition.nombre}</h1>
      {#if data.competition.edicion}
        <p class="text-muted-foreground">{data.competition.edicion}</p>
      {/if}
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div class="rounded-xl border border-border bg-card p-5">
        <div class="text-xs text-muted-foreground">Fechas</div>
        <div class="font-medium">
          {formatRange(data.competition.fechaInicio, data.competition.fechaFin)}
        </div>
      </div>

      {#if data.competition.lugar}
        <div class="rounded-xl border border-border bg-card p-5">
          <div class="text-xs text-muted-foreground">Lugar</div>
          <div class="font-medium">{data.competition.lugar}</div>
        </div>
      {/if}

      {#if data.competition.organizador}
        <div class="rounded-xl border border-border bg-card p-5">
          <div class="text-xs text-muted-foreground">Organizador</div>
          <div class="font-medium">{data.competition.organizador}</div>
        </div>
      {/if}

      <div class="rounded-xl border border-border bg-card p-5">
        <div class="text-xs text-muted-foreground">Mangas</div>
        <div class="font-medium">{data.competition.totalMangas}</div>
      </div>

      <div class="rounded-xl border border-border bg-card p-5">
        <div class="text-xs text-muted-foreground">Talla mínima</div>
        <div class="font-medium">{data.competition.minimaLongitud} cm</div>
      </div>
    </div>

    {#if data.competition.descripcion}
      <div class="rounded-xl border border-border bg-card p-5">
        <h2 class="font-semibold mb-2">Descripción</h2>
        <p class="text-sm text-muted-foreground whitespace-pre-wrap">
          {data.competition.descripcion}
        </p>
      </div>
    {/if}

    {#if data.competition.rios.length > 0}
      <div class="rounded-xl border border-border bg-card p-5">
        <h2 class="font-semibold mb-2">Ríos</h2>
        <div class="flex flex-wrap gap-2">
          {#each data.competition.rios as rio}
            <span class="inline-flex rounded-full border border-border px-2 py-0.5 text-xs">
              {rio}
            </span>
          {/each}
        </div>
      </div>
    {/if}

    {#if data.competition.tramos.length > 0}
      <div class="rounded-xl border border-border bg-card p-5">
        <h2 class="font-semibold mb-2">Tramos</h2>
        <ul class="divide-y divide-border">
          {#each data.competition.tramos as nombre}
            {@const punto = puntoDeTramo(data.competition.tramosMapa, nombre)}
            <li class="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <span class="font-medium">{nombre}</span>
              {#if punto}<EnlacesTramo tramo={punto} />{/if}
            </li>
          {/each}
        </ul>
      </div>
    {/if}

    {#if data.competition.mapaUrl}
      <div class="rounded-xl border border-border bg-card p-5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="font-semibold">Mapa</h2>
          <a
            href={data.competition.mapaUrl}
            target="_blank"
            rel="noopener noreferrer"
            class="text-sm text-primary hover:underline"
          >
            Abrir en Google Maps
          </a>
        </div>
        {#if mapaEmbebido}
          <iframe
            src={mapaEmbebido}
            title="Mapa de {data.competition.nombre}"
            loading="lazy"
            referrerpolicy="no-referrer"
            class="h-[420px] w-full rounded-lg border border-border"
          ></iframe>
        {/if}
      </div>
    {/if}
  </div>
</div>
