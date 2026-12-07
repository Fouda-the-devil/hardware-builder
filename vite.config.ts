import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// base: './' عشان الموقع يشتغل من أي مسار: GitHub Pages (username.github.io/repo/) أو من ملف على الجهاز.
export default defineConfig(({ mode }) => {
    const single = mode === 'single';
    return {
        base: './',
        plugins: [react(), ...(single ? [viteSingleFile()] : [])],
        build: single
            ? {
                  outDir: 'standalone',
                  emptyOutDir: true,
                  assetsInlineLimit: 100_000_000,
                  cssCodeSplit: false,
                  rollupOptions: { output: { inlineDynamicImports: true } },
              }
            : { outDir: 'docs', emptyOutDir: true },
    };
});
