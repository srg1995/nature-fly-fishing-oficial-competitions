<script lang="ts">
  import { onMount } from "svelte";
  import { leerCredencialesDeHash } from "$lib/credenciales";

  let usuario = $state("");
  let password = $state("");
  let error = $state<string | null>(null);
  let loading = $state(false);

  /** Solo se permite volver a rutas internas tras el login. */
  function destinoSeguro(destino: string | null, porDefecto: string): string {
    if (destino && destino.startsWith("/") && !destino.startsWith("//")) return destino;
    return porDefecto;
  }

  async function entrar() {
    error = null;
    loading = true;

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ usuario, password }),
      });

      const body = (await res.json()) as { error?: string; data?: { redirect?: string } };
      if (!res.ok) {
        error = body.error ?? "Usuario o contraseña incorrectos";
        loading = false;
        return;
      }

      const porDefecto = body.data?.redirect ?? "/panel";
      const next = new URLSearchParams(window.location.search).get("next");
      // El pescador siempre va a su página; el staff puede volver a donde iba.
      window.location.href = porDefecto === "/pescador" ? porDefecto : destinoSeguro(next, porDefecto);
    } catch {
      error = "Error de conexión. Inténtalo de nuevo.";
      loading = false;
    }
  }

  function onSubmit(event: SubmitEvent) {
    event.preventDefault();
    void entrar();
  }

  onMount(() => {
    // El QR de la hoja del pescador trae usuario y contraseña tras el '#'.
    const credenciales = leerCredencialesDeHash(window.location.hash);
    if (credenciales) {
      history.replaceState(null, "", window.location.pathname + window.location.search);
      usuario = credenciales.usuario;
      password = credenciales.password;
      void entrar();
    }
  });
</script>

<div class="min-h-screen bg-gradient-to-br from-river-900 via-river-800 to-forest-900 flex items-center justify-center p-4">
  <div class="w-full max-w-md space-y-6">
    <div class="text-center text-white">
      <h1 class="text-2xl font-bold">Nature Fly Fishing</h1>
      <p class="text-river-200 mt-1 text-sm">Competiciones de pesca a mosca</p>
    </div>

    <div class="rounded-xl border border-white/20 bg-white p-6 shadow-2xl space-y-4">
      <div>
        <h2 class="text-xl font-semibold">Iniciar sesión</h2>
        <p class="text-sm text-muted-foreground">
          Pescadores: usa el usuario y la contraseña de tu hoja. Organización: tu email.
        </p>
      </div>

      <form class="space-y-4" onsubmit={onSubmit}>
        <div class="space-y-1.5">
          <label for="usuario" class="text-sm font-medium">Usuario o email</label>
          <input
            id="usuario"
            type="text"
            bind:value={usuario}
            class="h-11 w-full rounded-md border border-input px-3"
            autocomplete="username"
            autocapitalize="none"
            spellcheck="false"
            required
          />
        </div>

        <div class="space-y-1.5">
          <label for="password" class="text-sm font-medium">Contraseña</label>
          <input
            id="password"
            type="password"
            bind:value={password}
            class="h-11 w-full rounded-md border border-input px-3"
            autocomplete="current-password"
            autocapitalize="none"
            minlength="6"
            required
          />
        </div>

        {#if error}
          <div class="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
            <p class="text-sm text-destructive">{error}</p>
          </div>
        {/if}

        <button
          type="submit"
          class="w-full h-11 rounded-md bg-primary text-primary-foreground font-medium disabled:opacity-70"
          disabled={loading}
        >
          {#if loading}Accediendo...{:else}Acceder{/if}
        </button>
      </form>
    </div>

    <p class="text-center text-river-300 text-xs">
      Sistema de gestión de competiciones · Captura y Suelta Absoluta
    </p>
  </div>
</div>
