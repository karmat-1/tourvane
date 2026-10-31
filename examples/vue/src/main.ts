import '@tourvane/core/styles.css';
import { TourvanePlugin } from '@tourvane/vue';
import { createApp } from 'vue';
import App from './App.vue';
import './style.css';

createApp(App).use(TourvanePlugin).provide('user', 'Ada').mount('#app');
