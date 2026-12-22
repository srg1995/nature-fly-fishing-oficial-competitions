<script lang="ts">
  /** Contraseña oculta por defecto; el botón del ojo la muestra u oculta. */
  let { password, etiqueta = "contraseña" }: { password: string | null | undefined; etiqueta?: string } = $props();

  let visible = $state(false);
</script>

{#if password}
  <span class="inline-flex items-center gap-2">
    <span class="font-mono">{visible ? password : "••••••"}</span>
    <button
      type="button"
      onclick={() => (visible = !visible)}
      aria-pressed={visible}
      aria-label={visible ? `Ocultar ${etiqueta}` : `Mostrar ${etiqueta}`}
      title={visible ? "Ocultar" : "Mostrar"}
      class="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
    >
      {#if visible}
        <svg aria-hidden="true" viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 3l18 18" />
          <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
          <path d="M9.9 5.1A9.8 9.8 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-3.1 3.9M6.1 6.1C3.8 7.7 2.5 12 2.5 12S6 19 12 19a9.6 9.6 0 0 0 4.2-.9" />
        </svg>
      {:else}
        <svg aria-hidden="true" viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      {/if}
    </button>
  </span>
{:else}
  <span class="text-muted-foreground">—</span>
{/if}
