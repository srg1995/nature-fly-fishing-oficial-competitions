<script lang="ts">
  import { enhance } from "$app/forms";
  import PasswordOculta from "$lib/components/ui/PasswordOculta.svelte";
  import Alert from "$lib/components/ui/Alert.svelte";
  import type { SubmitFunction } from "@sveltejs/kit";
  import type { ActionData, PageData } from "./$types";

  let { data, form }: { data: PageData; form: ActionData } = $props();

  const canEdit = $derived(
    !!data.rol && ["admin", "organizador", "super_admin"].includes(data.rol)
  );
  const input = "h-10 w-full rounded-md border border-input px-3";
  const hoy = new Date().toISOString().slice(0, 10);

  let provinciaId = $state("");
  const comunidad = $derived.by(() => {
    const provincia = data.provincias.find((p) => String(p.id) === provinciaId);
    if (!provincia) return "";
    return data.comunidades.find((c) => c.id === provincia.comunidadAutonomaId)?.nombre ?? "";
  });

  function fechaCorta(iso: string | null | undefined): string {
    if (!iso) return "";
    const [a, m, d] = iso.split("-");
    return `${d}/${m}/${a}`;
  }

  let enviando = $state(false);

  /**
   * Envía sin recargar la página: si hay un error, el formulario conserva lo
   * escrito; si va bien, se vacía para el siguiente pescador.
   */
  const enviar: SubmitFunction = () => {
    enviando = true;
    return async ({ update }) => {
      // update() vacía el formulario solo si el alta ha ido bien.
      await update();
      enviando = false;
    };
  };

  const confirmarBorrado: SubmitFunction = ({ cancel }) => {
    if (!confirm("¿Eliminar este participante?")) cancel();
  };
</script>

