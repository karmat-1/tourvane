import type { TourStep } from '@tourvane/core';
import { ChartBar, Settings } from 'lucide';

const openMoreMenu = (): void => {
  const button = document.getElementById('more-button');
  const panel = document.getElementById('more-menu');
  if (!button || !panel) return;
  // Simulates a menu that renders a moment after it is opened.
  setTimeout(() => {
    panel.hidden = false;
    button.setAttribute('aria-expanded', 'true');
  }, 300);
};

const closeMoreMenu = (): void => {
  document.getElementById('more-menu')?.setAttribute('hidden', '');
  document.getElementById('more-button')?.setAttribute('aria-expanded', 'false');
};

export const tours: Record<string, TourStep[]> = {
  full: [
    {
      id: 'welcome',
      content: {
        icon: 'sparkle',
        category: 'Welcome',
        title: 'Welcome to Northwind',
        description:
          'A two minute tour of the places you will use every day. You can leave at any time with Escape.',
      },
    },
    {
      id: 'analytics',
      target: '[data-tour="analytics"]',
      placement: 'bottom',
      indicator: { type: 'number' },
      content: {
        icon: { nodes: ChartBar },
        category: 'Analytics',
        title: 'Analytics overview',
        description: 'Monitor your key performance indicators at a glance.',
      },
    },
    {
      id: 'settings',
      target: '[data-tour="settings"]',
      placement: 'right',
      indicator: { type: 'icon', icon: { nodes: Settings } },
      content: {
        title: 'Workspace settings',
        icon: 'sliders',
        pages: [
          {
            id: 'general',
            title: 'General',
            description: 'Manage workspace preferences such as name, language and time zone.',
          },
          {
            id: 'members',
            title: 'Members',
            icon: 'users',
            description: 'Invite teammates and decide who can manage billing.',
          },
          {
            id: 'notifications',
            title: 'Notifications',
            icon: 'bell',
            description: 'Choose which updates arrive by email or in the app.',
          },
        ],
      },
    },
    {
      id: 'notifications',
      target: '[data-tour="notifications"]',
      placement: 'bottom-end',
      indicator: { type: 'dot', animation: 'ripple' },
      content: {
        title: 'Stay in the loop',
        description: 'Mentions, approvals and failed payments show up here first.',
      },
    },
    {
      id: 'export',
      target: '[data-tour="export"]',
      placement: 'left',
      beforeEnter: openMoreMenu,
      afterLeave: closeMoreMenu,
      allowTargetInteraction: true,
      content: {
        title: 'Export your data',
        description:
          'This menu opened by itself: steps can prepare the page before they are shown.',
      },
    },
    {
      id: 'activity',
      target: '[data-tour="activity-item"]',
      placement: 'top',
      content: {
        title: 'Failed payments',
        description: 'This entry lives inside a scrolling list. Tourvane scrolls it into view.',
      },
    },
    {
      id: 'billing',
      target: '[data-tour="billing"]',
      placement: 'top',
      content: {
        icon: 'checkCircle',
        title: 'Billing',
        description: 'Last stop: invoices and payment methods, far below the fold.',
        actions: [
          {
            label: 'Open billing',
            variant: 'secondary',
            onClick: () => console.info('billing opened'),
          },
        ],
      },
    },
  ],
  indicators: [
    {
      id: 'i-search',
      target: '[data-tour="search"]',
      indicator: { type: 'number', value: 1, label: 'Search everything' },
    },
    {
      id: 'i-dashboard',
      target: '[data-tour="dashboard"]',
      indicator: { type: 'number', value: 2, shape: 'rounded' },
      content: { title: 'Dashboard', description: 'Your home base.' },
    },
    {
      id: 'i-reports',
      target: '[data-tour="reports"]',
      indicator: { type: 'icon', icon: 'chart', size: 'lg' },
      content: { title: 'Reports', description: 'Deeper performance insights.' },
    },
    {
      id: 'i-chart',
      target: '[data-tour="chart"]',
      indicator: { type: 'dot', placement: 'top-start' },
      content: { title: 'Traffic', description: 'Visits per day this week.' },
    },
  ],
  single: [
    {
      id: 's-analytics',
      target: '[data-tour="analytics"]',
      content: {
        icon: 'chart',
        category: 'Analytics',
        title: 'Analytics overview',
        description: 'Monitor your key performance indicators.',
      },
    },
    {
      id: 's-chart',
      target: '[data-tour="chart"]',
      placement: 'right',
      content: { title: 'Weekly traffic', description: 'Hover a bar to see daily visits.' },
    },
  ],
  multi: [
    {
      id: 'm-settings',
      target: '[data-tour="settings"]',
      placement: 'right',
      content: {
        title: 'Workspace settings',
        category: 'Settings',
        pages: [
          { title: 'General', description: 'Manage workspace preferences.' },
          { title: 'Members', description: 'Manage workspace access.' },
          { title: 'Notifications', description: 'Configure update preferences.' },
        ],
      },
    },
    {
      id: 'm-billing',
      target: '[data-tour="billing"]',
      content: { title: 'Billing', description: 'Invoices live here.' },
    },
  ],
};
