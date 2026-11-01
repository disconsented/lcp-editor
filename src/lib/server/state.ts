/**
 * The one open pack for this server, plus dependency packs and the list of
 * browser tabs that listen for changes. Kept on globalThis so Vite module
 * reloads do not start a second watcher.
 */
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { unpackLcp } from '../lcp/zip';
import type { PackFiles } from '../model/types';
import { PackDir, readPackDir, type PackEvent } from './packdir';

export interface Dependency {
	name: string;
	files: PackFiles;
}

/** Sent to browser tabs. `origin` is the tab that made the change, if any. */
export type ServerEvent = (PackEvent & { origin?: string }) | { type: 'reload'; origin?: string };

interface State {
	pack: Promise<PackDir>;
	deps: Promise<Dependency[]>;
	listeners: Set<(e: ServerEvent) => void>;
}

const g = globalThis as { __lcpState?: State };

export const packDirPath = () => resolve(process.env.LCP_DIR || 'pack');
export const depsDirPath = () => (process.env.LCP_DEPS ? resolve(process.env.LCP_DEPS) : undefined);

async function loadDeps(dir: string | undefined): Promise<Dependency[]> {
	if (!dir) return [];
	const out: Dependency[] = [];
	for (const name of (await readdir(dir)).sort()) {
		const path = join(dir, name);
		let files: PackFiles | undefined;
		if (name.endsWith('.lcp')) files = unpackLcp(new Uint8Array(await readFile(path))).files;
		else if ((await stat(path)).isDirectory()) files = (await readPackDir(path)).files;
		if (!files) continue;
		const manifest = files['lcp_manifest.json'] as { name?: string } | undefined;
		out.push({ name: manifest?.name ?? name, files });
	}
	return out;
}

function init(): State {
	const listeners = new Set<(e: ServerEvent) => void>();
	const pack = PackDir.open(packDirPath()).then(async (p) => {
		p.on('event', (e) => broadcast(e));
		await p.watch();
		console.log(`[lcp] editing ${p.dir}`);
		return p;
	});
	return { pack, deps: loadDeps(depsDirPath()), listeners };
}

const state = (): State => (g.__lcpState ??= init());

export const getPack = () => state().pack;
export const getDeps = () => state().deps;

export function broadcast(e: ServerEvent) {
	for (const fn of state().listeners) fn(e);
}

export function listen(fn: (e: ServerEvent) => void): () => void {
	state().listeners.add(fn);
	return () => state().listeners.delete(fn);
}
