import { defineRpcContract } from "@get-bb/plugin-sdk";
import { z } from "zod";
import { flowContract } from "./contract-flow.js";
import { EngineCallOutput, EngineStateOutput } from "./engine-state.js";

export const PingOutput = z.object({
	ok: z.literal(true),
	version: z.string(),
});

export const EngineStatusOutput = z.object({
	ready: z.boolean(),
	message: z.string().nullable(),
});

export const rpcContract = defineRpcContract({
	ping: {
		input: z.null(),
		output: PingOutput,
	},
	engineStatus: {
		input: z.null(),
		output: EngineStatusOutput,
	},
	engineStates: {
		input: z.object({ taskIds: z.array(z.string()).max(1000) }),
		output: z.object({ states: z.array(EngineStateOutput) }),
	},
	engineCall: {
		input: z.object({
			taskId: z.string(),
			effect: z.string(),
			expectedCounter: z.number().int().nonnegative(),
		}),
		output: EngineCallOutput,
	},
	...flowContract,
});
