import type { Context } from "gaffer";
import type { BoardData } from "../../src/flow/index.js";
import { openStore } from "../../src/store/test-db.js";
import { fakeThreads } from "../../src/threads/index.js";
import { fakeContext } from "./context.js";
import { fakeGit } from "./git.js";
import { fakePorts } from "./ports.js";

// Real in-memory store, fake threads, recorded comments, and a board task with a preset and a linked project.
export const fakeAgentPorts = () => {
	const store = openStore();
	const fake = fakeThreads();
	const comments: string[] = [];
	const project = store.createProject({
		prefix: "ABC",
		name: "Demo",
		bbProjectId: "bb-project-1",
	});
	const task = store.createTask({ projectId: project.id, title: "Add sum" });

	store.savePreset({
		name: "haiku-demo",
		providerId: "claude",
		modelId: "haiku",
		reasoningLevel: "low",
		permissionMode: "auto",
		environmentKind: "project-default",
		instructions: "",
	});

	const git = fakeGit();
	const ports = fakePorts({
		agents: fake.threads,
		store,
		git,
		comment: (_taskId, body) => comments.push(body),
	});

	return { ports, store, task, project, comments, git, ...fake };
};

// A context whose steps keep their JSON result by name, as the core replays a rerun effect.
export const replayContext = (data: BoardData): Context<BoardData> => {
	const base = fakeContext(data);
	const results = new Map<string, string>();

	return {
		...base,
		step: async (name, work) => {
			const kept = results.get(name);

			if (kept !== undefined) {
				return JSON.parse(kept);
			}

			const value = await base.step(name, work);
			results.set(name, JSON.stringify(value));

			return value;
		},
	};
};
