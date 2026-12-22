<script lang="ts">
  import { enhance } from "$app/forms";
  import PasswordOculta from "$lib/components/ui/PasswordOculta.svelte";
  import type { SubmitFunction } from "@sveltejs/kit";
  import type { ActionData, PageData } from "./$types";

  let { data, form }: { data: PageData; form: ActionData } = $props();

  const conCredencial = $derived(data.participantes.filter((p) => p.usuario).length);
  const generadas = $derived(form && "generadas" in form ? form.generadas : null);
  const errorForm = $derived(form && "error" in form ? form.error : null);

  const confirmarTodos: SubmitFunction = ({ cancel }) => {
    if (!confirm("Se generarán contraseñas nuevas para todos y las anteriores dejarán de valer. ¿Seguir?")) {
      cancel();
    }
  };
</script>

<div class="space-y-6">
  <div class="space-y-6">
    <div>
      <h2 class="text-2xl font-bold">Accesos de pescadores</h2>
      <p class="text-sm text-muted-foreground">
        Cada pescador tiene un usuario (su nombre y 4 cifras, por ejemplo <code>ana-4821</code>) y una contraseña
        que solo valen para esta competición. Se le asignan al darlo de alta. Pulsa el ojo para ver la contraseña;
        si sale «—», genérale una nueva.
      </p>
    </div>

    {#if generadas !== null}
      <div class="rounded-lg border border-success-border bg-success-soft p-3 text-sm text-success">
        {generadas === 1 ? "1 credencial generada" : `${generadas} credenciales generadas`}. Las tienes en la tabla.
      </div>
    {/if}

    {#if errorForm}
      <div class="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{errorForm}</div>
    {/if}

    <div class="grid gap-4">
      <div class="rounded-xl border bg-card p-4 space-y-3">
        <h3 class="font-semibold">Generar credenciales</h3>
        <p class="text-sm text-muted-foreground">
          {conCredencial} de {data.participantes.length} pescadores tienen ya usuario y contraseña.
        </p>
        <div class="flex flex-wrap gap-2">
          <form method="POST" action="?/faltan" use:enhance>
            <button class="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">
              Generar las que faltan
            </button>
          </form>
          <form method="POST" action="?/todos" use:enhance={confirmarTodos}>
            <button class="rounded-md border border-input px-3 py-2 text-sm hover:bg-muted">Regenerar todas</button>
          </form>
        </div>
      </div>
    </div>


    <div class="rounded-xl border bg-card overflow-hidden">
      <table class="w-full text-sm">
        <thead class="bg-muted/40">
          <tr>
            <th class="text-left px-4 py-2">Nº</th>
            <th class="text-left px-4 py-2">Pescador</th>
            <th class="text-left px-4 py-2">Usuario</th>
            <th class="text-left px-4 py-2">Contraseña</th>
            <th class="text-left px-4 py-2"><span class="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          {#each data.participantes as p (p.id)}
            <tr>
              <td class="px-4 py-2">{p.plica || "—"}</td>
              <td class="px-4 py-2">{p.nombre}</td>
              <td class="px-4 py-2 font-mono">{p.usuario ?? "Sin generar"}</td>
              <td class="px-4 py-2"><PasswordOculta password={p.password} etiqueta="contraseña de {p.nombre}" /></td>
              <td class="px-4 py-2 text-right">
                {#if p.usuario}
                  <form method="POST" action="?/uno" use:enhance>
                    <input type="hidden" name="id" value={p.id} />
                    <button class="text-sm underline">Nueva contraseña</button>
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
