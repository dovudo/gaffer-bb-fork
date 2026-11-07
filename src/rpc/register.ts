import type { BbPluginApi } from "@get-bb/plugin-sdk";
import type { z } from "zod";
import { getRuntime, isReady } from "../core/index.js";
import {
	type CallResult,
	callEffect,
	type Engine,
	readState,
} from "../engine/index.js";
import type { EngineStatusOutput, PingOutput } from "./contract.js";
import { rpcContract } from "./contract.js";
import { flowHandlers } from "./register-flow.js";
import { version } from "./version.js";

const STARTING = "Gaffer engine is starting";

const refusal = (error: unknown): CallResult => ({
	ok: false,
	reason: `Gaffer: ${error instanceof Error ? error.message : String(error)}`,
});

export const registerRpc = (bb: BbPluginApi, engineOf: () => Engine | null) => {
	bb.rpc.register(rpcContract, {
		ping: (): z.infer<typeof PingOutput> => ({ ok: true, version }),
		engineStatus: (): z.infer<typeof EngineStatusOutput> => ({
			ready: isReady(),
			message: getRuntime().message,
		}),
		engineStates: async (input) => {
			const engine = engineOf();

			if (!engine) {
				return { states: [] };
			}

			return {
				states: await Promise.all(
					input.taskIds.map((taskId) => readState(engine, taskId)),
				),
			};
		},
		engineCall: async (input) => {
			const engine = engineOf();

			if (!engine) {
				return { ok: false, reason: STARTING };
			}

			return callEffect(
				engine,
				input.taskId,
				input.effect,
				input.expectedCounter,
			).catch(refusal);
		},
		...flowHandlers(engineOf),
	});
};
