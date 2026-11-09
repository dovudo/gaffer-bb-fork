import type { BbPluginApi } from "@get-bb/plugin-sdk";
import { agentConfiguration } from "./agent-config.js";

// The plugin's one agent configuration (bb allows one per plugin): the autonomy rules reach a builder
// thread's instructions when bb starts its session (ADR 0045), the planner gets its plan tool (ADR 0046).
// Each thread carries the plugin metadata Gaffer seeded at spawn.
export const registerAutonomy = (
	agents: Pick<BbPluginApi["agents"], "configure">,
) => {
	agents.configure((context) => agentConfiguration(context.pluginMetadata));
};