<div class="space-y-6">
  <div class="space-y-6">
  <div>
    <h2 class="text-2xl font-bold">Participantes</h2>
    <p class="text-sm text-muted-foreground">{data.participantes.length} pescadores registrados</p>
  </div>

  {#if form?.error}
    <div class="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
      {form.error}
    </div>
  {/if}

  {#if form && "altaDe" in form && form.altaDe}
    <Alert kind="success" message={`${form.altaDe} dado de alta con el usuario ${form.usuario}. Su contraseña está en la tabla.`} />
  {/if}

  {#if form && "imported" in form && form.importErrors}
    <Alert kind="success" message={`Importados: ${form.imported}. Errores: ${form.importErrors.length}`} />
    {#if form.importErrors.length > 0}
      <ul class="text-sm text-destructive list-disc pl-5">
        {#each form.importErrors as msg}<li>{msg}</li>{/each}
      </ul>
    {/if}
  {/if}

  {#if canEdit}
    <div class="grid gap-4 lg:grid-cols-2">
      <form method="POST" action="?/create" use:enhance={enviar} class="rounded-xl border p-4 bg-card space-y-3">
        <h3 class="font-semibold">Añadir participante</h3>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="space-y-1">
            <label for="nombre" class="text-sm font-medium">Nombre</label>
            <input id="nombre" name="nombre" class={input} required minlength="2" autocomplete="off" />
          </div>
          <div class="space-y-1">
            <label for="apellidos" class="text-sm font-medium">Apellidos</label>
            <input id="apellidos" name="apellidos" class={input} required minlength="2" autocomplete="off" />
          </div>
          <div class="space-y-1">
            <label for="dni" class="text-sm font-medium">DNI / NIE</label>
            <input id="dni" name="dni" class="{input} uppercase" required maxlength="12" autocomplete="off" />
          </div>
          <div class="space-y-1">
            <label for="fechaNacimiento" class="text-sm font-medium">Fecha de nacimiento</label>
            <input id="fechaNacimiento" name="fechaNacimiento" type="date" class={input} required max={hoy} min="1900-01-01" />
          </div>
          <div class="space-y-1">
            <label for="numeroLicencia" class="text-sm font-medium">Nº de licencia</label>
            <input id="numeroLicencia" name="numeroLicencia" class={input} maxlength="50" autocomplete="off" />
          </div>
          <div class="space-y-1">
            <label for="numeroFederativa" class="text-sm font-medium">Nº de federativa</label>
            <input id="numeroFederativa" name="numeroFederativa" class={input} maxlength="50" autocomplete="off" />
          </div>
          <div class="space-y-1">
            <label for="provinciaId" class="text-sm font-medium">
              Provincia <span class="font-normal text-muted-foreground">(opcional)</span>
            </label>
            <select id="provinciaId" name="provinciaId" class="{input} bg-background" bind:value={provinciaId}>
              <option value="">Sin indicar</option>
              {#each data.provincias as p (p.id)}
                <option value={String(p.id)}>{p.nombre}</option>
              {/each}
            </select>
          </div>
          <div class="space-y-1">
            <label for="comunidad" class="text-sm font-medium">Comunidad autónoma</label>
            <input id="comunidad" class="{input} bg-muted" value={comunidad} readonly tabindex="-1" placeholder="Según la provincia" />
          </div>
        </div>
        <button
          disabled={enviando}
          class="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
        >
          Añadir
        </button>
      </form>

      <form method="POST" action="?/import" enctype="multipart/form-data" use:enhance={enviar} class="rounded-xl border p-4 bg-card space-y-3">
        <h3 class="font-semibold">Importar desde Excel</h3>
        <p class="text-sm text-muted-foreground">
          Primera hoja con las columnas <strong>Nombre</strong>, <strong>Apellidos</strong>, <strong>DNI</strong>,
          <strong>Nº de licencia</strong>, <strong>Nº de federativa</strong> y <strong>Fecha de nacimiento</strong>, y opcionalmente
          <strong>Provincia</strong> (la comunidad autónoma se rellena sola).
          Las filas con datos que no son válidos o con un DNI ya inscrito se saltan y se avisan.
          <a href="participantes/plantilla" class="underline" data-sveltekit-reload>Descargar plantilla</a>
        </p>
        <div class="space-y-1">
          <label for="file" class="text-sm font-medium">Archivo</label>
          <input id="file" name="file" type="file" accept=".xlsx,.xls" class="text-sm block" required />
        </div>
        <button disabled={enviando} class="rounded-md border border-input px-4 py-2 text-sm hover:bg-muted disabled:opacity-50">
          Importar
        </button>
      </form>
    </div>
  {/if}

  <div class="rounded-xl border overflow-hidden bg-card">
    <table class="w-full text-sm">
      <thead class="bg-muted/40">
        <tr>
          <th class="text-left px-4 py-2" title="Nº de inscripción">Nº</th>
          <th class="text-left px-4 py-2">Nombre</th>
          <th class="text-left px-4 py-2">Apellidos</th>
          <th class="text-left px-4 py-2">Usuario</th>
          <th class="text-left px-4 py-2">Contraseña</th>
          <th class="text-left px-4 py-2">DNI / NIE</th>
          <th class="text-left px-4 py-2">Licencia</th>
          <th class="text-left px-4 py-2">Federativa</th>
          <th class="text-left px-4 py-2">Nacimiento</th>
          <th class="text-left px-4 py-2">Provincia</th>
          <th class="text-left px-4 py-2">Comunidad</th>
          <th class="px-4 py-2"><span class="sr-only">Acciones</span></th>
        </tr>
      </thead>
      <tbody class="divide-y divide-border">
        {#each data.participantes as p (p.id)}
          <tr>
            <td class="px-4 py-2">{p.plica}</td>
            <td class="px-4 py-2">{p.nombre}</td>
            <td class="px-4 py-2">{p.apellidos ?? ""}</td>
            <td class="px-4 py-2 font-mono">{p.usuario ?? "—"}</td>
            <td class="px-4 py-2"><PasswordOculta password={p.password} etiqueta="contraseña de {p.nombre}" /></td>
            <td class="px-4 py-2 font-mono">{p.dni ?? ""}</td>
            <td class="px-4 py-2">{p.numeroLicencia ?? ""}</td>
            <td class="px-4 py-2">{p.numeroFederativa ?? ""}</td>
            <td class="px-4 py-2">{fechaCorta(p.fechaNacimiento)}</td>
            <td class="px-4 py-2">{p.provincia ?? ""}</td>
            <td class="px-4 py-2">{p.comunidadAutonoma ?? ""}</td>
            <td class="px-4 py-2 text-right">
              {#if canEdit}
                <form method="POST" action="?/delete" use:enhance={confirmarBorrado}>
                  <input type="hidden" name="id" value={p.id} />
                  <button class="text-sm text-destructive hover:underline">Eliminar</button>
                </form>
              {/if}
            </td>
          </tr>
        {:else}
          <tr><td colspan="12" class="px-4 py-3 text-muted-foreground">Todavía no hay participantes.</td></tr>
        {/each}
      </tbody>
    </table>
  </div>
  </div>
</div>
