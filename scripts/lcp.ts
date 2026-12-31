// Command line tools for pack folders and .lcp files.
//
//   npm run lcp -- validate <dir|file.lcp>
//   npm run lcp -- convert <dir|file.lcp> --to v3|v2 [--out <dir|file.lcp>]
//   npm run lcp -- pack <dir> [file.lcp]
//   npm run lcp -- unpack <file.lcp> <dir>
//
// `validate` prints one line per issue as `file/json/pointer: severity: message`
// and exits with 1 when there are errors.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { loadCore } from '../src/lib/core/core';
import { v2ToV3, v3ToV2 } from '../src/lib/convert/convert';
import { lcpFileName, packLcp, unpackLcp } from '../src/lib/lcp/zip';
import { checkPack } from '../src/lib/model/check';
import { formatJson } from '../src/lib/model/json';
import type { PackFiles } from '../src/lib/model/types';
import { readPackDir } from '../src/lib/server/packdir';

const { positionals, values } = parseArgs({
	allowPositionals: true,
	options: { to: { type: 'string' }, out: { type: 'string' } }
});
const [command, input, second] = positionals;

async function load(path: string): Promise<PackFiles> {
	if (path.endsWith('.lcp')) {
		const { files, errors } = unpackLcp(new Uint8Array(await readFile(path)));
		for (const e of errors) console.error(`${e.file}: error: ${e.error}`);
		return files;
	}
	const { files, errors } = await readPackDir(path);
	for (const e of errors) console.error(`${e.file}: error: ${e.error}`);
	return files;
}

async function save(path: string, files: PackFiles) {
	if (path.endsWith('.lcp')) return writeFile(path, packLcp(files));
	await rm(path, { recursive: true, force: true });
	await mkdir(path, { recursive: true });
	for (const [name, data] of Object.entries(files))
		await writeFile(join(path, name), formatJson(data));
}

function usage(): never {
	console.error('usage: lcp validate|convert|pack|unpack ... (see scripts/lcp.ts)');
	process.exit(2);
}

if (!input) usage();

switch (command) {
	case 'validate': {
		if (!(await loadCore()))
			console.error('core data not available: core tags, templates and ID clashes are not checked');
		const issues = checkPack(await load(input));
		for (const i of issues) console.log(`${i.file}${i.path}: ${i.severity}: ${i.message}`);
		const errors = issues.filter((i) => i.severity === 'error').length;
		console.log(`${errors} errors, ${issues.length - errors} warnings`);
		process.exit(errors ? 1 : 0);
		break;
	}
	case 'convert': {
		if (values.to !== 'v2' && values.to !== 'v3') usage();
		const { files, warnings } = (values.to === 'v3' ? v2ToV3 : v3ToV2)(await load(input));
		for (const w of warnings) console.log(`${w.id ? w.id + ': ' : ''}${w.message}`);
		const out = values.out ?? `${input.replace(/\.lcp$|\/$/, '')}-${values.to}`;
		await save(out, files);
		console.log(`wrote ${out}`);
		break;
	}
	case 'pack': {
		const files = await load(input);
		const out = second ?? lcpFileName(files['lcp_manifest.json']);
		await save(out, files);
		console.log(`wrote ${out}`);
		break;
	}
	case 'unpack': {
		if (!second) usage();
		await save(second, await load(input));
		console.log(`wrote ${second}`);
		break;
	}
	default:
		usage();
}
