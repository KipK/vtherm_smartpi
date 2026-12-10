import { defineConfig } from "vite";

// `npm run build` writes one ES module into the integration, which serves it from
// its own static path. The dashboard page defines no import map, so the SDK is
// bundled rather than left as a bare import, and nothing is split into chunks.
export default defineConfig({
    build: {
        outDir: "../custom_components/vtherm_smartpi/www",
        emptyOutDir: true,
        // The module is read by the browser as it is: no source map, no extra files.
        sourcemap: false,
        lib: {
            entry: { "vtherm-smartpi": "src/main.ts" },
            formats: ["es"],
            fileName: (_format, name) => `${name}.js`,
        },
        rollupOptions: {
            output: { inlineDynamicImports: true },
        },
    },
});
