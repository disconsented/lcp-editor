// Clones the Dustgrave test fixture. It is Massif Press content, so this
// repository does not hold it, and a SHA-256 repository cannot have it as a
// SHA-1 submodule. Run with `npm run fixtures`.
import { execFileSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';

const REPO = 'https://github.com/massif-press/dustgrave-data';
const COMMIT = '2f14289134a13561e9c59af9f250eaa17663cfef';
const DIR = 'tests/fixtures/dustgrave';

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const current = () => existsSync(`${DIR}/.git`) && git('-C', DIR, 'rev-parse', 'HEAD') === COMMIT;

if (!current()) {
	rmSync(DIR, { recursive: true, force: true });
	git('clone', '--quiet', REPO, DIR);
	git('-C', DIR, 'checkout', '--quiet', COMMIT);
}
