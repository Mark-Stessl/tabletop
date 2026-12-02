import { defineConfig } from 'vitest/config';

// The random full-game (fuzz) tests are CPU-heavy; CI runners are slower than dev machines.
export default defineConfig({
  test: { testTimeout: 60_000 },
});
