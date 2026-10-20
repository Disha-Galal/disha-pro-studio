import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir:'./tests/browser',timeout:60000,workers:1,
  use:{baseURL:'http://localhost:5173',headless:true,launchOptions:{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']}},
  webServer:{command:'pnpm dev',url:'http://localhost:5173',reuseExistingServer:!process.env.CI,timeout:120000},
  reporter:[['list']],
});
