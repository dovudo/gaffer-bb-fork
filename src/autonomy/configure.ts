import type { PluginAgentConfiguration } from "@get-bb/plugin-sdk";
import { autonomyRules, BUILDER_ROLE, isTaskKey } from "../prompt/index.js";
import { Autonomy } from "../settings/index.js";

// bb.agents.configure's answer for a thread (ADR 0042): the autonomy rules for a builder thread that
// Gaffer spawned with the metadata of spawnAgent; nothing for every other thread (reference, reviewer,
// investigator, a person's own). The metadata is data any client can write, so only a task key in the
// exact shape and the two known values are used.
export const autonomyConfiguration = (metadata: {
	readonly [key: string]: unknown;
}): PluginAgentConfiguration => {
	const { role, autonomy, taskKey } = metadata;

	return role === BUILDER_ROLE &&
		autonomy === Autonomy.Strict &&
		isTaskKey(taskKey)
		? { tools: [], skills: [], instructions: autonomyRules(taskKey) }
		: { tools: [], skills: [] };
};
