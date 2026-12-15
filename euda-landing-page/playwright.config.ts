import { defineConfig } from "@playwright/test";

const baseURL = "http://localhost:3001";

export default defineConfig({
    testDir: "./tests",
    use: { baseURL, viewport: { width: 1366, height: 850 } },
    projects: [
        { name: "chromium", use: { browserName: "chromium" } },
        { name: "webkit", use: { browserName: "webkit" } },
    ],
    webServer: {
        command: "npm run build && npm run start -- -H localhost -p 3001",
        url: baseURL,
        reuseExistingServer: !process.env.CI,
    },
});
