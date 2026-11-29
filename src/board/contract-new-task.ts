import { z } from "zod";
import { identifier } from "./inputs.js";

const presetChoice = z.strictObject({ name: z.string(), label: z.string() });

// What the New task window offers for one project (ADR 0092): the presets, the project's own, and the machines.
export const newTaskOptions = z.strictObject({
	projectPreset: presetChoice.nullable(),
	presets: z.array(presetChoice),
	machines: z.array(
		z.strictObject({
			id: z.string().nullable(),
			name: z.string(),
			project: z.boolean(),
			disabled: z.string().nullable(),
		}),
	),
});

export type NewTaskOptions = z.infer<typeof newTaskOptions>;

export const newTaskContract = {
	newTaskOptions: {
		input: z.object({ tracker: identifier }).strict(),
		output: newTaskOptions,
	},
};
