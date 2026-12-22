<script lang="ts">
  import { urlEmbebida } from "$lib/mapas";

  let { mapaUrl, nombre }: { mapaUrl: string; nombre: string } = $props();

  const embebido = $derived(urlEmbebida(mapaUrl));
</script>

<div class="space-y-3">
  <div class="flex flex-wrap items-center justify-between gap-2">
    <h2 class="font-semibold">Mapa</h2>
    <a href={mapaUrl} target="_blank" rel="noopener noreferrer" class="text-sm text-primary hover:underline">
      Abrir en Google Maps
    </a>
  </div>
  {#if embebido}
    <iframe
      src={embebido}
      title="Mapa de {nombre}"
      loading="lazy"
      referrerpolicy="no-referrer"
      class="h-[420px] w-full rounded-lg border border-border"
    ></iframe>
  {/if}
</div>
