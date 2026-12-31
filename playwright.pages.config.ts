import { defineConfig } from '@playwright/test';

/** Tests the static build as GitHub Pages serves it: under a base path, with no server. */
const PORT = 4175;
const BASE = '/lcp-editor';

export default defineConfig({
	testMatch: '**/*.pages.ts',
	use: { baseURL: `http://localhost:${PORT}${BASE}/` },
	webServer: {
		command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
		env: { BASE_PATH: BASE },
		port: PORT,
		reuseExistingServer: false
	}
});
