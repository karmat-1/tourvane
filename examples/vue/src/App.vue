<script setup lang="ts">
import { ChartBar, Sparkles } from '@lucide/vue';
import { TourProvider, useCreateTour, useTour, type VueTourStep } from '@tourvane/vue';
import Greeting from './Greeting.vue';

const steps: VueTourStep[] = [
  {
    id: 'stats',
    target: { anchor: 'stats' },
    indicator: { type: 'number' },
    content: {
      category: 'Overview',
      icon: ChartBar,
      title: 'Your numbers',
      description: 'Revenue updates every hour.',
      body: Greeting,
    },
  },
  {
    id: 'create',
    target: '[data-tour="create"]',
    content: {
      title: 'Create things',
      pages: [
        { title: 'Projects', description: 'Group work into projects.', body: { slot: 'projects' } },
        { title: 'Invites', description: 'Bring your team along.' },
      ],
    },
  },
  {
    id: 'done',
    content: { icon: Sparkles, title: 'All set', description: 'That is the whole tour.' },
  },
];

const tour = useCreateTour({ id: 'vue-example', steps });
const { state, start } = useTour(tour);
</script>

<template>
  <TourProvider :tour="tour">
    <main :data-tour-status="state.status">
      <h1>Acme dashboard</h1>
      <button id="start-tour" type="button" @click="start({ resume: false })">Start tour</button>
      <section v-tour="'stats'" class="box">Revenue $48,210</section>
      <button type="button" data-tour="create" class="box">Create project</button>
      <p>Tour status: {{ state.status }}</p>
    </main>

    <!-- Slot content for the "projects" page: receives { tour, step, pageIndex }. -->
    <template #projects="{ pageIndex }">
      <p class="custom-note">Slot content on page {{ pageIndex + 1 }}</p>
    </template>
  </TourProvider>
</template>
