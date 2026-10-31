<script setup lang="ts">
import { inject, ref } from 'vue';

// Teleported into the tour card yet still inside the Nuxt app: inject, routing and state work.
const user = inject('user', 'guest');
const route = useRoute();
const likes = ref(0);
</script>

<template>
  <p class="custom-note">
    Rendered by Vue for {{ user }} on {{ route.path }}.
    <button type="button" @click="likes++">Helpful ({{ likes }})</button>
  </p>
</template>
