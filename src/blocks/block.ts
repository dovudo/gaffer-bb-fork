import type { Effect } from "gaffer";
import type { z } from "zod";
import type { Ports } from "../effects/index.js";
import type { BoardData } from "../flow/index.js";
import type { Block } from "./types.js";

// Ties a params schema to its factory; `create` throws the ZodError of bad params.
export const block = <Params = unknown>(
	schema: z.ZodType<Params>,
	factory: (ports: Ports, params: Params) => Effect<BoardData>,
): Block<Params> => ({
	schema,
	create: (ports, params) => routed(ports, schema.parse(params), factory),
});

// Builds the effect per launch with the ports of the task's machine, so every block runs where the
// task's project lives (see src/remote/route.ts). Static fields (retries, limit, group) come from
// the effect built with the plugin's ports.
const routed = <Params>(
	ports: Ports,
	params: Params,
	factory: (ports: Ports, params: Params) => Effect<BoardData>,
): Effect<BoardData> => {
	const effect = factory(ports, params);
	const { route } = ports;

	if (!route) {
		return effect;
	}

	return {
		...effect,
		run: (context) =>
			factory(route(context.task.data.taskId), params).run(context),
	};
};
