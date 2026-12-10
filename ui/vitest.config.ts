import { defineConfig } from "vitest/config";

// The widgets are Lit elements: the tests run in a DOM (happy-dom).
export default defineConfig({
    test: {
        environment: "happy-dom",
        include: ["test/**/*.test.ts"],
    },
});
