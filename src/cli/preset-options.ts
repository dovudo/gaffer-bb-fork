import type {
	PluginCliEnumOption,
	PluginCliStringOption,
} from "@get-bb/plugin-sdk";

const REASONING = [
	"none",
	"low",
	"medium",
	"high",
	"xhigh",
	"ultracode",
	"max",
	"ultra",
];
const PERMISSIONS = ["accept-edits", "auto", "full"];

const text = (placeholder: string, description: string) =>
	({
		type: "string",
		placeholder,
		description,
	}) satisfies PluginCliStringOption;

export const presetFields = {
	provider: text("id", "Provider id such as codex or claude-code"),
	model: text("id", "Model id as the provider spells it"),
	reasoning: {
		type: "enum",
		values: REASONING,
		description: "Reasoning level the provider supports",
	} satisfies PluginCliEnumOption,
	permission: {
		type: "enum",
		values: PERMISSIONS,
		description: "Permission mode of the agent thread",
	} satisfies PluginCliEnumOption,
	environment: text("kind", "Where the thread runs; default worktree"),
	"base-branch": text("branch", "Branch new worktrees start from"),
	machine: text("id", "Enrolled machine that hosts the worktree"),
	instructions: text(
		"text",
		"Extra instructions prepended to every task prompt",
	),
};

// The preset input from the options that were given.
export const presetInput = (
	name: string,
	options: Record<keyof typeof presetFields, string | undefined>,
) => ({
	name,
	providerId: options.provider,
	modelId: options.model,
	reasoningLevel: options.reasoning,
	permissionMode: options.permission,
	environmentKind: options.environment,
	baseBranch: options["base-branch"],
	machineId: options.machine,
	instructions: options.instructions,
});
