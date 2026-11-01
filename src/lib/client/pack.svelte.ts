/**
 * Browser-side pack state. Edits apply at once and save after a short delay.
 * Changes from disk arrive over server-sent events and replace the local copy,
 * except where the same file has an unsaved local edit: that is a conflict, and
 * the author picks a side.
 */
import { checkPack, type ExternalRefs, type Issue } from '../model/check';
import type { OpResult } from '../model/ops';
import type { PackFiles } from '../model/types';
import type { RefEntry } from '../core/core';
import { collectIds } from '../ids/ids';

interface Dependency {
	name: string;
	files: PackFiles;
}

type ServerEvent =
	| { type: 'file'; file: string; data: unknown; origin?: string }
	| { type: 'remove'; file: string; origin?: string }
	| { type: 'error'; file: string; error: string; origin?: string }
	| { type: 'reload'; origin?: string };

export interface Conflict {
	file: string;
	/** What is on disk now, or `undefined` when the file was removed. */
	disk: unknown;
}

const SAVE_DELAY = 300;

type Rec = Record<string, unknown>;

function depRefs(deps: Dependency[]): ExternalRefs {
	const tags: RefEntry[] = [];
	const templates: RefEntry[] = [];
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- built once per derive, never mutated after
	const ids = new Set<string>();
	for (const dep of deps) {
		for (const [file, data] of Object.entries(dep.files)) {
			if (!Array.isArray(data)) continue;
			for (const item of data as Rec[]) {
				if (typeof item?.id !== 'string') continue;
				ids.add(item.id);
				const entry = {
					id: item.id,
					name: String(item.name ?? item.id),
					description: typeof item.description === 'string' ? item.description : undefined,
					source: dep.name
				};
				if (file === 'tags.json') tags.push(entry);
				if (item.template || file === 'npc_templates.json') templates.push(entry);
			}
		}
	}
	return { tags, templates, ids };
}

export class PackStore {
	files = $state.raw<PackFiles>({});
	dir = $state('');
	/** Files on disk that are not valid JSON. */
	parseErrors = $state<{ file: string; error: string }[]>([]);
	deps = $state.raw<Dependency[]>([]);
	conflicts = $state<Conflict[]>([]);
	connected = $state(false);
	saving = $state(false);
	saveError = $state<string | undefined>();
	/** Bumps on each change that came from disk, for "updated" hints. */
	remoteChanges = $state(0);
	lastRemoteFile = $state<string | undefined>();

	readonly clientId = crypto.randomUUID();
	external = $derived(depRefs(this.deps));
	issues: Issue[] = $derived(checkPack(this.files, this.external));
	ids = $derived(collectIds(this.files));

	// Save queues: plain Sets on purpose, the UI never reads them.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	private pendingWrites = new Set<string>();
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	private pendingRemoves = new Set<string>();
	private timer: ReturnType<typeof setTimeout> | undefined;
	private source: EventSource | undefined;
	private undoStack: PackFiles[] = [];
	private redoStack: PackFiles[] = [];
	/** Sizes of the undo and redo stacks, for button states. */
	history = $state({ undo: 0, redo: 0 });

	private syncHistory() {
		this.history = { undo: this.undoStack.length, redo: this.redoStack.length };
	}

	async load() {
		const res = await fetch('/api/pack');
		const body = (await res.json()) as {
			dir: string;
			files: PackFiles;
			errors: { file: string; error: string }[];
			deps: Dependency[];
		};
		this.dir = body.dir;
		this.files = body.files;
		this.parseErrors = body.errors;
		this.deps = body.deps;
	}

	connect() {
		this.source?.close();
		this.source = new EventSource('/api/events');
		this.source.onopen = () => {
			// Catch up on anything missed while disconnected.
			if (!this.connected) void this.load();
			this.connected = true;
		};
		this.source.onerror = () => (this.connected = false);
		this.source.onmessage = (m) => this.onEvent(JSON.parse(m.data) as ServerEvent);
	}

	disconnect() {
		this.source?.close();
	}

	private hasLocalEdit(file: string) {
		return this.pendingWrites.has(file) || this.pendingRemoves.has(file);
	}

	private onEvent(e: ServerEvent) {
		if (e.origin === this.clientId) return;
		if (e.type === 'reload') {
			this.undoStack = [];
			this.redoStack = [];
			this.syncHistory();
			void this.load();
			return;
		}
		if (e.type === 'error') {
			this.parseErrors = [...this.parseErrors.filter((x) => x.file !== e.file), e];
			return;
		}
		this.parseErrors = this.parseErrors.filter((x) => x.file !== e.file);
		const disk = e.type === 'file' ? e.data : undefined;
		if (this.hasLocalEdit(e.file)) {
			this.conflicts = [...this.conflicts.filter((c) => c.file !== e.file), { file: e.file, disk }];
			// Hold the local edit until the author picks a side.
			this.pendingWrites.delete(e.file);
			this.pendingRemoves.delete(e.file);
			return;
		}
		if (e.type === 'file') this.files = { ...this.files, [e.file]: e.data };
		else {
			const { [e.file]: _gone, ...rest } = this.files;
			this.files = rest;
		}
		this.lastRemoteFile = e.file;
		this.remoteChanges++;
	}

