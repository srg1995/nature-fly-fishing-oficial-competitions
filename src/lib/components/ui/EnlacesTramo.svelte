<script lang="ts">
  import { enlaceRuta, enlaceVer, type TramoMapa } from "$lib/mapas";

  let { tramo }: { tramo: TramoMapa } = $props();

  const boton = "inline-block rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium hover:bg-muted";
</script>

<span class="flex flex-wrap gap-2">
  {#if tramo.aparcamiento}
    <a href={enlaceRuta(tramo.aparcamiento)} target="_blank" rel="noopener noreferrer" class={boton}>
      Cómo llegar al aparcamiento<span class="sr-only"> del tramo {tramo.nombre} (se abre en Google Maps)</span>
    </a>
  {/if}
  {#if tramo.tramo}
    <a href={enlaceVer(tramo.tramo)} target="_blank" rel="noopener noreferrer" class={boton}>
      Ver tramo<span class="sr-only"> {tramo.nombre} (se abre en Google Maps)</span>
    </a>
  {/if}
</span>
