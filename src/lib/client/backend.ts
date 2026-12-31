/**
 * Where the pack lives. Under `npm run edit` it is a folder behind the /api
 * routes. The static build has no server, so it keeps the pack in IndexedDB.
 */
import { packLcp } from '../lcp/zip';
import type { PackFiles } from '../model/types';

export interface Dependency {
	name: string;
	files: PackFiles;
}

export interface Snapshot {
	dir: string;
	files: PackFiles;
	errors: { file: string; error: string }[];
	deps: Dependency[];
}

/** A change that came from outside this tab, or from this tab when `origin` matches. */
export type ServerEvent =
	| { type: 'file'; file: string; data: unknown; origin?: string }
	| { type: 'remove'; file: string; origin?: string }
	| { type: 'error'; file: string; error: string; origin?: string }
	| { type: 'reload'; origin?: string };

export interface Backend {
	load(): Promise<Snapshot>;
	/** Returns a function that stops the subscription. */
	subscribe(on: (e: ServerEvent) => void, status: (up: boolean) => void): () => void;
	save(write: PackFiles, remove: string[], origin: string): Promise<void>;
	/** Replaces every file, for example after an import or a conversion. */
	replace(files: PackFiles): Promise<void>;
}

async function ok(res: Response): Promise<Response> {
	if (!res.ok) throw new Error(await res.text());
	return res;
}

const server: Backend = {
	async load() {
		return (await ok(await fetch('/api/pack'))).json() as Promise<Snapshot>;
	},
	subscribe(on, status) {
		const source = new EventSource('/api/events');
		source.onopen = () => status(true);
		source.onerror = () => status(false);
		source.onmessage = (m) => on(JSON.parse(m.data) as ServerEvent);
		return () => source.close();
	},
	async save(write, remove, origin) {
		await ok(
			await fetch('/api/files', {
				method: 'POST',
				headers: { 'content-type': 'application/json', 'x-client': origin },
				body: JSON.stringify({ write, remove })
			})
		);
	},
	async replace(files) {
		await ok(await fetch('/api/import', { method: 'POST', body: new Uint8Array(packLcp(files)) }));
	}
};

const STORE = 'files';

function browser(): Backend {
	let db: Promise<IDBDatabase> | undefined;
	let channel: BroadcastChannel | undefined;

	const open = () =>
		(db ??= new Promise((resolve, reject) => {
			const req = indexedDB.open('lcp-editor', 1);
			req.onupgradeneeded = () => req.result.createObjectStore(STORE);
			req.onsuccess = () => resolve(req.result);
			req.onerror = () => reject(req.error);
		}));

	/** Runs `work` in one transaction and resolves when it commits. */
	async function transaction(mode: IDBTransactionMode, work: (s: IDBObjectStore) => void) {
		const tx = (await open()).transaction(STORE, mode);
		work(tx.objectStore(STORE));
		await new Promise<void>((resolve, reject) => {
			tx.oncomplete = () => resolve();
			tx.onabort = () => reject(tx.error);
		});
	}

	/** Tells the other tabs, which share the same database. */
	const tell = (e: ServerEvent) => (channel ??= new BroadcastChannel('lcp-editor')).postMessage(e);

	return {
		async load() {
			const files: PackFiles = {};
			await transaction('readonly', (s) => {
				s.openCursor().onsuccess = (e) => {
					const cursor = (e.target as IDBRequest<IDBCursorWithValue | null>).result;
					if (!cursor) return;
					files[String(cursor.key)] = cursor.value;
					cursor.continue();
				};
			});
			return { dir: '', files, errors: [], deps: [] };
		},
		subscribe(on, status) {
			const listener = new BroadcastChannel('lcp-editor');
			listener.onmessage = (m) => on(m.data as ServerEvent);
			status(true);
			return () => listener.close();
		},
		async save(write, remove, origin) {
			await transaction('readwrite', (s) => {
				for (const file of remove) s.delete(file);
				for (const [file, data] of Object.entries(write)) s.put(data, file);
			});
			for (const file of remove) tell({ type: 'remove', file, origin });
			for (const [file, data] of Object.entries(write)) tell({ type: 'file', file, data, origin });
		},
		async replace(files) {
			await transaction('readwrite', (s) => {
				s.clear();
				for (const [file, data] of Object.entries(files)) s.put(data, file);
			});
			tell({ type: 'reload' });
		}
	};
}

/** True when a local server holds the pack in a folder. */
export const LOCAL = import.meta.env.DEV;
export const backend: Backend = LOCAL ? server : browser();
