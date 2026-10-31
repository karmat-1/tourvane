export const snippets: Record<string, string> = {
  vanilla: `import { createTour } from '@tourvane/core';
import '@tourvane/core/styles.css';

const tour = createTour({
  id: 'onboarding',
  steps: [
    {
      id: 'analytics',
      target: '[data-tour="analytics"]',
      indicator: { type: 'number' },
      content: { title: 'Analytics overview' },
    },
    {
      id: 'settings',
      target: '#settings',
      content: {
        title: 'Workspace settings',
        pages: [
          { title: 'General' },
          { title: 'Members' },
        ],
      },
    },
  ],
});

tour.start();`,
  react: `import { TourProvider, useCreateTour, useTour } from '@tourvane/react';
import '@tourvane/core/styles.css';

export function App() {
  // One instance per component, StrictMode and SSR safe.
  const tour = useCreateTour({ id: 'onboarding', steps });
  return (
    <TourProvider tour={tour}>
      <Dashboard />
    </TourProvider>
  );
}

function Dashboard() {
  const { state, start } = useTour();
  return (
    <button onClick={() => start()}>
      Take the tour ({state.status})
    </button>
  );
}`,
  vue: `<script setup lang="ts">
import { TourProvider, useCreateTour, useTour } from '@tourvane/vue';
import '@tourvane/core/styles.css';

const tour = useCreateTour({ id: 'onboarding', steps });
const { state, start } = useTour(tour);
</script>

<template>
  <TourProvider :tour="tour">
    <section v-tour="'analytics'">…</section>
    <button @click="start()">
      Take the tour ({{ state.status }})
    </button>
  </TourProvider>
</template>`,
};

const KEYWORDS =
  /\b(import|from|export|function|const|return|default|lang|setup|type|interface|new|await|async)\b/g;

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * A deliberately tiny highlighter for the snippets above (trusted, static strings). Tokens are
 * found on the raw text first, then each piece is escaped, so no snippet text is ever parsed as
 * markup.
 */
export function highlight(code: string): string {
  const pattern =
    /(\/\/[^\n]*)|('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")|(<\/?[A-Za-z][\w-]*)|(\b\d+\b)|(\b[a-zA-Z_]\w*(?=\())/g;
  let out = '';
  let last = 0;
  for (const match of code.matchAll(pattern)) {
    const index = match.index ?? 0;
    out += keywords(code.slice(last, index));
    const [text, comment, string, tag, number, fn] = match;
    const cls = comment ? 'com' : string ? 'str' : tag ? 'tag' : number ? 'num' : fn ? 'fn' : '';
    out += `<span class="tok-${cls}">${escape(text)}</span>`;
    last = index + text.length;
  }
  return out + keywords(code.slice(last));
}

function keywords(text: string): string {
  return escape(text).replace(KEYWORDS, '<span class="tok-key">$1</span>');
}
