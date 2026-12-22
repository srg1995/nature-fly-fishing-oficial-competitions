<script lang="ts">
  import { enhance } from "$app/forms";
  import PasswordOculta from "$lib/components/ui/PasswordOculta.svelte";
  import Alert from "$lib/components/ui/Alert.svelte";
  import { MAX_TITULARES, campoTerritorio, territorioObligatorio, usaTitulares } from "$lib/territorio";
  import type { SubmitFunction } from "@sveltejs/kit";
  import type { Participante } from "@/types";
  import type { ActionData, PageData } from "./$types";

  let { data, form }: { data: PageData; form: ActionData } = $props();

  const canEdit = $derived(
    !!data.rol && ["admin", "organizador", "super_admin"].includes(data.rol)
  );
  const input = "h-10 w-full rounded-md border border-input px-3";
  const celda = "h-8 w-full min-w-24 rounded border border-input bg-background px-2 text-sm";
  const hoy = new Date().toISOString().slice(0, 10);

  type Pestana = "anadir" | "importar";
  let pestana = $state<Pestana>("anadir");

  function nombreComunidad(provinciaId: string): string {
    const provincia = data.provincias.find((p) => String(p.id) === provinciaId);
    if (!provincia) return "";
    return data.comunidades.find((c) => c.id === provincia.comunidadAutonomaId)?.nombre ?? "";
  }

  /** Sociales, provinciales y autonómicas: provincia; nacionales y open: comunidad. */
  const porProvincia = $derived(campoTerritorio(data.nivel) === "provincia");
  const comunidadObligatoria = $derived(territorioObligatorio(data.nivel));
  /** Nacionales: cada comunidad marca hasta 4 titulares, que puntúan por comunidad. */
  const conTitulares = $derived(usaTitulares(data.nivel));
  /** Columnas de la tabla (para el colspan de la fila vacía). */
  const columnas = $derived(12 + (porProvincia ? 1 : 0) + (conTitulares ? 1 : 0));

  let provinciaId = $state("");
  const comunidad = $derived(nombreComunidad(provinciaId));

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

  // ─── Edición en la tabla ──────────────────────────────────────────────────
  /** Participante cuya fila se está editando (solo una a la vez). */
  let editando = $state<string | null>(null);
  let provinciaEdicion = $state("");
  let comunidadIdEdicion = $state("");
  const comunidadEdicion = $derived(nombreComunidad(provinciaEdicion));
  let guardando = $state(false);

  function editar(p: Participante) {
    editando = p.id;
    provinciaEdicion = p.provinciaId ? String(p.provinciaId) : "";
    comunidadIdEdicion = p.comunidadAutonomaId ? String(p.comunidadAutonomaId) : "";
  }

  function cancelar() {
    editando = null;
  }

  /** Si se guarda bien, la fila vuelve a modo lectura; si no, sigue abierta con lo escrito. */
  const guardarEdicion: SubmitFunction = () => {
    guardando = true;
    return async ({ result, update }) => {
      await update({ reset: false });
      if (result.type === "success") editando = null;
      guardando = false;
    };
  };

  const confirmarBorrado: SubmitFunction = ({ cancel }) => {
    if (!confirm("¿Eliminar este participante?")) cancel();
  };

  const pestanas: { id: Pestana; etiqueta: string }[] = [
    { id: "anadir", etiqueta: "Añadir participante" },
    { id: "importar", etiqueta: "Importar participantes" },
  ];

  /** Flechas izquierda/derecha para moverse entre pestañas (patrón ARIA de tabs). */
  function teclaPestana(e: KeyboardEvent) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const i = pestanas.findIndex((t) => t.id === pestana);
    const siguiente = pestanas[(i + (e.key === "ArrowRight" ? 1 : pestanas.length - 1)) % pestanas.length];
    pestana = siguiente.id;
    document.getElementById(`pestana-${siguiente.id}`)?.focus();
  }
