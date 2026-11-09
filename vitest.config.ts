import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		// Unit tests sit next to their code in src/; integration tests (several modules) in test/integration/.
		include: [
			"src/**/*.test.ts",
			"test/integration/**/*.integration.test.ts",
			"test/sim/**/*.sim.test.ts",
		],
		// Empty skeleton: no tests yet.
		passWithNoTests: true,
		// A spy left by a failed assertion must not leak into the next test.
		restoreMocks: true,
	},
});
