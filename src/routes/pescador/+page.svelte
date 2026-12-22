<script lang="ts">
  import { enhance } from "$app/forms";
  import Alert from "$lib/components/ui/Alert.svelte";
  import EnlacesTramo from "$lib/components/ui/EnlacesTramo.svelte";
  import type { ActionData, PageData } from "./$types";

  let { data, form }: { data: PageData; form: ActionData } = $props();
  const cm = (n: number) => `${n.toLocaleString("es-ES")} cm`;
</script>

<div class="min-h-screen bg-background">
  <header class="border-b bg-card">
    <div class="max-w-xl mx-auto p-4 flex items-start justify-between gap-4">
      <div>
        <h1 class="text-lg font-bold">{data.competicion.nombre}</h1>
        <p class="text-sm text-muted-foreground">
          {data.competicion.edicion} · {data.competicion.lugar}
        </p>
      </div>
      <a href="/logout" class="rounded-md border border-input px-3 py-1.5 text-sm hover:bg-muted">Salir</a>
    </div>
  </header>

  <main class="max-w-xl mx-auto p-4 space-y-4">
    <section class="rounded-xl border bg-card p-4 space-y-1">
      <h2 class="text-sm text-muted-foreground">Pescador</h2>
      <p class="text-xl font-semibold">{data.pescador.nombre}</p>
      <p class="text-sm">
        Nº de inscripción <strong>{data.pescador.plica}</strong>
      </p>
      <p class="text-xs text-muted-foreground">Usuario: {data.usuario}</p>
    </section>

    {#if form && "aceptada" in form}
      <Alert kind="success" message={`Plica de la manga ${form.aceptada} aceptada.`} />
    {:else if form && "error" in form && form.error}
      <Alert message={form.error} />
    {/if}

    <section class="rounded-xl border bg-card p-4 space-y-2">
      <h2 class="font-semibold">Mis mangas</h2>
      <ul class="divide-y">
        {#each data.mangas as m (m.manga)}
          <li class="flex items-start justify-between gap-3 py-2.5">
            <span class="font-medium">Manga {m.manga}</span>
            <span class="text-right text-sm">
              {#if !m.visible}
                <span class="text-muted-foreground">Se verá cuando la organización la publique</span>
              {:else if m.rol === "pesca"}
                <span class="rounded bg-success-soft px-2 py-0.5 text-xs font-medium text-success">Pescas</span>
                en el tramo <strong>{m.tramo}</strong>
                {#if m.leControla}<br /><span class="text-muted-foreground">te controla {m.leControla}</span>{/if}
              {:else if m.rol === "control"}
                <span class="rounded bg-warning-soft px-2 py-0.5 text-xs font-medium text-warning">Controlas</span>
                el tramo <strong>{m.tramo}</strong>
                {#if m.controlaA}<br /><span class="text-muted-foreground">a {m.controlaA}</span>{/if}
                {#if "anotar" in m && m.anotar}
                  <br /><span class="text-xs text-muted-foreground">No puedes hacer la plica: {m.anotar}.</span>
                {:else if "anotar" in m && m.finalizada}
                  <br /><span class="text-sm font-medium text-success">✓ Plica finalizada</span>
                  <a href="/pescador/plica/{m.manga}" class="text-sm text-primary hover:underline">Ver</a>
                {:else if "anotar" in m}
                  <br /><a
                    href="/pescador/plica/{m.manga}"
                    class="mt-1 inline-block rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground"
                  >Hacer la plica</a>
                {/if}
              {:else}
                <span class="text-muted-foreground">Sin asignar todavía</span>
              {/if}
            </span>
          </li>
          {#if m.visible && m.tramo}
            <li class="!border-t-0 space-y-2 pb-3">
              {#if m.punto}<EnlacesTramo tramo={m.punto} mapaUrl={data.competicion.mapaUrl} />{/if}
              {#if !m.punto?.aparcamiento}
                <p class="text-sm text-muted-foreground">La organización aún no ha indicado el aparcamiento de este tramo.</p>
              {/if}
            </li>
          {/if}
          {#if m.plica}
            <li class="space-y-2 pb-3">
              <p class="text-sm font-medium">Tu plica de la manga {m.manga}</p>
              {#if m.plica.capturas.length === 0}
                <p class="text-sm text-muted-foreground">{m.plica.finalizada ? "Plica sin capturas." : "Tu controlador aún no ha apuntado capturas."}</p>
              {:else}
                <ul class="flex flex-wrap gap-1">
                  {#each m.plica.capturas as c (c.id)}
                    <li
                      class="rounded border px-1.5 py-0.5 font-mono text-xs {!c.valida
                        ? 'bg-destructive/10 text-destructive line-through'
                        : c.bajoTalla
                          ? 'border-dashed text-muted-foreground'
                          : 'bg-background'}"
                      title={!c.valida ? "Anulada" : c.bajoTalla ? `Bajo talla (< ${cm(data.competicion.tallaMinima)})` : (c.hora ?? "")}
                    >
                      {cm(c.longitudCm)}
                    </li>
                  {/each}
                </ul>
                <p class="text-xs text-muted-foreground">
                  {m.plica.capturas.filter((c) => c.valida && !c.bajoTalla).length} válidas (≥ {cm(data.competicion.tallaMinima)}).
                </p>
              {/if}
              {#if m.plica.aceptacion === "aceptada"}
                <p class="text-sm font-medium text-success">✓ Plica aceptada</p>
              {:else if m.plica.abierta}
                {#if m.plica.aceptacion === "cambiada"}
                  <p class="text-sm text-warning">Tu plica ha cambiado desde que la aceptaste: revísala y vuelve a aceptarla.</p>
                {/if}
                <form method="POST" action="?/aceptar" use:enhance>
                  <input type="hidden" name="manga" value={m.manga} />
                  <input type="hidden" name="huella" value={m.plica.huella} />
                  <button class="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground">
                    Aceptar plica
                  </button>
                </form>
              {:else if !m.plica.finalizada}
                <p class="text-sm text-muted-foreground">
                  Tu controlador todavía no ha finalizado la plica: podrás aceptarla cuando la finalice.
                </p>
              {:else}
                <p class="text-sm text-muted-foreground">Sin aceptar</p>
              {/if}
            </li>
          {/if}
        {/each}
      </ul>
      {#if data.competicion.mapaUrl}
        <a href={data.competicion.mapaUrl} target="_blank" rel="noopener noreferrer" class="inline-block text-sm text-primary hover:underline">
          Ver el mapa de la competición
        </a>
      {/if}
    </section>

    <section class="rounded-xl border bg-card p-4 space-y-2">
      <h2 class="font-semibold">Clasificación</h2>
      <p class="text-sm text-muted-foreground">
        Se mostrará aquí cuando la organización la publique, después de revisar todas las plicas.
      </p>
    </section>
  </main>
</div>
