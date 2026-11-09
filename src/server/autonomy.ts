import type { BbPluginApi } from "@get-bb/plugin-sdk";
import { autonomyConfiguration } from "../autonomy/index.js";

// The autonomy rules reach a builder thread's instructions when bb starts its session (ADR 0045); the
// thread carries the plugin metadata Gaffer seeded at spawn.
export const registerAutonomy = (
	agents: Pick<BbPluginApi["agents"], "configure">,
) => {
	agents.configure((context) => autonomyConfiguration(context.pluginMetadata));
};
