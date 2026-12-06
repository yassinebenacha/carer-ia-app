import React from 'react';

export const THEME = {
  colors: {
    primary: 'brand-700',
    secondary: 'brand-600',
    accent: 'cobalt-700',
    success: 'green-700',
    error: 'red-700',
    background: 'bg-surface-page',
    card: 'white',
  },
  text: {
    heading: 'text-ink-950',
    subheading: 'text-ink-700',
    body: 'text-ink-800',
    muted: 'text-ink-500',
  },
  spacing: {
    section: 'py-10 px-4',
    container: 'max-w-7xl mx-auto',
  },
  components: {
    primaryButton: 'pg-button-primary',
    secondaryButton: 'pg-button-secondary',
    card: 'pg-panel p-6',
    input: 'pg-field w-full px-3',
    textarea: 'pg-field w-full p-4',
    uploadArea: 'rounded-panel border border-dashed border-teal-700 bg-teal-50 p-4 text-center',
  },
};

const ThemeProvider = ({ children }) => (
  <div className="min-h-screen bg-surface-page">{children}</div>
);

export default ThemeProvider;