</script>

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

  {#if form && "editadoDe" in form && form.editadoDe}
    <Alert kind="success" message={`Datos de ${form.editadoDe} guardados.`} />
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
    <div class="rounded-xl border bg-card">
      <div role="tablist" aria-label="Alta de participantes" class="flex gap-1 border-b px-2 pt-2">
        {#each pestanas as t (t.id)}
          <button
            type="button"
            role="tab"
            id="pestana-{t.id}"
            aria-selected={pestana === t.id}
            aria-controls="panel-{t.id}"
            tabindex={pestana === t.id ? 0 : -1}
            onclick={() => (pestana = t.id)}
            onkeydown={teclaPestana}
            class="-mb-px rounded-t-md border-b-2 px-4 py-2 text-sm font-medium {pestana === t.id
              ? 'border-primary text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground'}"
          >
            {t.etiqueta}
          </button>
        {/each}
      </div>

      <div id="panel-anadir" role="tabpanel" aria-labelledby="pestana-anadir" hidden={pestana !== "anadir"}>
        <form method="POST" action="?/create" use:enhance={enviar} class="p-4 space-y-3">
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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
            {#if porProvincia}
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
            {:else}
              <div class="space-y-1">
                <label for="comunidadAutonomaId" class="text-sm font-medium">
                  Comunidad autónoma
                  {#if !comunidadObligatoria}<span class="font-normal text-muted-foreground">(opcional)</span>{/if}
                </label>
                <select id="comunidadAutonomaId" name="comunidadAutonomaId" class="{input} bg-background" required={comunidadObligatoria}>
                  <option value="">{comunidadObligatoria ? "Elige una comunidad" : "Sin indicar"}</option>
                  {#each data.comunidades as c (c.id)}
                    <option value={String(c.id)}>{c.nombre}</option>
                  {/each}
                </select>
              </div>
            {/if}
            <div class="flex items-center gap-2 sm:col-span-2 lg:col-span-4">
              <input id="altaCompeticion" name="altaCompeticion" type="checkbox" class="h-4 w-4" />
              <label for="altaCompeticion" class="text-sm font-medium">Pescador de alta competición (AC)</label>
            </div>
            {#if conTitulares}
              <div class="flex items-center gap-2 sm:col-span-2 lg:col-span-4">
                <input id="titular" name="titular" type="checkbox" class="h-4 w-4" />
                <label for="titular" class="text-sm font-medium">
                  Titular de su comunidad
                  <span class="font-normal text-muted-foreground">(máx. {MAX_TITULARES} por comunidad; solo ellos puntúan por comunidad)</span>
                </label>
              </div>
            {/if}
          </div>
          <button
            disabled={enviando}
            class="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            Añadir
          </button>
        </form>
      </div>

      <div id="panel-importar" role="tabpanel" aria-labelledby="pestana-importar" hidden={pestana !== "importar"}>
        <form method="POST" action="?/import" enctype="multipart/form-data" use:enhance={enviar} class="p-4 space-y-3">
          <p class="text-sm text-muted-foreground">
            Primera hoja con las columnas <strong>Nombre</strong>, <strong>Apellidos</strong>, <strong>DNI</strong>,
            <strong>Fecha de nacimiento</strong>{#if comunidadObligatoria}, <strong>Comunidad</strong>{/if}
            y, si quieres, <strong>Nº de licencia</strong>, <strong>Nº de federativa</strong>,
            {#if porProvincia}
              <strong>Provincia</strong> (la comunidad autónoma se rellena sola),
            {:else if !comunidadObligatoria}
              <strong>Comunidad</strong>,
            {/if}
            <strong>Alta competición (AC)</strong>{#if conTitulares}, <strong>Titular (SA)</strong>
              (máx. {MAX_TITULARES} por comunidad){/if}
            («Sí» o «X» si lo es).
            Las filas con datos que no son válidos o con un DNI ya inscrito se saltan y se avisan.
          </p>
          <a
            href="participantes/plantilla"
            class="inline-block rounded-md border border-input px-3 py-1.5 text-sm hover:bg-muted"
            data-sveltekit-reload
          >
            Descargar plantilla
          </a>
          <div class="space-y-1">
            <label for="file" class="text-sm font-medium">Archivo</label>
            <input id="file" name="file" type="file" accept=".xlsx,.xls" class="text-sm block" required />
          </div>
          <button disabled={enviando} class="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50">
            Importar
          </button>
        </form>
      </div>
    </div>
  {/if}

  {#if canEdit && editando}
    <!-- Formulario de la fila en edición: sus campos están en la tabla (atributo form). -->
    <form id="editar-fila" method="POST" action="?/update" use:enhance={guardarEdicion} class="hidden">
      <input type="hidden" name="id" value={editando} />
    </form>
  {/if}

  <div class="rounded-xl border overflow-x-auto bg-card">
    <table class="w-full text-sm">
      <thead class="bg-muted/40">
        <tr>
          <th class="text-left px-4 py-2" title="Nº de inscripción">Nº</th>
          <th class="text-left px-4 py-2" title="Alta competición">AC</th>
          {#if conTitulares}<th class="text-left px-4 py-2" title="Titular de su comunidad">Titular</th>{/if}
          <th class="text-left px-4 py-2">Nombre</th>
          <th class="text-left px-4 py-2">Apellidos</th>
          <th class="text-left px-4 py-2">Usuario</th>
          <th class="text-left px-4 py-2">Contraseña</th>
          <th class="text-left px-4 py-2">DNI / NIE</th>
          <th class="text-left px-4 py-2">Licencia</th>
          <th class="text-left px-4 py-2">Federativa</th>
          <th class="text-left px-4 py-2">Nacimiento</th>
          {#if porProvincia}<th class="text-left px-4 py-2">Provincia</th>{/if}
          <th class="text-left px-4 py-2">Comunidad</th>
          <th class="px-4 py-2"><span class="sr-only">Acciones</span></th>
        </tr>
      </thead>
      <tbody class="divide-y divide-border">
        {#each data.participantes as p (p.id)}
          {#if editando === p.id}
            <tr class="bg-muted/30" onkeydown={(e) => e.key === "Escape" && cancelar()}>
              <td class="px-4 py-2">{p.plica}</td>
              <td class="px-2 py-2">
                <label for="e-ac" class="sr-only">Alta competición (AC)</label>
                <input id="e-ac" form="editar-fila" name="altaCompeticion" type="checkbox" class="h-4 w-4" checked={!!p.altaCompeticion} />
              </td>
              {#if conTitulares}
                <td class="px-2 py-2">
                  <label for="e-titular" class="sr-only">Titular de su comunidad</label>
                  <input id="e-titular" form="editar-fila" name="titular" type="checkbox" class="h-4 w-4" checked={!!p.titular} />
                </td>
              {/if}
              <td class="px-2 py-2">
                <label for="e-nombre" class="sr-only">Nombre</label>
                <input id="e-nombre" form="editar-fila" name="nombre" class={celda} value={p.nombre} required minlength="2" autocomplete="off" />
              </td>
              <td class="px-2 py-2">
                <label for="e-apellidos" class="sr-only">Apellidos</label>
                <input id="e-apellidos" form="editar-fila" name="apellidos" class={celda} value={p.apellidos ?? ""} required minlength="2" autocomplete="off" />
              </td>
              <td class="px-4 py-2 font-mono">{p.usuario ?? "—"}</td>
              <td class="px-4 py-2"><PasswordOculta password={p.password} etiqueta="contraseña de {p.nombre}" /></td>
              <td class="px-2 py-2">
                <label for="e-dni" class="sr-only">DNI / NIE</label>
                <input id="e-dni" form="editar-fila" name="dni" class="{celda} uppercase font-mono" value={p.dni ?? ""} required maxlength="12" autocomplete="off" />
              </td>
              <td class="px-2 py-2">
                <label for="e-licencia" class="sr-only">Nº de licencia</label>
                <input id="e-licencia" form="editar-fila" name="numeroLicencia" class={celda} value={p.numeroLicencia ?? ""} maxlength="50" autocomplete="off" />
              </td>
              <td class="px-2 py-2">
                <label for="e-federativa" class="sr-only">Nº de federativa</label>
                <input id="e-federativa" form="editar-fila" name="numeroFederativa" class={celda} value={p.numeroFederativa ?? ""} maxlength="50" autocomplete="off" />
              </td>
              <td class="px-2 py-2">
                <label for="e-nacimiento" class="sr-only">Fecha de nacimiento</label>
                <input id="e-nacimiento" form="editar-fila" name="fechaNacimiento" type="date" class={celda} value={p.fechaNacimiento ?? ""} required max={hoy} min="1900-01-01" />
              </td>
              {#if porProvincia}
                <td class="px-2 py-2">
                  <label for="e-provincia" class="sr-only">Provincia</label>
                  <select id="e-provincia" form="editar-fila" name="provinciaId" class={celda} bind:value={provinciaEdicion}>
                    <option value="">Sin indicar</option>
                    {#each data.provincias as pr (pr.id)}
                      <option value={String(pr.id)}>{pr.nombre}</option>
                    {/each}
                  </select>
                </td>
                <td class="px-4 py-2 text-muted-foreground">{comunidadEdicion}</td>
              {:else}
                <td class="px-2 py-2">
                  <label for="e-comunidad" class="sr-only">Comunidad autónoma</label>
                  <select id="e-comunidad" form="editar-fila" name="comunidadAutonomaId" class={celda} bind:value={comunidadIdEdicion} required={comunidadObligatoria}>
                    <option value="">Sin indicar</option>
                    {#each data.comunidades as c (c.id)}
                      <option value={String(c.id)}>{c.nombre}</option>
                    {/each}
                  </select>
                </td>
              {/if}
              <td class="px-4 py-2 text-right whitespace-nowrap">
                <button form="editar-fila" disabled={guardando} class="text-sm font-medium text-primary hover:underline disabled:opacity-50">
                  Guardar
                </button>
                <button type="button" onclick={cancelar} class="ml-3 text-sm text-muted-foreground hover:underline">Cancelar</button>
              </td>
            </tr>
          {:else}
            <tr>
              <td class="px-4 py-2">{p.plica}</td>
              <td class="px-4 py-2">
                {#if p.altaCompeticion}<span class="rounded bg-destructive px-1.5 py-0.5 text-xs font-bold text-destructive-foreground">AC</span>{/if}
              </td>
              {#if conTitulares}
                <td class="px-4 py-2">
                  {#if p.titular}<span class="rounded bg-success px-1.5 py-0.5 text-xs font-bold text-background" title="Titular de su comunidad (selección)">SA</span>{/if}
                </td>
              {/if}
              <td class="px-4 py-2">{p.nombre}</td>
              <td class="px-4 py-2">{p.apellidos ?? ""}</td>
              <td class="px-4 py-2 font-mono">{p.usuario ?? "—"}</td>
              <td class="px-4 py-2"><PasswordOculta password={p.password} etiqueta="contraseña de {p.nombre}" /></td>
              <td class="px-4 py-2 font-mono">{p.dni ?? ""}</td>
              <td class="px-4 py-2">{p.numeroLicencia ?? ""}</td>
              <td class="px-4 py-2">{p.numeroFederativa ?? ""}</td>
              <td class="px-4 py-2">{fechaCorta(p.fechaNacimiento)}</td>
              {#if porProvincia}<td class="px-4 py-2">{p.provincia ?? ""}</td>{/if}
              <td class="px-4 py-2">{p.comunidadAutonoma ?? ""}</td>
              <td class="px-4 py-2 text-right whitespace-nowrap">
                {#if canEdit}
                  <button type="button" onclick={() => editar(p)} class="text-sm text-primary hover:underline">Editar</button>
                  <form method="POST" action="?/delete" use:enhance={confirmarBorrado} class="ml-3 inline">
                    <input type="hidden" name="id" value={p.id} />
                    <button class="text-sm text-destructive hover:underline">Eliminar</button>
                  </form>
                {/if}
              </td>
            </tr>
          {/if}
        {:else}
          <tr><td colspan={columnas} class="px-4 py-3 text-muted-foreground">Todavía no hay participantes.</td></tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>
