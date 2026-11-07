import { vi } from "vitest";
import { noopPorts, type Ports } from "../../src/effects/index.js";
import { defaultSettings, type Settings } from "../../src/settings/index.js";
import { fakeGit } from "./git.js";
import { fakeScripts } from "./scripts.js";

export const fakeSettings: Settings = {
	...defaultSettings,
	worktreeRoot: "/wt",
	repoPath: "/fallback",
	presetName: "haiku-demo",
	verify: [{ name: "tests", run: "npm test" }],
};

export const fakePorts = (overrides: Partial<Ports> = {}): Ports => ({
	...noopPorts,
	comment: vi.fn(),
	git: fakeGit(),
	scripts: fakeScripts().scripts,
	settings: () => fakeSettings,
	projects: {
		locate: async () => ({ key: "ABC-1", prefix: "ABC", repoPath: "/repo" }),
	},
	...overrides,
});
