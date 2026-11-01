/**
 * The pack folder on disk. It is the source of truth: the editor writes each
 * change straight to its file, and a watcher picks up changes made by anything
 * else (an LLM, a text editor, git).
 */
import { createHash } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { watch, type FSWatcher } from 'chokidar';
import { detectIndent, formatJson, parseJson, type Indent } from '../model/json';
import type { PackFiles } from '../model/types';

export interface FileError {
	file: string;
	error: string;
}

const hash = (text: string) => createHash('sha1').update(text).digest('hex');
const isPackFile = (name: string) => name.endsWith('.json') && !name.startsWith('.');

export async function readPackDir(dir: string) {
	const files: PackFiles = {};
	const indents: Record<string, Indent> = {};
	const hashes: Record<string, string> = {};
	const errors: FileError[] = [];
	for (const name of (await readdir(dir)).filter(isPackFile).sort()) {
		const text = await readFile(join(dir, name), 'utf8');
		hashes[name] = hash(text);
		indents[name] = detectIndent(text);
		const parsed = parseJson(text);
		if (parsed.ok) files[name] = parsed.data;
		else errors.push({ file: name, error: parsed.error });
	}
	return { files, indents, hashes, errors };
}

/** Writes through a temporary file, so a watcher never sees half a file. */
export async function writeAtomic(path: string, text: string): Promise<void> {
	const tmp = join(path, '..', `.${basename(path)}.${process.pid}.tmp`);
	await writeFile(tmp, text, 'utf8');
	await rename(tmp, path);
}

export type PackEvent =
	| { type: 'file'; file: string; data: unknown }
	| { type: 'remove'; file: string }
	| { type: 'error'; file: string; error: string };

/**
 * Holds the current state of one pack folder and keeps it in step with disk.
 * Emits `event` with a PackEvent for each change that did not come from here.
 */
export class PackDir extends EventEmitter<{ event: [PackEvent] }> {
	files: PackFiles = {};
	errors: FileError[] = [];
	private indents: Record<string, Indent> = {};
	private hashes: Record<string, string> = {};
	/** Hashes of recent writes from here. Fast saves can reach the watcher out of order. */
	private ownWrites = new Map<string, string[]>();
	private watcher?: FSWatcher;

	private constructor(readonly dir: string) {
		super();
	}

	static async open(dir: string): Promise<PackDir> {
		await mkdir(dir, { recursive: true });
		const pack = new PackDir(dir);
		Object.assign(pack, await readPackDir(dir));
		return pack;
	}

	/** Starts watching. Resolves once the watcher is ready. */
	watch(): Promise<void> {
		this.watcher = watch(this.dir, {
			depth: 0,
			ignoreInitial: true,
			ignored: (path, stats) => !!stats?.isFile() && !isPackFile(basename(path)),
			awaitWriteFinish: { stabilityThreshold: 50, pollInterval: 10 }
		});
		this.watcher.on('add', (p) => this.onDisk(basename(p)));
		this.watcher.on('change', (p) => this.onDisk(basename(p)));
		this.watcher.on('unlink', (p) => this.onRemoved(basename(p)));
		return new Promise((resolve) => this.watcher!.once('ready', () => resolve()));
	}

	async close(): Promise<void> {
		await this.watcher?.close();
	}

	private async onDisk(file: string) {
		if (!isPackFile(file)) return;
		let text: string;
		try {
			text = await readFile(join(this.dir, file), 'utf8');
		} catch {
			return; // Removed again before we read it; unlink follows.
		}
		const h = hash(text);
		if (this.hashes[file] === h || this.ownWrites.get(file)?.includes(h)) return;
		this.hashes[file] = h;
		this.indents[file] = detectIndent(text);
		const parsed = parseJson(text);
		this.errors = this.errors.filter((e) => e.file !== file);
		if (!parsed.ok) {
			// Keep the last good data: an LLM may be part way through an edit.
			this.errors.push({ file, error: parsed.error });
			this.emit('event', { type: 'error', file, error: parsed.error });
			return;
		}
		this.files = { ...this.files, [file]: parsed.data };
		this.emit('event', { type: 'file', file, data: parsed.data });
	}

	private onRemoved(file: string) {
		if (!(file in this.files) && !this.errors.some((e) => e.file === file)) return;
		const { [file]: _gone, ...rest } = this.files;
		this.files = rest;
		delete this.hashes[file];
		this.errors = this.errors.filter((e) => e.file !== file);
		this.emit('event', { type: 'remove', file });
	}

	/** Writes one file, keeping the indent the file already had. */
	async write(file: string, data: unknown): Promise<void> {
		if (!isPackFile(file) || basename(file) !== file) throw new Error(`bad file name ${file}`);
		const text = formatJson(data, this.indents[file] ?? '  ');
		const h = hash(text);
		this.hashes[file] = h;
		this.ownWrites.set(file, [...(this.ownWrites.get(file) ?? []).slice(-7), h]);
		this.indents[file] ??= '  ';
		this.files = { ...this.files, [file]: data };
		this.errors = this.errors.filter((e) => e.file !== file);
		await writeAtomic(join(this.dir, file), text);
	}

	async remove(file: string): Promise<void> {
		if (!isPackFile(file) || basename(file) !== file) throw new Error(`bad file name ${file}`);
		const { [file]: _gone, ...rest } = this.files;
		this.files = rest;
		delete this.hashes[file];
		await rm(join(this.dir, file), { force: true });
	}

	/** Replaces the whole pack, for example after an import or a conversion. */
	async replaceAll(files: PackFiles): Promise<void> {
		for (const file of Object.keys(this.files)) if (!(file in files)) await this.remove(file);
		for (const [file, data] of Object.entries(files)) await this.write(file, data);
	}
}
