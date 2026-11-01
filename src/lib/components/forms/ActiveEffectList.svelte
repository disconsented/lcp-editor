<script lang="ts">
	import ActiveEffectForm from './ActiveEffectForm.svelte';
	import { asList, orNone, NEW_ITEM } from './options';
	import RowList from './RowList.svelte';

	type Rec = Record<string, unknown>;
	interface Props {
		value: unknown;
		onchange: (value: Rec[] | undefined) => void;
	}

	let { value, onchange }: Props = $props();
</script>

<RowList
	cards
	items={asList(value)}
	onchange={(l) => onchange(orNone(l))}
	create={NEW_ITEM.active_effects}
	addLabel="Active effect"
	title={(e) => String(e.name || 'Unnamed effect')}
>
	{#snippet row(e, put)}
		<ActiveEffectForm value={e} update={(c) => put({ ...e, ...c })} />
	{/snippet}
</RowList>
