import { goto } from '$app/navigation';
import { resolve } from '$app/paths';

/**
 * What the editor shows. A view is a section (for lists and settings) or a
 * file; `index` picks a record in that file. Kept in the URL hash so a reload
 * returns to the same place.
 */
export type Section =
	| 'manifest'
	| 'templates'
	| 'classes'
	| 'tags'
	| 'statuses'
	| 'sitreps'
	| 'environments'
	| 'tables'
	| 'issues'
	| 'file';

export interface View {
	section: Section;
	file?: string;
	index?: number;
}

const parse = (hash: string): View => {
	const [section, file, index] = decodeURIComponent(hash.replace(/^#/, '')).split(':');
	if (!section) return { section: 'templates' };
	return {
		section: section as Section,
		file: file || undefined,
		index: index ? Number(index) : undefined
	};
};

const format = (v: View) =>
	'#' + [v.section, v.file ?? '', v.index ?? ''].join(':').replace(/:+$/, '');

export class Selection {
	view = $state<View>({ section: 'templates' });
	/** Bumped to ask the selected record's first field to take focus. */
	focusTick = $state(0);

	constructor() {
		if (typeof location !== 'undefined') {
			this.view = parse(location.hash);
			addEventListener('hashchange', () => (this.view = parse(location.hash)));
		}
	}

	go(view: View, focus = false) {
		this.view = view;
		if (focus) this.focusTick++;
		if (typeof location !== 'undefined') {
			// Only the hash changes; the path is the resolved root. Shallow, so focus stays.
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			goto(resolve('/') + format(view), { shallow: true, replace: true }).catch(() => {
				// Before the router starts (first load), the hash is already right.
			});
		}
	}

	/** Moves to where an edit put the record, for example after a rename moved its file. */
	follow(at: { file: string; index: number } | undefined, focus = false) {
		if (!at) return;
		const section = at.file.startsWith('npcc_')
			? 'classes'
			: at.file.startsWith('npct_')
				? 'templates'
				: this.view.section;
		this.go({ section, file: at.file, index: at.index }, focus);
	}
}
