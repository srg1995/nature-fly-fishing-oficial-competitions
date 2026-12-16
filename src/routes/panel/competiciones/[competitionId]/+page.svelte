<script lang="ts">
  import { enhance } from "$app/forms";
  import Alert from "$lib/components/ui/Alert.svelte";
  import { estadoLabel } from "$lib/public-competitions";
  import type { SubmitFunction } from "@sveltejs/kit";
  import LiveRanking from "$lib/components/dashboard/LiveRanking.svelte";
  import RecentCatches from "$lib/components/dashboard/RecentCatches.svelte";
  import TopFish from "$lib/components/dashboard/TopFish.svelte";
  import StatCard from "$lib/components/ui/StatCard.svelte";
  import { formatPuntos } from "$lib/utils";
  import type { ActionData, PageData } from "./$types";

  let { data, form }: { data: PageData; form: ActionData } = $props();

  function confirmar(texto: string | undefined): SubmitFunction {
    return ({ cancel }) => {
      if (texto && !confirm(texto)) cancel();
    };
  }
</script>

<div class="space-y-6">
  {#if data.ciclo}
    <section class="rounded-xl border bg-card p-4 space-y-3">
      <div class="flex flex-wrap items-center gap-2">
        <h2 class="font-semibold">Estado de la competición</h2>
        <span class="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
          {estadoLabel[data.ciclo.estado]}
        </span>
      </div>

      {#if form && "errorEstado" in form && form.errorEstado}
        <Alert message={form.errorEstado} />
      {:else if form && "estadoNuevo" in form && form.estadoNuevo}
        <Alert kind="success" message={`La competición pasa a «${estadoLabel[form.estadoNuevo]}».`} />
      {/if}

      {#if data.ciclo.transiciones.length === 0}
        <p class="text-sm text-muted-foreground">Competición archivada.</p>
      {:else}
        <ul class="space-y-2">
          {#each data.ciclo.transiciones as t (t.a)}
            <li class="flex flex-wrap items-center gap-3">
              <form method="POST" action="?/estado" use:enhance={confirmar(t.confirmar)}>
                <input type="hidden" name="estado" value={t.a} />
                <button
                  disabled={!!t.bloqueo}
                  class="rounded-md px-3 py-2 text-sm font-medium disabled:opacity-50 {t.a === 'borrador' || t.a === 'en_curso' && data.ciclo.estado === 'finalizada'
                    ? 'border border-input hover:bg-muted'
                    : 'bg-primary text-primary-foreground hover:opacity-90'}"
                >
                  {t.etiqueta}
                </button>
              </form>
              <span class="text-sm {t.bloqueo ? 'text-amber-700' : 'text-muted-foreground'}">
                {t.bloqueo ?? t.descripcion}
              </span>
            </li>
          {/each}
        </ul>
      {/if}
      {#if data.ciclo.estado === "en_curso"}
        <p class="text-sm text-muted-foreground">
          Publica las mangas a los pescadores y ciérralas desde <a href="/panel/competiciones/{data.competition.id}/plicas" class="underline">Plicas</a>.
        </p>
      {/if}
    </section>
  {/if}

  <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
    <StatCard label="Pescadores" value={data.stats.totalPescadores} />
    <StatCard label="Capturas" value={data.stats.totalCapturas} />
    <StatCard label="Puntos" value={formatPuntos(data.stats.totalPuntos)} />
    <StatCard label="Mangas activas" value={data.stats.mangasActivas} />
  </div>

  <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
    <LiveRanking pescadores={data.topPescadores} />
    <TopFish fish={data.bestFish} />
  </div>

  <RecentCatches catches={data.recentCatches} />
</div>
