import { createTestBoard } from "./board.js";

// createTestBoard plus a project linked to bb project `bb-project-1` whose settings name preset `haiku-demo`.
export const draftBoard = () => {
	const test = createTestBoard();
	const linked = test.store.createProject({
		prefix: "SET",
		name: "Setup",
		bbProjectId: "bb-project-1",
	});
	test.store.savePreset({
		name: "haiku-demo",
		providerId: "claude",
		modelId: "haiku",
		reasoningLevel: "low",
		permissionMode: "auto",
		environmentKind: "project-default",
		instructions: "",
	});
	test.store.updateSettings(linked.id, { presetName: "haiku-demo" });

	return { ...test, linked };
};
