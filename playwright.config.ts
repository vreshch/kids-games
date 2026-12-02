import { defineConfig, devices } from '@playwright/test';

// a fake microphone that is always allowed, like a player who taps Allow
const chromium = {
  ...devices['Desktop Chrome'],
  launchOptions: {
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  },
};

// a real coturn for e2e/turn.spec.ts (README: TURN); without it that spec does not run
const turn = process.env.E2E_TURN_URLS && process.env.E2E_TURN_SECRET;

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  use: { baseURL: 'http://127.0.0.1:3100' },
  projects: [
    { name: 'chromium', use: chromium, testIgnore: /(voice|turn)\.spec/ },
    // voice tests own the relay too, so they wait for e2e/duo.spec.ts to finish
    { name: 'voice', use: chromium, testMatch: /voice\.spec/, dependencies: ['chromium'] },
    ...(turn
      ? [{ name: 'turn', use: chromium, testMatch: /turn\.spec/, dependencies: ['voice'] }]
      : []),
  ],
  // two-player games go through the relay on port 3001: e2e/duo.spec.ts starts and restarts it
  webServer: [
    {
      command: 'npm run start -- -p 3100',
      url: 'http://127.0.0.1:3100',
      reuseExistingServer: !process.env.CI,
    },
  ],
});
