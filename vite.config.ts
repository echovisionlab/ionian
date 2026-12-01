import path from 'path';
import { defineConfig, loadEnv, type UserConfig } from 'vite';
import packageJson from './package.json' with { type: 'json' };

// One library entry per subpath in `exports`: './particlesEngine' is built from src/lib/particlesEngine.ts.
const libraryEntries = Object.fromEntries(
  Object.keys(packageJson.exports).map((subpath) => {
    const module = subpath.slice('./'.length);
    return [module, path.resolve(import.meta.dirname, 'src/lib', `${module}.ts`)];
  }),
);

export default defineConfig(({ mode }): UserConfig => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    base: './',
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
    },
    server: {
      proxy: {
        '/api': {
          target: env.VITE_CMS_HOST,
          changeOrigin: true,
          configure: (proxy) => {
            proxy.on('proxyReq', (proxyReq) => {
              proxyReq.setHeader('Authorization', `Bearer ${env.VITE_CMS_TOKEN}`);
            });
          },
          rewrite: (path) => path.replace(/^\/api/, ''),
        },
      },
    },
    build: {
      minify: 'terser',
      emptyOutDir: true,
      outDir: 'dist',
      sourcemap: true,
      lib: {
        entry: libraryEntries,
        formats: ['es'],
      },
      rollupOptions: {
        external: ['three', 'three-stdlib'],
      },
    },
  };
});
