import { createContext, useContext } from 'react';

// Lets a screen send you to another tab (for example "See swap ideas" from Reflection)
export const TabsContext = createContext({ goTo: () => {} });
export const useTabs = () => useContext(TabsContext);

// Today (home), then the five required sections, in tab order
export const TABS = [
  {
    key: 'home',
    short: 'Today',
    title: 'Today',
    desc: 'Your day at a glance.',
    icon: 'sunny',
  },
  {
    key: 'screen-time',
    short: 'Screen',
    title: 'Screen Time',
    desc: 'Your day next to your plan, no judgment.',
    icon: 'time',
  },
  {
    key: 'goals',
    short: 'Goals',
    title: 'Goals',
    desc: 'Flexible goals, and a stack that grows with you.',
    icon: 'flag',
  },
  {
    key: 'nudges',
    short: 'Nudges',
    title: 'Reminders & Nudges',
    desc: 'Kind check-ins, not guilt trips.',
    icon: 'notifications',
  },
  {
    key: 'focus',
    short: 'Focus',
    title: 'Focus Mode',
    desc: 'Give one thing your full attention.',
    icon: 'timer',
  },
  {
    key: 'reflection',
    short: 'Reflect',
    title: 'Reflection & Insights',
    desc: "How you're really doing, and what helps.",
    icon: 'heart',
  },
];
