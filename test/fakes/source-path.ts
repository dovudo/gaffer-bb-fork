import type { SetupPorts } from "../../src/setup/index.js";

// A SetupPorts.sourcePath (BoardPorts' too) that records its calls and answers path.value (default `/repo/demo`).
export type FakeSourcePath = {
	sourcePath: SetupPorts["sourcePath"];
	calls: { count: number };
	path: { value: string | null };
};

export const fakeSourcePath = (): FakeSourcePath => {
	const calls = { count: 0 };
	const path: { value: string | null } = { value: "/repo/demo" };

	return {
		sourcePath: async () => {
			calls.count += 1;

			return path.value;
		},
		calls,
		path,
	};
};
