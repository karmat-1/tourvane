import { TourvanePlugin } from '@tourvane/vue';

// Registers <TourProvider> and v-tour for the whole app. Universal: v-tour renders nothing on
// the server and registers anchors only in the browser.
export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.use(TourvanePlugin);
  nuxtApp.vueApp.provide('user', 'Ada');
});
