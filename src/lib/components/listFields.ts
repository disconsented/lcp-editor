import type { ListKind } from '../model/files';

export type FieldKind = 'text' | 'textarea' | 'select' | 'checkbox' | 'number' | 'results';

export interface FieldDef {
	key: string;
	label: string;
	kind: FieldKind;
	options?: string[];
	/** Wide fields take a full row. */
	wide?: boolean;
}

/** Form fields per list file, from the schemas in schemas/*.schema.json. */
export const listFields: Record<ListKind, FieldDef[]> = {
	tags: [
		{
			key: 'description',
			label: 'Description (use {VAL} for the value)',
			kind: 'textarea',
			wide: true
		},
		{ key: 'hidden', label: 'Hidden', kind: 'checkbox' },
		{ key: 'filter_ignore', label: 'Ignore in filters', kind: 'checkbox' }
	],
	statuses: [
		{ key: 'type', label: 'Type', kind: 'select', options: ['Status', 'Condition'] },
		{ key: 'exclusive', label: 'Only for', kind: 'select', options: ['', 'Mech', 'Pilot'] },
		{ key: 'icon', label: 'Icon', kind: 'text' },
		{ key: 'terse', label: 'Terse', kind: 'text', wide: true },
		{ key: 'effects', label: 'Effects', kind: 'textarea', wide: true }
	],
	sitreps: [
		{ key: 'description', label: 'Description', kind: 'textarea', wide: true },
		{ key: 'objective', label: 'Objective', kind: 'textarea' },
		{ key: 'deployment', label: 'Deployment', kind: 'textarea' },
		{ key: 'pcVictory', label: 'PC victory', kind: 'textarea' },
		{ key: 'enemyVictory', label: 'Enemy victory', kind: 'textarea' },
		{ key: 'noVictory', label: 'No victory', kind: 'textarea' },
		{ key: 'controlZone', label: 'Control zone', kind: 'textarea' },
		{ key: 'extraction', label: 'Extraction', kind: 'textarea' }
	],
	environments: [{ key: 'description', label: 'Description', kind: 'textarea', wide: true }],
	tables: [
		{ key: 'description', label: 'Description', kind: 'textarea', wide: true },
		{ key: 'die', label: 'Die', kind: 'number' },
		{ key: 'mult', label: 'Multiplier', kind: 'number' },
		{ key: 'results', label: 'Results', kind: 'results', wide: true }
	]
};

export const listTitles: Record<ListKind, string> = {
	tags: 'Tags',
	statuses: 'Statuses',
	sitreps: 'Sitreps',
	environments: 'Environments',
	tables: 'Tables'
};
