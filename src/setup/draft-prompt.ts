import { z } from "zod";
import { BlockKind, paramsSchemaOf } from "../blocks/index.js";
import { flowSpec, KANBAN_SPEC } from "../spec/index.js";

// Custom effects run code, so only a person adds them (ADR 0033): the prompt never offers one.
const withoutCustom = ({ jsonSchema }: { jsonSchema: { enum?: unknown } }) => {
	if (Array.isArray(jsonSchema.enum)) {
		jsonSchema.enum = jsonSchema.enum.filter(
			(kind) => kind !== BlockKind.Custom,
		);
	}
};

const schemaText = (schema: z.ZodType) =>
	JSON.stringify(
		z.toJSONSchema(schema, {
			io: "input",
			unrepresentable: "any",
			override: withoutCustom,
		}),
	);

const blockLines = () =>
	Object.values(BlockKind)
		.filter((kind) => kind !== BlockKind.Custom)
		.map((kind) => `- ${kind}: params ${schemaText(paramsSchemaOf(kind))}`);

// The role, the description, the flow spec JSON schema and each BlockKind's params schema, the
// KANBAN_SPEC example, and the rules: run in <path>, change no files, end with one fenced json block.
export const draftPrompt = (description: string, path: string): string =>
	[
		"You design a Gaffer flow spec: the stages, effects and board columns of a task board.",
		"",
		"The flow the user wants:",
		description,
		"",
		"The flow spec JSON schema:",
		schemaText(flowSpec),
		"",
		"Each effect references one building block; its params must match that block's schema:",
		...blockLines(),
		"",
		"An example, the built-in kanban flow:",
		JSON.stringify(KANBAN_SPEC, null, 2),
		"",
		"Rules:",
		`- You run in ${path}; read the project if it helps, but do not change, create or delete any file.`,
		"- Never use the custom block; custom effects are added only by a person.",
		"- End your reply with exactly one ```json fenced block holding the whole flow spec.",
	].join("\n");
