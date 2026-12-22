<script lang="ts">
  interface Props {
    message: string;
    kind?: "error" | "success";
  }

  let { message, kind = "error" }: Props = $props();
</script>

<div
  class="rounded-lg border p-3 text-sm {kind === 'error'
    ? 'border-destructive/30 bg-destructive/10 text-destructive'
    : 'border-success-border bg-success-soft text-success'}"
  role={kind === "error" ? "alert" : "status"}
>
  {message}
</div>
