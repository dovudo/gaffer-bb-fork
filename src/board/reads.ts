import { layoutFor } from "./active-spec.js";
import { activityOf } from "./activity.js";
import { attentionOf } from "./attention.js";
import { boardRows } from "./board-rows.js";
import { detailByKey } from "./detail.js";
import type { KeyInput, TrackerInput } from "./input-types.js";
import { stepsOf } from "./steps.js";
import type { BoardPorts } from "./types.js";

export const readHandlers = (ports: BoardPorts) => ({
	projects: () =>
		ports.store.listProjects().map((project) => ({
			id: project.id,
			prefix: project.prefix,
			projectId: project.bbProjectId ?? project.id,
			projectName: project.name,
		})),
	board: (input: TrackerInput) => boardRows(ports, input.trackerId),
	layout: (input: TrackerInput) => layoutFor(ports, input.trackerId),
	task: (input: KeyInput) => detailByKey(ports, input.key),
	activity: (input: TrackerInput) => activityOf(ports, input.trackerId),
	attention: () => attentionOf(ports),
	steps: (input: KeyInput) => stepsOf(ports, input.key),
});
