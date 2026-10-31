<script setup lang="ts">
import { TourProvider, useCreateTour } from '@tourvane/vue';

// Server data, to exercise server rendering plus hydration on this page.
const { data: name } = await useAsyncData('name', async () => 'Ada');

// A page level tour: destroyed with the page, so navigating away removes its card.
const tips = useCreateTour({
  id: 'settings-tips',
  steps: [
    {
      id: 'tip',
      target: '[data-tour="settings-form"]',
      content: { title: 'Tip', description: 'Changes save automatically.' },
    },
  ],
  overlay: { clickThrough: true },
});
</script>

<template>
  <TourProvider :tour="tips">
    <main>
      <h1>Settings</h1>
      <form data-tour="settings-form" class="box">
        <label>Display name <input name="name" :value="name" /></label>
      </form>
      <button id="show-tips" type="button" @click="tips.start()">Show tips</button>
    </main>
  </TourProvider>
</template>
