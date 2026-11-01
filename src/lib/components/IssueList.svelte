<script lang="ts">
	import type { Issue } from '../model/check';

	interface Props {
		issues: Issue[];
		/** Show the file and path of each issue. */
		full?: boolean;
		onpick?: (issue: Issue) => void;
	}

	let { issues, full = false, onpick }: Props = $props();
</script>

{#if issues.length}
	<ul class="mt-2 flex flex-col gap-1 text-sm">
		{#each issues as issue, i (i)}
			<li class="flex gap-2">
				<span
					class="badge h-fit {issue.severity === 'error'
						? 'preset-filled-error-500'
						: 'preset-filled-warning-500'}">{issue.severity}</span
				>
				{#if onpick}
					<button type="button" class="text-left hover:underline" onclick={() => onpick(issue)}>
						{#if full}<code class="opacity-70">{issue.file}{issue.path}</code>{/if}
						{issue.message}
					</button>
				{:else}
					<span>
						{#if full || issue.path.split('/').length > 2}<code class="opacity-70"
								>{full ? issue.file : ''}{issue.path}</code
							>{/if}
						{issue.message}
					</span>
				{/if}
			</li>
		{/each}
	</ul>
{/if}
