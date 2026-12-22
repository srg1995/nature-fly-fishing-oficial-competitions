<script lang="ts">
  import { enlaceEnMapa, enlaceRuta, enlaceVer, type TramoMapa } from "$lib/mapas";

  let { tramo, mapaUrl = null }: { tramo: TramoMapa; mapaUrl?: string | null } = $props();

  // Google no pinta rutas sobre un My Maps: el aparcamiento se abre en el mapa de
  // la competición, con sus marcas, y la ruta va en un botón aparte.
  const aparcamientoEnMapa = $derived(tramo.aparcamiento ? enlaceEnMapa(mapaUrl, tramo.aparcamiento) : null);

  const boton = "inline-block rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium hover:bg-muted";
</script>

<div class="space-y-2">
  {#if tramo.notas}
    <div class="flex items-start gap-2 rounded-md border border-warning-border bg-warning-soft px-3 py-2 text-sm text-warning">
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="mt-0.5 h-4 w-4 shrink-0"
      >
        <path d="M12 3 2 20h20L12 3Z" />
        <path d="M12 10v4M12 17h.01" />
      </svg>
      <p class="min-w-0 whitespace-pre-line break-words"><span class="sr-only">Aviso del tramo {tramo.nombre}: </span>{tramo.notas}</p>
    </div>
  {/if}
  <div class="flex flex-wrap gap-2">
    {#if tramo.aparcamiento}
      <a href={aparcamientoEnMapa ?? enlaceRuta(tramo.aparcamiento)} target="_blank" rel="noopener noreferrer" class={boton}>
        Cómo llegar al aparcamiento<span class="sr-only"> del tramo {tramo.nombre} (se abre en Google Maps)</span>
      </a>
      {#if aparcamientoEnMapa}
        <a href={enlaceRuta(tramo.aparcamiento)} target="_blank" rel="noopener noreferrer" class={boton}>
          Ruta en coche<span class="sr-only"> al aparcamiento del tramo {tramo.nombre} (se abre en Google Maps)</span>
        </a>
      {/if}
    {/if}
    {#if tramo.tramo}
      <a href={enlaceEnMapa(mapaUrl, tramo.tramo) ?? enlaceVer(tramo.tramo)} target="_blank" rel="noopener noreferrer" class={boton}>
        Ver tramo<span class="sr-only"> {tramo.nombre} (se abre en Google Maps)</span>
      </a>
    {/if}
  </div>
</div>
