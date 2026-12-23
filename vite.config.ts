import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// Marco 20 (21/10/2026, D-087): `--mode android` gera o cliente do app (Capacitor), sem PWA nem service worker; os
// arquivos já vão dentro do APK.
export default defineConfig(({ mode }) => ({
  // Caminhos relativos: o GitHub Pages publica em /Dungeons-Arena/ (§3.8).
  base: './',
  build: {
    target: 'es2023',
    // O Playwright usa telas internas de simulação. Seu cliente fica fora do diretório publicado.
    outDir: mode === 'e2e' ? 'dist-e2e' : 'dist',
    sourcemap: mode !== 'android',
  },
  // 23/12/2026 (D-231): as cópias do repositório em .claude/worktrees e os arquivos brutos não são deste cliente; o Vite
  // os vigiava e procurava dependências nos HTML deles, e demorava a abrir.
  server: { watch: { ignored: ['**/.claude/**', '**/.brutos/**'] } },
  optimizeDeps: { entries: ['index.html'] },
  // No app, o registro do service worker vira uma função vazia.
  resolve: { alias: mode === 'android' ? { 'virtual:pwa-register': '/src/plataforma/sem-pwa.ts' } : {} },
  plugins: [
    // PWA (§3.8): campanha jogável offline depois da primeira visita.
    mode !== 'android' &&
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['icones/icone.svg'],
      manifest: {
        name: 'Dungeons Dimensions',
        short_name: 'Dungeons',
        description: 'Dungeons Dimensions. Explore um mundo compartilhado ou jogue a campanha sozinho ou em grupo.',
        lang: 'pt-BR',
        start_url: './?jogar=1', // D-205: a raiz da web é a landing; o jogo instalado abre no menu
        scope: './',
        display: 'standalone',
        // Ajuste de 16/10/2026 (D-067): o jogo instalado abre deitado.
        orientation: 'landscape',
        background_color: '#151e22',
        theme_color: '#151e22',
        icons: [
          { src: 'icones/icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icones/icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icones/icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        cacheId: 'dungeons-arena',
        // Assets versionados pelo hash do build: precache (cache-first).
        globPatterns: ['**/*.{js,css,html,png,svg,webp,webmanifest,json,mp3,wav,md}', '**/ambiente-pmrem-*.bin', '**/animais-astrais-*.bin'],
        // Marco 32 (31/10/2026, D-131): as camadas de equipamento dos personagens (`<classe>~<camada>`, cerca de 12 MB
        // ao todo) ficam fora do precache; cada uma entra no cache quando o jogo a usa (abaixo).
        globIgnores: ['**/*~*.webp'],
        // A maior faixa tem 4,5 MB; todas ficam disponíveis offline após instalar o cache.
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        // Navegação: rede primeiro; offline, cai no index.html do precache (D-013).
        navigateFallback: null,
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'dungeons-arena-navegacao',
              networkTimeoutSeconds: 3,
              precacheFallback: { fallbackURL: 'index.html' },
            },
          },
          {
            urlPattern: ({ url }) => /~[^/]*\.webp$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'dungeons-arena-equipamento', expiration: { maxEntries: 200 } },
          },
          // Marco 37 (04/11/2026): os modelos 3D em tempo real (classes e chefes) entram no cache quando o jogo os usa.
          {
            urlPattern: ({ url }) => url.pathname.endsWith('.glb'),
            handler: 'CacheFirst',
            options: { cacheName: 'dungeons-arena-modelos', expiration: { maxEntries: 20 } },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/sim/**/*.test.ts', 'tests/net/**/*.test.ts', 'tests/integracao/**/*.test.ts'],
    environment: 'node',
    // Simulações de 10.000 ticks e cargas de rede rodam em paralelo e disputam CPU.
    testTimeout: 60_000,
  },
}));
