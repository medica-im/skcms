<script lang="ts">
	import JsonLd from 'svelte-meta-tags/JsonLd.svelte';
	import type { JsonLdProps } from 'svelte-meta-tags';

	/** The builders in $lib/seo return plain objects: their tests, not schema-dts' huge unions, hold their shape. */
	let { schema }: { schema?: object } = $props();
</script>

<JsonLd schema={schema as JsonLdProps['schema']} />
