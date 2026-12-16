<script lang="ts">
  import { page } from "$app/stores";
  import ThemeToggle from "$lib/components/layout/ThemeToggle.svelte";
  import type { LayoutData } from "./$types";

  export let data: LayoutData;

  // «Capturas» y «Plica en el río» no salen en el panel: las capturas se revisan
  // y corrigen en «Plicas», y la plica del río es la de los pescadores.
  const esAdmin = data.session.rol === "admin" || data.session.rol === "super_admin";
  const tabs = [
    { href: "", label: "Dashboard", soloAdmin: false },
    { href: "participantes", label: "Participantes", soloAdmin: false },
    { href: "lotes", label: "Lotes", soloAdmin: true },
    { href: "plicas", label: "Plicas", soloAdmin: true },
    { href: "clasificacion", label: "Clasificación", soloAdmin: false },
    { href: "resultados", label: "Resultados", soloAdmin: false },
    { href: "accesos", label: "Accesos de pescadores", soloAdmin: true },
    { href: "admin", label: "Administración", soloAdmin: true },
  ].filter((t) => esAdmin || !t.soloAdmin);

  $: base = `/panel/competiciones/${data.competition.id}`;

  /** Pestaña activa: el Dashboard solo en su ruta; las demás también en sus subpáginas. */
  function esActiva(href: string, pathname: string): boolean {
    const ruta = pathname.replace(/\/$/, "");
    if (href === "") return ruta === base;
    return ruta === `${base}/${href}` || ruta.startsWith(`${base}/${href}/`);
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
    <nav aria-label="Secciones de la competición" class="max-w-7xl mx-auto px-4 flex gap-1 overflow-x-auto">
      {#each tabs as tab}
        {@const activa = esActiva(tab.href, $page.url.pathname)}
        <a
          href={`${base}/${tab.href}`}
          aria-current={activa ? "page" : undefined}
          class="whitespace-nowrap border-b-2 px-3 py-2 text-sm transition-colors {activa
            ? 'border-primary font-semibold text-foreground'
            : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground'}"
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
