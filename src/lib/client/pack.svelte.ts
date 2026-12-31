/**
 * Browser-side pack state. Edits apply at once and save after a short delay.
 * Changes from disk or another tab arrive from the backend and replace the local copy,
 * except where the same file has an unsaved local edit: that is a conflict, and
 * the author picks a side.
 */
import { checkPack, type ExternalRefs, type Issue } from '../model/check';
import type { OpResult } from '../model/ops';
import type { PackFiles } from '../model/types';
import { loadCore, type RefEntry } from '../core/core';
import { collectIds } from '../ids/ids';
import { backend, type Dependency, type ServerEvent } from './backend';
import { v2ToV3, v3ToV2 } from '../convert/convert';
import { lcpFileName, packLcp, unpackLcp } from '../lcp/zip';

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
	/** `undefined` while the core data loads, `false` when it is not available. */
	core = $state<boolean | undefined>();
	issues: Issue[] = $derived.by(() => {
		// The core data is not reactive, so the checks run again when `core` changes.
		void this.core;
		return checkPack(this.files, this.external);
	});
	ids = $derived(collectIds(this.files));

	// Save queues: plain Sets on purpose, the UI never reads them.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	private pendingWrites = new Set<string>();
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	private pendingRemoves = new Set<string>();
	private timer: ReturnType<typeof setTimeout> | undefined;
	private unsubscribe: (() => void) | undefined;
	private undoStack: PackFiles[] = [];
	private redoStack: PackFiles[] = [];
	/** Sizes of the undo and redo stacks, for button states. */
	history = $state({ undo: 0, redo: 0 });

	private syncHistory() {
		this.history = { undo: this.undoStack.length, redo: this.redoStack.length };
	}

	private clearHistory() {
		this.undoStack = [];
		this.redoStack = [];
		this.syncHistory();
	}

	async loadCore() {
		this.core = await loadCore();
	}

	async load() {
		const body = await backend.load();
		this.dir = body.dir;
		this.files = body.files;
		this.parseErrors = body.errors;
		this.deps = body.deps;
	}

	connect() {
		this.unsubscribe?.();
		this.unsubscribe = backend.subscribe(
			(e) => this.onEvent(e),
			(up) => {
				// Catch up on anything missed while disconnected.
				if (up && !this.connected) void this.load();
				this.connected = up;
			}
		);
	}

	disconnect() {
		this.unsubscribe?.();
	}

	private hasLocalEdit(file: string) {
		return this.pendingWrites.has(file) || this.pendingRemoves.has(file);
	}

	private onEvent(e: ServerEvent) {
		if (e.origin === this.clientId) return;
		if (e.type === 'reload') {
			this.clearHistory();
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
			await backend.save(write, remove, this.clientId);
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

	private async replace(files: PackFiles) {
		await backend.replace(files);
		this.clearHistory();
		await this.load();
	}

	/** Converts the V2 NPC files to V3 collections, in place. */
	async convertToV3(): Promise<{ id?: string; message: string }[]> {
		await this.flush();
		const { files, warnings } = v2ToV3(this.files);
		await this.replace(files);
		return warnings;
	}

	/** Removes every file from the pack. */
	async clear() {
		await this.flush();
		await this.replace({});
	}

	async importLcp(file: File) {
		await this.flush();
		const { files } = unpackLcp(new Uint8Array(await file.arrayBuffer()));
		if (!Object.keys(files).length) throw new Error('no JSON files in the upload');
		await this.replace(files);
	}

	/** The pack as an `.lcp`. `v2` converts the NPC data for Foundry. */
	exportLcp(format: 'v2' | 'v3'): { name: string; data: Uint8Array } {
		const files = format === 'v2' ? v3ToV2(this.files).files : this.files;
		const name = lcpFileName(files['lcp_manifest.json']);
		return {
			name: format === 'v2' ? name.replace(/\.lcp$/, '_v2.lcp') : name,
			data: packLcp(files)
		};
	}
}
