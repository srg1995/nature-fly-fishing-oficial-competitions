<script lang="ts">
  import { page } from "$app/stores";
  import ThemeToggle from "$lib/components/layout/ThemeToggle.svelte";
  import type { LayoutData } from "./$types";

  export let data: LayoutData;

  const tabs = [
    { href: "", label: "Dashboard" },
    { href: "participantes", label: "Participantes" },
    { href: "capturas", label: "Capturas" },
    { href: "rio", label: "Plica en el río" },
    { href: "clasificacion", label: "Clasificación" },
    { href: "resultados", label: "Resultados" },
  ];

  if (data.session.rol === "admin" || data.session.rol === "super_admin") {
    tabs.push({ href: "accesos", label: "Accesos de pescadores" });
    tabs.push({ href: "admin", label: "Administración" });
  }
</script>

<div class="min-h-screen bg-background">
  {#if $page.url.pathname.endsWith("/rio")}
  <!-- Plica en el río: cabecera mínima, pensada para el móvil -->
  <header class="border-b bg-card">
    <div class="mx-auto flex max-w-md items-center justify-between gap-2 px-4 py-2">
      <a href={`/panel/competiciones/${data.competition.id}`} class="truncate text-sm font-semibold">
        ← {data.competition.nombre}
      </a>
      <ThemeToggle />
    </div>
  </header>
  <main class="mx-auto max-w-md p-3">
    <slot />
  </main>
  {:else}
  <header class="border-b bg-card print:hidden">
    <div class="max-w-7xl mx-auto p-4 flex items-center justify-between gap-4">
      <div>
        <a href="/panel/competiciones" class="text-xs text-muted-foreground hover:underline">← Competiciones</a>
        <h1 class="text-xl font-bold">{data.competition.nombre}</h1>
        <p class="text-sm text-muted-foreground">{data.competition.edicion}</p>
      </div>
      <div class="flex items-center gap-2">
        <ThemeToggle />
        <a href="/logout" class="rounded-md border border-input px-3 py-1.5 text-sm hover:bg-muted">
          Cerrar sesión
        </a>
      </div>
    </div>
    <nav class="max-w-7xl mx-auto px-4 pb-3 flex flex-wrap gap-2">
      {#each tabs as tab}
        <a
          href={`/panel/competiciones/${data.competition.id}/${tab.href}`}
          class="rounded-md border border-input bg-background px-3 py-1.5 text-sm hover:bg-muted"
        >
          {tab.label}
        </a>
      {/each}
    </nav>
  </header>
  <main class="max-w-7xl mx-auto p-6">
    <slot />
  </main>
  {/if}
</div>
