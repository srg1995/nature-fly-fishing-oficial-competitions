<script lang="ts">
  import { enhance } from "$app/forms";
  import type { ActionData, PageData } from "./$types";

  let { data, form }: { data: PageData; form: ActionData } = $props();

  const competition = $derived(data.competition);
  const conCredencial = $derived(data.participantes.filter((p) => p.usuario).length);
  const hoja = $derived((form && "hoja" in form ? form.hoja : undefined) ?? []);
  const errores = $derived((form && "errores" in form ? form.errores : undefined) ?? []);
  const errorForm = $derived(form && "error" in form ? form.error : null);

  function confirmarTodos(event: SubmitEvent) {
    if (!confirm("Se generarán contraseñas nuevas para todos y las anteriores dejarán de valer. ¿Seguir?")) {
      event.preventDefault();
    }
  }
</script>

<div class="space-y-6">
  <div class="print:hidden space-y-6">
    <div>
      <h2 class="text-2xl font-bold">Accesos de pescadores</h2>
      <p class="text-sm text-muted-foreground">
        Cada pescador recibe en papel un usuario y una contraseña que solo valen para esta competición.
        Las contraseñas solo se ven al generarlas: imprime la hoja en ese momento.
      </p>
    </div>

    {#if errorForm}
      <div class="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{errorForm}</div>
    {/if}

    <div class="grid gap-4 md:grid-cols-2">
      <div class="rounded-xl border bg-card p-4 space-y-3">
        <h3 class="font-semibold">Código de la competición</h3>
        <p class="text-sm text-muted-foreground">
          Los usuarios son <code>{competition.codigoAcceso}-</code> más el nº de plica, por ejemplo
          <code>{competition.codigoAcceso}-007</code>.
        </p>
        {#if conCredencial === 0}
          <form method="POST" action="?/codigo" use:enhance class="flex items-end gap-2">
            <div class="space-y-1">
              <label for="codigo" class="text-sm font-medium">Cambiar código</label>
              <input id="codigo" name="codigo" value={competition.codigoAcceso} class="h-9 rounded-md border border-input px-2 w-32" maxlength="12" />
            </div>
            <button class="h-9 rounded-md border border-input px-3 text-sm hover:bg-muted">Guardar</button>
          </form>
        {:else}
          <p class="text-xs text-muted-foreground">Ya hay credenciales generadas, así que el código no se puede cambiar.</p>
        {/if}
      </div>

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
          <form method="POST" action="?/todos" use:enhance onsubmit={confirmarTodos}>
            <button class="rounded-md border border-input px-3 py-2 text-sm hover:bg-muted">Regenerar todas</button>
          </form>
        </div>
      </div>
    </div>

    {#if errores.length > 0}
      <div class="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm space-y-1">
        <p class="font-medium">Estos pescadores no tienen credenciales hasta que se corrijan en Participantes:</p>
        <ul class="list-disc pl-5">
          {#each errores as e}<li>{e}</li>{/each}
        </ul>
      </div>
    {/if}

    <div class="rounded-xl border bg-card overflow-hidden">
      <table class="w-full text-sm">
        <thead class="bg-muted/40">
          <tr>
            <th class="text-left px-4 py-2">Plica</th>
            <th class="text-left px-4 py-2">Pescador</th>
            <th class="text-left px-4 py-2">Usuario</th>
            <th class="text-left px-4 py-2"><span class="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          {#each data.participantes as p (p.id)}
            <tr>
              <td class="px-4 py-2">{p.plica || "—"}</td>
              <td class="px-4 py-2">{p.nombre}</td>
              <td class="px-4 py-2 font-mono">{p.usuario ?? "Sin generar"}</td>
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

  {#if hoja.length > 0}
    <section class="space-y-3">
      <div class="print:hidden flex items-center justify-between rounded-lg border border-emerald-300 bg-emerald-50 p-3">
        <p class="text-sm">
          {hoja.length} credenciales generadas. Imprímelas ahora: las contraseñas no se vuelven a mostrar.
        </p>
        <button type="button" class="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground" onclick={() => window.print()}>
          Imprimir hojas
        </button>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 print:grid-cols-2 print:gap-2">
        {#each hoja as c (c.usuario)}
          <article class="rounded-lg border-2 border-dashed p-3 flex gap-3 break-inside-avoid">
            <div class="shrink-0 w-[120px]">{@html c.qrSvg}</div>
            <div class="text-sm space-y-1">
              <p class="text-xs text-muted-foreground">{competition.nombre} {competition.edicion}</p>
              <p class="font-semibold">{c.nombre}</p>
              <p>Plica {c.plica}{c.club ? ` · ${c.club}` : ""}</p>
              <p>Usuario: <span class="font-mono font-bold">{c.usuario}</span></p>
              <p>Contraseña: <span class="font-mono font-bold">{c.password}</span></p>
              <p class="text-xs text-muted-foreground">Escanea el QR o entra en la web e introduce tus datos.</p>
            </div>
          </article>
        {/each}
      </div>
    </section>
  {/if}
</div>
