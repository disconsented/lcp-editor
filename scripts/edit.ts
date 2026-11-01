// Starts the editor on a pack folder.
//
//   npm run edit -- <pack-dir> [--deps <dir>] [--port 5173]
//
// <pack-dir> is created when it does not exist. --deps names a folder of .lcp
// files or unzipped packs whose tags and templates the editor offers too.
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { createServer } from 'vite';

const { positionals, values } = parseArgs({
	allowPositionals: true,
	options: { deps: { type: 'string' }, port: { type: 'string' }, open: { type: 'boolean' } }
});

process.env.LCP_DIR = resolve(positionals[0] ?? 'pack');
if (values.deps) process.env.LCP_DEPS = resolve(values.deps);

const server = await createServer({
	server: { port: values.port ? Number(values.port) : 5173, open: values.open }
});
await server.listen();
server.printUrls();
console.log(`  pack: ${process.env.LCP_DIR}`);
