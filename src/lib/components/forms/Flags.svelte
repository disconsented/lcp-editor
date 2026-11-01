<script lang="ts">
	import { FLAG_HINTS } from './hints';

	type Rec = Record<string, unknown>;
	interface Props {
		value: Rec;
		update: (changes: Rec) => void;
		keys: string[];
	}

	let { value, update, keys }: Props = $props();

	const LABELS: Record<string, string> = {
		pilot: 'Pilot can use',
		mech: 'Mech can use',
		hide_active: 'Hide from active mode',
		deprecated: 'Deprecated',
		build_feature: 'Build feature'
	};
</script>

<div class="flex flex-wrap gap-3 text-xs text-surface-300">
	{#each keys as k (k)}
		<label class="flex items-center gap-1.5" title={FLAG_HINTS[k]}>
			<input
				type="checkbox"
				class="checkbox"
				checked={!!value[k]}
				onchange={(e) => update({ [k]: e.currentTarget.checked || undefined })}
			/>
			{LABELS[k] ?? k}
		</label>
	{/each}
</div>
