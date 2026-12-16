<script lang="ts">
  import type { PageData } from "./$types";

  let { data }: { data: PageData } = $props();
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
        Plica <strong>{data.pescador.plica}</strong>
        {#if data.pescador.club}· {data.pescador.club}{/if}
      </p>
      <p class="text-xs text-muted-foreground">Usuario: {data.usuario}</p>
    </section>

    <section class="rounded-xl border bg-card p-4 space-y-2">
      <h2 class="font-semibold">Mis mangas</h2>
      <p class="text-sm text-muted-foreground">
        Cuando la organización cargue el sorteo, aquí verás en cada una de las
        {data.competicion.totalMangas} mangas dónde pescas y a quién controlas, con su plica ya rellena.
      </p>
    </section>

    <section class="rounded-xl border bg-card p-4 space-y-2">
      <h2 class="font-semibold">Clasificación</h2>
      <p class="text-sm text-muted-foreground">
        Se mostrará aquí cuando la organización la publique, después de revisar todas las plicas.
      </p>
    </section>
  </main>
</div>