	private lastKey: string | undefined;
	private lastAt = 0;

	/**
	 * Applies an edit and queues its files for saving. Edits with the same `key`
	 * less than a second apart (typing in one field) share one undo step.
	 */
	apply(op: OpResult, key?: string) {
		if (!op.changed.length && !op.removed.length) return;
		const now = Date.now();
		const merge = key !== undefined && key === this.lastKey && now - this.lastAt < 1000;
		this.lastKey = key;
		this.lastAt = now;
		if (!merge) {
			this.undoStack.push(this.files);
			if (this.undoStack.length > 200) this.undoStack.shift();
		}
		this.redoStack = [];
		this.syncHistory();
		this.commit(op.files, op.changed, op.removed);
	}

	private commit(files: PackFiles, changed: string[], removed: string[]) {
		this.files = files;
		for (const f of changed) {
			this.pendingWrites.add(f);
			this.pendingRemoves.delete(f);
		}
		for (const f of removed) {
			this.pendingRemoves.add(f);
			this.pendingWrites.delete(f);
		}
		this.scheduleSave();
	}

	private diff(from: PackFiles, to: PackFiles) {
		const changed = Object.keys(to).filter((f) => to[f] !== from[f]);
		const removed = Object.keys(from).filter((f) => !(f in to));
		return { changed, removed };
	}

	undo() {
		this.lastKey = undefined;
		const prev = this.undoStack.pop();
		if (!prev) return;
		this.redoStack.push(this.files);
		this.syncHistory();
		const { changed, removed } = this.diff(this.files, prev);
		this.commit(prev, changed, removed);
	}

	redo() {
		const next = this.redoStack.pop();
		if (!next) return;
		this.undoStack.push(this.files);
		this.syncHistory();
		const { changed, removed } = this.diff(this.files, next);
		this.commit(next, changed, removed);
	}

	private scheduleSave() {
		clearTimeout(this.timer);
		this.timer = setTimeout(() => void this.flush(), SAVE_DELAY);
	}

	/** Sends queued writes now. */
	async flush() {
		clearTimeout(this.timer);
		if (!this.pendingWrites.size && !this.pendingRemoves.size) return;
		const write: Record<string, unknown> = {};
		for (const f of this.pendingWrites) if (f in this.files) write[f] = this.files[f];
		const remove = [...this.pendingRemoves];
		this.pendingWrites.clear();
		this.pendingRemoves.clear();
		this.saving = true;
		try {
			const res = await fetch('/api/files', {
				method: 'POST',
				headers: { 'content-type': 'application/json', 'x-client': this.clientId },
				body: JSON.stringify({ write, remove })
			});
			if (!res.ok) throw new Error(await res.text());
			this.saveError = undefined;
		} catch (e) {
			this.saveError = (e as Error).message;
			for (const f of Object.keys(write)) this.pendingWrites.add(f);
			for (const f of remove) this.pendingRemoves.add(f);
			this.timer = setTimeout(() => void this.flush(), 2000);
		} finally {
			this.saving = false;
		}
	}

	/** Resolves a conflict by keeping the disk version. */
	keepDisk(file: string) {
		const c = this.conflicts.find((x) => x.file === file);
		if (!c) return;
		this.conflicts = this.conflicts.filter((x) => x.file !== file);
		if (c.disk === undefined) {
			const { [file]: _gone, ...rest } = this.files;
			this.files = rest;
		} else this.files = { ...this.files, [file]: c.disk };
	}

	/** Resolves a conflict by writing the local version over the disk one. */
	keepMine(file: string) {
		this.conflicts = this.conflicts.filter((x) => x.file !== file);
		if (file in this.files) this.pendingWrites.add(file);
		else this.pendingRemoves.add(file);
		void this.flush();
	}

	async convertToV3(): Promise<{ id?: string; message: string }[]> {
		await this.flush();
		const res = await fetch('/api/convert', { method: 'POST' });
		const body = (await res.json()) as { warnings: { id?: string; message: string }[] };
		await this.load();
		return body.warnings;
	}

	async importLcp(file: File) {
		await this.flush();
		const res = await fetch('/api/import', { method: 'POST', body: file });
		if (!res.ok) throw new Error(await res.text());
		await this.load();
	}
}
