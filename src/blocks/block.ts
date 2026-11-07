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
	create: (ports, params) => factory(ports, schema.parse(params)),
});
