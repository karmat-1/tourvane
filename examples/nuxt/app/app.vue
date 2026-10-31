<script setup lang="ts">
import { TourProvider, useCreateTour, useTour, type VueTourStep } from '@tourvane/vue';
import Greeting from './components/Greeting.vue';

// Created once in app.vue, so the tour survives page navigation and can span routes.
// During server rendering the tour exists but stays idle; nothing touches the DOM.
const router = useRouter();
const go = (path: string) => async () => {
  if (router.currentRoute.value.path !== path) await router.push(path);
};

const steps: VueTourStep[] = [
  {
    id: 'stats',
    target: { anchor: 'stats' },
    beforeEnter: go('/'),
    indicator: { type: 'number' },
    content: {
      category: 'Overview',
      title: 'Your numbers',
      description: 'Revenue updates every hour.',
      body: Greeting,
    },
  },
  {
    id: 'create',
    target: '[data-tour="create"]',
    beforeEnter: go('/'),
    content: {
      title: 'Create things',
      pages: [
        { title: 'Projects', description: 'Group work into projects.' },
        { title: 'Invites', description: 'Bring your team along.' },
      ],
    },
  },
  {
    id: 'settings',
    target: '[data-tour="settings-form"]',
    beforeEnter: go('/settings'),
    content: {
      title: 'Settings live here',
      description: 'Change your plan and profile on this page.',
    },
  },
];

const tour = useCreateTour({ id: 'nuxt-tour', steps, missingTarget: { timeout: 5000 } });
const { state, start } = useTour(tour);
</script>

<template>
  <TourProvider :tour="tour">
    <nav :data-tour-status="state.status">
      <NuxtLink to="/">Home</NuxtLink>
      <NuxtLink to="/settings">Settings</NuxtLink>
      <button id="start-tour" type="button" @click="start({ resume: false })">Start tour</button>
    </nav>
    <NuxtPage />
  </TourProvider>
</template>
