import { z } from "zod";
import { HermesAct, hermesCardView } from "../hermes/index.js";
import { identifier } from "./inputs.js";

const result = z.object({ ok: z.boolean(), message: z.string().nullable() });

// A Hermes card mirrored into Gaffer (ADR 0071). Answer and act call the Hermes CLI from the plugin server; a
// refusal comes back as `{ok: false, message}` in plain Russian, never as a thrown error.
export const hermesContract = {
	hermesGet: {
		input: z.object({ key: identifier }).strict(),
		output: hermesCardView.nullable(),
	},
	// `choices`: decision id (`d1`…) → option index; `text`: the owner's own or edited message, sent as is.
	hermesAnswer: {
		input: z
			.object({
				key: identifier,
				choices: z.record(z.string().min(1), z.number().int().min(0)),
				text: z.string().trim().min(1).max(20_000).nullable(),
			})
			.strict(),
		output: result,
	},
	hermesAct: {
		input: z.object({ key: identifier, act: z.enum(HermesAct) }).strict(),
		output: result,
	},
};

export type HermesCardData = z.infer<typeof hermesCardView>;
