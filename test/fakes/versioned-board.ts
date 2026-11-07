import type { BoardPorts } from "../../src/board/types.js";
import { fakeThreads } from "../../src/threads/index.js";
import { fakeGit } from "./git.js";
import { fakeSourcePath } from "./source-path.js";
import type { VersionedEngine } from "./types.js";

// Board ports over a versioned engine; `state.up` false models the engine still starting.
export const versionedBoard = (versioned: VersionedEngine) => {
	const state = { up: true };
	const changes = { count: 0 };
	const settles = { count: 0 };
	const warnings: string[] = [];
	const threads = fakeThreads();
	const source = fakeSourcePath();
	const ports: BoardPorts = {
		store: versioned.store,
		engine: () => (state.up ? versioned.engine : null),
		threads: threads.threads,
		git: fakeGit(),
		changed: () => {
			changes.count += 1;
		},
		settled: () => {
			settles.count += 1;
		},
		sleep: async () => {},
		warn: (message) => warnings.push(message),
		sourcePath: source.sourcePath,
	};

	return { ports, state, changes, settles, warnings, threads, source };
};
