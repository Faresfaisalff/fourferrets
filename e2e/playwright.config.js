// Click-through tests of the website. Runs the site on port 3100 (your own copy on 3000 is untouched)
// and uses the server on port 5000 (started if it isn't running). Uses the Chrome installed on this
// computer, so no extra browsers are downloaded.
const { defineConfig } = require('@playwright/test');
const path = require('path');

module.exports = defineConfig({
  testDir: './tests',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,   // the tests share the fake data made in global-setup
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  globalSetup: require.resolve('./global-setup'),
  globalTeardown: require.resolve('./global-teardown'),
  // "current": the site in frontend/ (port 3100). "next": the rebuilt site in frontend-next/ through its
  // preview server (port 3101), tests named next-*.spec.js (docs/designs/frontend-rebuild.md).
  projects: [
    { name: 'current', testIgnore: /next-.*\.spec\.js/ },
    { name: 'next', testMatch: /next-.*\.spec\.js/, use: { baseURL: 'http://localhost:3101', contextOptions: { reducedMotion: 'reduce' } } }
  ],
  use: {
    baseURL: 'http://localhost:3100',
    channel: 'chrome',
    headless: true,
    viewport: { width: 1366, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  webServer: [
    {
      command: 'npx --yes serve -l 3100 .',
      cwd: path.join(__dirname, '..', 'frontend'),
      url: 'http://localhost:3100',
      reuseExistingServer: true,
      timeout: 60_000
    },
    {
      command: 'node preview-server.js',
      cwd: path.join(__dirname, '..', 'frontend-next'),
      env: { PORT: '3101' },
      url: 'http://localhost:3101',
      reuseExistingServer: true,
      timeout: 60_000
    },
    {
      command: 'npm start',
      cwd: path.join(__dirname, '..', 'backend'),
      url: 'http://localhost:5000/api/health',
      reuseExistingServer: true,
      timeout: 90_000
    }
  ]
});
