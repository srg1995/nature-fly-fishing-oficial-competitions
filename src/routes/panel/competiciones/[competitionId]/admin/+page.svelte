<script lang="ts">
  import { enhance } from "$app/forms";
  import { formatDate } from "$lib/utils";
  import type { ActionData, PageData } from "./$types";

  let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<div class="space-y-6">
  <div>
    <h2 class="text-2xl font-bold">Administración</h2>
    <p class="text-sm text-muted-foreground">Admins de la competición y auditoría.</p>
  </div>

  {#if form && "error" in form && form.error}
    <div class="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{form.error}</div>
  {/if}

  <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
    <div class="rounded-xl border bg-card overflow-hidden">
      <div class="px-4 py-3 border-b"><h3 class="font-semibold">Admins de la competición</h3></div>
      <table class="w-full text-sm">
        <thead class="bg-muted/40">
          <tr>
            <th class="text-left px-4 py-2">Nombre</th>
            <th class="text-left px-4 py-2">Email</th>
            {#if data.esSuperAdmin}<th class="px-4 py-2"><span class="sr-only">Acciones</span></th>{/if}
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          {#each data.admins as admin (admin.id)}
            <tr>
              <td class="px-4 py-2">{admin.nombre}</td>
              <td class="px-4 py-2">{admin.email}</td>
              {#if data.esSuperAdmin}
                <td class="px-4 py-2 text-right">
                  <form method="POST" action="?/quitar" use:enhance>
                    <input type="hidden" name="userId" value={admin.id} />
                    <button class="text-sm underline">Quitar</button>
                  </form>
                </td>
              {/if}
            </tr>
          {:else}
            <tr><td class="px-4 py-3 text-muted-foreground" colspan="3">Sin admins asignados: solo la gestiona el superadmin.</td></tr>
          {/each}
        </tbody>
      </table>

      {#if data.esSuperAdmin}
        <form method="POST" action="?/asignar" use:enhance class="flex items-end gap-2 border-t p-4">
          <div class="flex-1 space-y-1">
            <label for="userId" class="text-sm font-medium">Asignar admin</label>
            <select id="userId" name="userId" class="h-9 w-full rounded-md border border-input px-2">
              {#each data.disponibles as u (u.id)}
                <option value={u.id}>{u.nombre} ({u.email})</option>
              {/each}
            </select>
          </div>
          <button class="h-9 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-50" disabled={data.disponibles.length === 0}>
            Asignar
          </button>
        </form>
        <p class="px-4 pb-4 text-xs text-muted-foreground">
          ¿No está en la lista? Créalo en <a href="/panel/usuarios" class="underline">Usuarios</a>.
        </p>
      {/if}
    </div>

    <div class="rounded-xl border bg-card overflow-hidden">
      <div class="px-4 py-3 border-b"><h3 class="font-semibold">Auditoría</h3></div>
      <div class="p-3 space-y-2 max-h-[520px] overflow-auto">
        {#each data.audit as entry}
          <div class="rounded-lg border p-2">
            <div class="text-sm font-medium">{entry.accion}</div>
            <div class="text-xs text-muted-foreground">{formatDate(entry.createdAt)}</div>
          </div>
        {/each}
      </div>
    </div>
  </div>
</div>
