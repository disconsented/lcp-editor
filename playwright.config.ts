import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';

/** The e2e server edits this folder. Tests reset it through /api/import. */
export const E2E_PACK = resolve('test-results/e2e-pack');
const PORT = 4174;

export default defineConfig({
	testMatch: '**/*.e2e.ts',
	workers: 1,
	use: { baseURL: `http://localhost:${PORT}` },
	webServer: {
		command: `npx tsx scripts/edit.ts ${E2E_PACK} --port ${PORT}`,
		port: PORT,
		reuseExistingServer: false
	}
});
