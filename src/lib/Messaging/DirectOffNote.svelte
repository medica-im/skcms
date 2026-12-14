<script lang="ts">
	import * as m from '$msgs';
</script>

<p
	class="flex flex-wrap items-center gap-x-3 border-b border-surface-500/20 px-4 text-surface-700-200-token"
	data-testid="direct-off-note"
>
	<span>{m.MESSAGING_DIRECT_OFF_NOTE()}</span>
	<a class="anchor inline-flex min-h-11 items-center" href="?folder=settings">{m.MESSAGING_TAB_SETTINGS()}</a>
</p>
