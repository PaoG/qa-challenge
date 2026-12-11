import { defineConfig } from '@playwright/test';

// Starter setup. Change anything you like, or use another language entirely.
export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  workers: 1,
  use: {
    baseURL: 'http://localhost:8001',
    trace: 'on',
    screenshot: 'on',
  },
  reporter: [
    ['list'],
    ['html', { outputFolder: '../submission/test-report', open: 'never' }],
    ['junit', { outputFile: '../submission/test-results.xml' }],
  ],
});
