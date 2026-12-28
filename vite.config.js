import { build, defineConfig } from 'vite';

const roomServer = () => {
  let outDir;
  return {
    name: 'room-server',
    apply: () => Boolean(process.env.VITE_COOP),
    configResolved(config) { outDir = `${config.build.outDir}/server`; },
    async closeBundle() {
      await build({
        configFile: false,
        publicDir: false,
        logLevel: 'warn',
        build: { outDir, emptyOutDir: true, target: 'es2022', minify: false, lib: { entry: 'server/room.js', formats: ['es'], fileName: () => 'room.js' } },
      });
    },
  };
};

export default defineConfig({
  base: './',
  plugins: [roomServer()],
  build: { target: 'es2022', chunkSizeWarningLimit: 4000, license: { fileName: 'THIRD-PARTY-NOTICES.md' } },
});
