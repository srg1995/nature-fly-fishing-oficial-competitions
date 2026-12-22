<script lang="ts">
  import { enhance } from "$app/forms";
  import Alert from "$lib/components/ui/Alert.svelte";
  import EditorTramos from "$lib/components/ui/EditorTramos.svelte";
  import { leerMapaUrl, tramosMapaSchema, type TramoMapa } from "$lib/mapas";
  import {
    MODALIDADES_COMPETICION,
    generateSlug,
    modalidadLabel,
    territorioDeNivel,
  } from "$lib/validations-competition";
  import type { ModalidadCompeticion, NivelCompeticion } from "@/types";
  import type { ActionData, PageData } from "./$types";

  let { data, form }: { data: PageData; form: ActionData } = $props();

  type StepKey = "nivel" | "territorio" | "detalles" | "organizador" | "resumen";

  const stepLabels: Record<StepKey, string> = {
    nivel: "Nivel",
    territorio: "Territorio",
    detalles: "Detalles",
    organizador: "Organización",
    resumen: "Resumen",
  };

  const niveles: Array<{ key: NivelCompeticion; title: string; desc: string }> = [
    { key: "nacional", title: "Nacional", desc: "Ámbito en todo el territorio nacional." },
    { key: "autonomica", title: "Autonómica", desc: "Restringida a una comunidad autónoma." },
    { key: "provincial", title: "Provincial", desc: "Restringida a una provincia concreta." },
    { key: "social", title: "Social", desc: "Competición interna de un club o sociedad." },
    { key: "open", title: "Open", desc: "Abierta a cualquier participante, sin territorio." },
  ];

  let nivel = $state<NivelCompeticion | null>(null);
  let comunidadAutonomaId = $state<number | null>(null);
  let provinciaId = $state<number | null>(null);
  let nombre = $state("");
  // Edición: el año actual y los 5 siguientes; por defecto, el actual.
  const anioActual = new Date().getFullYear();
  const aniosEdicion = Array.from({ length: 6 }, (_, i) => String(anioActual + i));
  let edicion = $state(String(anioActual));
  // El slug no se escribe: siempre es nombre-edición.
  const slug = $derived(generateSlug(nombre, edicion));
  let modalidad = $state<ModalidadCompeticion>("salmonidos_mosca");
  let fechaInicio = $state("");
  let fechaFin = $state("");
  let lugar = $state("");
  let descripcion = $state("");
  let organizador = $state("");
  let totalMangas = $state(4);
  let minimaLongitud = $state(19);
  let rios = $state("");
  let mapaUrl = $state("");
  let tramosMapa = $state<TramoMapa[]>([]);
  let estado = $state("borrador");
  let stepIdx = $state(0);

  // Admins que gestionarán la competición (el superadmin ya la ve siempre).
  let adminIds = $state<string[]>([]);
  let dialogoAdmin = $state<HTMLDialogElement | null>(null);
  const adminsElegidos = $derived(data.admins.filter((a) => adminIds.includes(a.id)));

  function esAdminCreado(valor: unknown): valor is { id: string } {
    return typeof valor === "object" && valor !== null && typeof (valor as { id?: unknown }).id === "string";
  }

  const steps = $derived<StepKey[]>(
    !nivel || territorioDeNivel(nivel) === "ninguno"
      ? ["nivel", "detalles", "organizador", "resumen"]
      : ["nivel", "territorio", "detalles", "organizador", "resumen"]
  );
  const current = $derived(steps[stepIdx] ?? "nivel");
  const provinciasFiltradas = $derived(
    data.provincias.filter((p) => p.comunidadAutonomaId === comunidadAutonomaId)
  );
  const ccaaNombre = $derived(data.ccaa.find((c) => c.id === comunidadAutonomaId)?.nombre);
  const provinciaNombre = $derived(data.provincias.find((p) => p.id === provinciaId)?.nombre);

  const valid = $derived.by(() => {
    switch (current) {
      case "nivel":
        return nivel !== null;
      case "territorio":
        if (nivel === "autonomica") return comunidadAutonomaId !== null;
        if (nivel === "provincial") return comunidadAutonomaId !== null && provinciaId !== null;
        return true;
      case "detalles":
        return (
          nombre.trim().length >= 3 &&
          slug.length >= 3 &&
          !!fechaInicio &&
          !!fechaFin &&
          fechaFin >= fechaInicio &&
          leerMapaUrl(mapaUrl).ok &&
          tramosMapaSchema.safeParse(tramosMapa).success
        );
      default:
        return true;
    }
  });

  function selectNivel(value: NivelCompeticion) {
    nivel = value;
    comunidadAutonomaId = null;
    provinciaId = null;
  }

  function go(dir: 1 | -1) {
    stepIdx = Math.min(Math.max(stepIdx + dir, 0), steps.length - 1);
  }

  const summary = $derived<Array<[string, string]>>([
    ["Nivel", niveles.find((n) => n.key === nivel)?.title ?? "—"],
    ...(ccaaNombre ? ([["Comunidad", ccaaNombre]] as Array<[string, string]>) : []),
    ...(provinciaNombre ? ([["Provincia", provinciaNombre]] as Array<[string, string]>) : []),
    ["Nombre", nombre || "—"],
    ["Edición", edicion || "—"],
    ["Slug", slug || "—"],
    ["Modalidad", modalidadLabel[modalidad]],
    ["Fechas", `${fechaInicio} → ${fechaFin}`],
    ["Lugar", lugar || "—"],
    ["Organizador", organizador || "—"],
    ["Admins", adminsElegidos.map((a) => a.nombre).join(", ") || "Ninguno (solo el superadmin)"],
    ["Total mangas", String(totalMangas)],
    ["Longitud mínima", `${minimaLongitud} cm`],
    ["Ríos", rios || "—"],
    ["Tramos", tramosMapa.map((t) => t.nombre).join(", ") || "—"],
    ["Mapa", mapaUrl || "—"],
  ]);

  const input = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm";
