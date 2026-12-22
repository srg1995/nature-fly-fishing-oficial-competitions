<script lang="ts">
  import { enhance } from "$app/forms";
  import type { ActionData, PageData } from "./$types";

  let { data, form }: { data: PageData; form: ActionData } = $props();

  const etiquetaRol: Record<string, string> = {
    super_admin: "Superadmin",
    admin: "Admin",
    organizador: "Admin (antiguo organizador)",
    juez: "Admin (antiguo juez)",
  };

  const input = "h-9 w-full rounded-md border border-input px-2";
</script>

<div class="min-h-screen bg-background">
  <div class="max-w-5xl mx-auto p-6 space-y-6">
    <div class="flex items-start justify-between gap-4">
      <div>
        <a href="/panel" class="text-xs text-muted-foreground hover:underline">← Panel</a>
        <h1 class="text-2xl font-bold">Usuarios</h1>
        <p class="text-sm text-muted-foreground">
          Admins de la plataforma. Cada admin solo ve las competiciones que le asignes en su pestaña Administración.
          Los pescadores no aparecen aquí: tienen su usuario en cada competición.
        </p>
      </div>
    </div>

    {#if form && "error" in form && form.error}
      <div class="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{form.error}</div>
    {:else if form && "creado" in form}
      <div class="rounded-lg border border-success-border bg-success-soft p-3 text-sm text-success">Admin {form.creado} creado.</div>
    {/if}

    <form method="POST" action="?/crear" use:enhance class="rounded-xl border bg-card p-4 grid gap-3 md:grid-cols-4 md:items-end">
      <div class="space-y-1">
        <label for="nombre" class="text-sm font-medium">Nombre</label>
        <input id="nombre" name="nombre" class={input} required minlength="2" />
      </div>
      <div class="space-y-1">
        <label for="email" class="text-sm font-medium">Email</label>
        <input id="email" name="email" type="email" class={input} required />
      </div>
      <div class="space-y-1">
        <label for="password" class="text-sm font-medium">Contraseña inicial</label>
        <input id="password" name="password" type="text" class={input} required minlength="6" autocomplete="off" />
      </div>
      <button class="h-9 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground">Crear admin</button>
    </form>

    <div class="rounded-xl border bg-card overflow-hidden">
      <table class="w-full text-sm">
        <thead class="bg-muted/40">
          <tr>
            <th class="text-left px-4 py-2">Nombre</th>
            <th class="text-left px-4 py-2">Email</th>
            <th class="text-left px-4 py-2">Rol</th>
            <th class="px-4 py-2"><span class="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          {#each data.users as user (user.id)}
            <tr>
              <td class="px-4 py-2">{user.nombre}</td>
              <td class="px-4 py-2">{user.email}</td>
              <td class="px-4 py-2">{etiquetaRol[user.rol] ?? user.rol}</td>
              <td class="px-4 py-2 text-right">
                {#if user.rol !== "super_admin" && user.id !== data.yo}
                  <form method="POST" action="?/borrar" use:enhance>
                    <input type="hidden" name="id" value={user.id} />
                    <button class="text-sm underline">Borrar</button>
                  </form>
                {/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </div>
</div>
