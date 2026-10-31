export default defineNuxtConfig({
  compatibilityDate: '2026-10-01',
  devtools: { enabled: false },
  css: ['@tourvane/core/styles.css', '~/assets/main.css'],
  app: { head: { title: 'Tourvane with Nuxt' } },
});