</script>

<div class="min-h-screen bg-background">
  <div class="max-w-4xl mx-auto p-6 space-y-6">
    <div>
      <a href="/panel/competiciones" class="text-xs text-muted-foreground hover:underline">← Competiciones</a>
      <h1 class="text-2xl font-bold">Nueva competición</h1>
    </div>

    <ol class="flex items-center gap-3 overflow-x-auto text-xs font-medium">
      {#each steps as key, i}
        <li
          class="flex items-center gap-2 whitespace-nowrap {i === stepIdx
            ? 'text-foreground'
            : 'text-muted-foreground'}"
          aria-current={i === stepIdx ? "step" : undefined}
        >
          <span
            class="w-7 h-7 rounded-full border flex items-center justify-center {i === stepIdx
              ? 'bg-primary text-primary-foreground border-primary'
              : i < stepIdx
                ? 'bg-primary/10 text-primary border-primary/40'
                : 'bg-muted'}">{i + 1}</span
          >
          {stepLabels[key]}
        </li>
      {/each}
    </ol>

    {#if form && "error" in form && form.error}
      <Alert message={form.error} />
    {/if}

    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <!-- use:enhance: si el servidor rechaza los datos, el asistente no pierde lo escrito. -->
    <form
      method="POST"
      action="?/crear"
      use:enhance={() =>
        async ({ update }) => {
          await update({ reset: false });
        }}
      class="space-y-6"
      onkeydown={(e) => {
        if (e.key === "Enter" && stepIdx < steps.length - 1 && !(e.target instanceof HTMLTextAreaElement)) {
          e.preventDefault();
        }
      }}
    >
      <div class="rounded-xl border bg-card p-6 space-y-4">
        {#if current === "nivel"}
          <h2 class="text-xl font-bold">Nivel de la competición</h2>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
            {#each niveles as opt}
              <button
                type="button"
                onclick={() => selectNivel(opt.key)}
                aria-pressed={nivel === opt.key}
                class="text-left rounded-xl border p-4 transition-colors {nivel === opt.key
                  ? 'border-primary bg-primary/5'
                  : 'border-border hover:bg-muted'}"
              >
                <p class="font-semibold">{opt.title}</p>
                <p class="text-xs text-muted-foreground mt-1">{opt.desc}</p>
              </button>
            {/each}
          </div>
        {:else if current === "territorio"}
          <h2 class="text-xl font-bold">Territorio</h2>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div class="space-y-1.5">
              <label for="ccaa" class="text-sm font-medium">Comunidad autónoma</label>
              <select
                id="ccaa"
                class={input}
                value={comunidadAutonomaId ?? ""}
                onchange={(e) => {
                  const v = e.currentTarget.value;
                  comunidadAutonomaId = v ? Number(v) : null;
                  provinciaId = null;
                }}
              >
                <option value="">Selecciona una CCAA</option>
                {#each data.ccaa as c}
                  <option value={c.id}>{c.nombre}</option>
                {/each}
              </select>
            </div>
            {#if nivel === "provincial"}
              <div class="space-y-1.5">
                <label for="prov" class="text-sm font-medium">Provincia</label>
                <select
                  id="prov"
                  class={input}
                  disabled={comunidadAutonomaId === null}
                  value={provinciaId ?? ""}
                  onchange={(e) => {
                    const v = e.currentTarget.value;
                    provinciaId = v ? Number(v) : null;
                  }}
                >
                  <option value="">
                    {comunidadAutonomaId ? "Selecciona una provincia" : "Primero elige una CCAA"}
                  </option>
                  {#each provinciasFiltradas as p}
                    <option value={p.id}>{p.nombre}</option>
                  {/each}
                </select>
              </div>
            {/if}
          </div>
        {:else if current === "detalles"}
          <h2 class="text-xl font-bold">Detalles</h2>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div class="space-y-1.5">
              <label for="nombre" class="text-sm font-medium">Nombre</label>
              <input id="nombre" class={input} bind:value={nombre} placeholder="Ej: Campeonato Nacional Salmónidos" />
            </div>
            <div class="space-y-1.5">
              <label for="edicion" class="text-sm font-medium">Edición</label>
              <select id="edicion" class={input} bind:value={edicion}>
                {#each aniosEdicion as anio}
                  <option value={anio}>{anio}</option>
                {/each}
              </select>
            </div>
            <div class="space-y-1.5 md:col-span-2">
              <label for="slug" class="text-sm font-medium">Slug</label>
              <input id="slug" class="{input} bg-muted cursor-not-allowed" value={slug} disabled />
              <p class="text-xs text-muted-foreground">
                Se genera solo con el nombre y la edición. URL pública: /competiciones/{slug}
              </p>
            </div>
            <div class="space-y-1.5">
              <label for="fi" class="text-sm font-medium">Fecha de inicio</label>
              <input id="fi" type="date" class={input} bind:value={fechaInicio} />
            </div>
            <div class="space-y-1.5">
              <label for="ff" class="text-sm font-medium">Fecha de fin</label>
              <input id="ff" type="date" class={input} bind:value={fechaFin} />
            </div>
            <div class="space-y-1.5">
              <label for="lugar" class="text-sm font-medium">Lugar</label>
              <input id="lugar" class={input} bind:value={lugar} />
            </div>
            <div class="space-y-1.5">
              <label for="modalidad" class="text-sm font-medium">Modalidad</label>
              <select id="modalidad" class={input} bind:value={modalidad}>
                {#each MODALIDADES_COMPETICION as m}
                  <option value={m}>{modalidadLabel[m]}</option>
                {/each}
              </select>
            </div>
            <div class="space-y-1.5">
              <label for="mangas" class="text-sm font-medium">Total de mangas</label>
              <input id="mangas" type="number" min="1" max="10" class={input} bind:value={totalMangas} />
            </div>
            <div class="space-y-1.5">
              <label for="minlong" class="text-sm font-medium">Longitud mínima (cm)</label>
              <input id="minlong" type="number" min="1" max="100" step="1" class={input} bind:value={minimaLongitud} />
            </div>
            <div class="space-y-1.5 md:col-span-2">
              <label for="rios" class="text-sm font-medium">Ríos (separados por coma)</label>
              <input id="rios" class={input} bind:value={rios} />
            </div>
            <div class="md:col-span-2">
              <EditorTramos bind:mapaUrl bind:tramos={tramosMapa} />
            </div>
            <div class="space-y-1.5 md:col-span-2">
              <label for="desc" class="text-sm font-medium">Descripción</label>
              <textarea id="desc" class="{input} min-h-[100px]" bind:value={descripcion}></textarea>
            </div>
          </div>
        {:else if current === "organizador"}
          <h2 class="text-xl font-bold">Organizador</h2>
          <div class="space-y-1.5">
            <label for="org" class="text-sm font-medium">Organizador</label>
            <input id="org" class={input} bind:value={organizador} placeholder="Ej: Federación Española de Pesca" />
          </div>
          <div class="space-y-1.5">
            <label for="estado" class="text-sm font-medium">Estado inicial</label>
            <select id="estado" class={input} bind:value={estado}>
              <option value="borrador">Borrador</option>
              <option value="publicada">Publicada</option>
            </select>
          </div>
          <fieldset class="space-y-2">
            <legend class="text-sm font-medium">Admins de la competición</legend>
            <p class="text-xs text-muted-foreground">
              Podrán gestionarla (participantes, accesos…). Puedes elegir varios o ninguno y cambiarlo después en la
              pestaña Administración.
            </p>
            {#if data.admins.length === 0}
              <p class="text-sm text-muted-foreground">Todavía no hay admins. Crea uno con el botón de abajo.</p>
            {:else}
              <ul class="divide-y rounded-xl border max-h-64 overflow-y-auto">
                {#each data.admins as admin (admin.id)}
                  <li class="flex items-center gap-3 px-4 py-2.5">
                    <input
                      id="admin-{admin.id}"
                      type="checkbox"
                      value={admin.id}
                      bind:group={adminIds}
                      class="h-4 w-4"
                    />
                    <label for="admin-{admin.id}" class="text-sm">
                      <span class="font-medium">{admin.nombre}</span>
                      <span class="text-muted-foreground">· {admin.email}</span>
                    </label>
                  </li>
                {/each}
              </ul>
            {/if}
            <button
              type="button"
              onclick={() => dialogoAdmin?.showModal()}
              class="rounded-md border border-input px-3 py-2 text-sm hover:bg-muted"
            >
              + Crear admin nuevo
            </button>
          </fieldset>
        {:else}
          <h2 class="text-xl font-bold">Resumen</h2>
          <p class="text-sm text-muted-foreground">Revisa los datos antes de crear la competición.</p>
          <dl class="divide-y rounded-xl border">
            {#each summary as [label, value]}
              <div class="grid grid-cols-[140px_1fr] gap-4 px-4 py-2.5 text-sm">
                <dt class="text-muted-foreground">{label}</dt>
                <dd class="font-medium">{value}</dd>
              </div>
            {/each}
          </dl>
        {/if}
      </div>

      <!-- Los datos del borrador viajan siempre en el formulario -->
      <input type="hidden" name="nivel" value={nivel ?? ""} />
      <input type="hidden" name="comunidadAutonomaId" value={comunidadAutonomaId ?? ""} />
      <input type="hidden" name="provinciaId" value={provinciaId ?? ""} />
      <input type="hidden" name="nombre" value={nombre} />
      <input type="hidden" name="edicion" value={edicion} />
      <input type="hidden" name="modalidad" value={modalidad} />
      <input type="hidden" name="fechaInicio" value={fechaInicio} />
      <input type="hidden" name="fechaFin" value={fechaFin} />
      <input type="hidden" name="lugar" value={lugar} />
      <input type="hidden" name="organizador" value={organizador} />
      <input type="hidden" name="totalMangas" value={totalMangas} />
      <input type="hidden" name="minimaLongitud" value={minimaLongitud} />
      <input type="hidden" name="rios" value={rios} />
      <input type="hidden" name="mapaUrl" value={mapaUrl} />
      <input type="hidden" name="tramosMapa" value={JSON.stringify(tramosMapa)} />
      <input type="hidden" name="descripcion" value={descripcion} />
      <input type="hidden" name="estado" value={estado} />
      {#each adminIds as id (id)}
        <input type="hidden" name="adminIds" value={id} />
      {/each}

      <div class="flex justify-between">
        <button
          type="button"
          onclick={() => go(-1)}
          disabled={stepIdx === 0}
          class="rounded-md border border-input px-4 py-2 text-sm hover:bg-muted disabled:opacity-50"
        >
          Anterior
        </button>
        {#if stepIdx < steps.length - 1}
          <button
            type="button"
            onclick={() => go(1)}
            disabled={!valid}
            class="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            Siguiente
          </button>
        {:else}
          <button class="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">
            Crear competición
          </button>
        {/if}
      </div>
    </form>

    <!-- Popup para crear un admin sin salir del asistente: queda creado y seleccionado. -->
    <dialog
      bind:this={dialogoAdmin}
      aria-labelledby="titulo-nuevo-admin"
      class="w-full max-w-md rounded-xl border bg-card p-0 backdrop:bg-black/40"
    >
      <form
        method="POST"
        action="?/crearAdmin"
        class="space-y-4 p-6"
        use:enhance={() =>
          async ({ result, update }) => {
            if (result.type === "success" && esAdminCreado(result.data?.adminCreado)) {
              adminIds = [...adminIds, result.data.adminCreado.id];
              dialogoAdmin?.close();
            }
            await update();
          }}
      >
        <h2 id="titulo-nuevo-admin" class="text-lg font-bold">Nuevo admin</h2>
        <p class="text-xs text-muted-foreground">Se crea en la plataforma y queda asignado a esta competición.</p>
        {#if form && "errorAdmin" in form && form.errorAdmin}
          <Alert message={form.errorAdmin} />
        {/if}
        <div class="space-y-1.5">
          <label for="admin-nombre" class="text-sm font-medium">Nombre</label>
          <input id="admin-nombre" name="nombre" class={input} required minlength="2" />
        </div>
        <div class="space-y-1.5">
          <label for="admin-email" class="text-sm font-medium">Email</label>
          <input id="admin-email" name="email" type="email" class={input} required />
        </div>
        <div class="space-y-1.5">
          <label for="admin-password" class="text-sm font-medium">Contraseña inicial</label>
          <input id="admin-password" name="password" type="text" class={input} required minlength="6" autocomplete="off" />
        </div>
        <div class="flex justify-end gap-2">
          <button
            type="button"
            onclick={() => dialogoAdmin?.close()}
            class="rounded-md border border-input px-4 py-2 text-sm hover:bg-muted"
          >
            Cancelar
          </button>
          <button class="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">
            Crear y asignar
          </button>
        </div>
      </form>
    </dialog>
  </div>
</div>
