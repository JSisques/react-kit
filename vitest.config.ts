import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'browser',
          environment: 'happy-dom',
          include: ['src/**/*.spec.{ts,tsx}', 'tests/**/*.spec.{ts,tsx}'],
          exclude: ['tests/react-native/**'],
        },
      },
      {
        // The packages resolve as in Metro, which does not use the `node` condition.
        ssr: { resolve: { conditions: ['react-native', 'module', 'default'] } },
        test: {
          name: 'react-native',
          environment: 'node',
          include: ['tests/react-native/**/*.spec.{ts,tsx}'],
          setupFiles: ['tests/react-native/setup.js'],
          server: { deps: { inline: [/@jsisques\/ddd-kit/, /uuid/] } },
        },
      },
    ],
  },
});
