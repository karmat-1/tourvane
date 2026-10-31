<script setup lang="ts">
import { inject, ref } from 'vue';

// Teleported into the tour card, yet still part of the app: inject and reactivity work.
const user = inject('user', 'guest');
const likes = ref(0);
</script>

<template>
  <p class="custom-note">
    Rendered by Vue for {{ user }}.
    <button type="button" @click="likes++">Helpful ({{ likes }})</button>
  </p>
</template>
