import { isAbsolute } from "node:path";
import { z } from "zod";

const text = z.string().min(1);
const absolutePath = text.refine(isAbsolute, "must be an absolute path");
const attempts = z.number().int().min(1).max(20);

export const verifyCommand = z.strictObject({ name: text, run: text });

const verifyList = z
	.array(verifyCommand)
	.refine(
		(commands) =>
			new Set(commands.map((command) => command.name)).size === commands.length,
		"verify names must be unique",
	);

// No refinement on the object itself, so `.partial()` stays allowed.
export const settingsSchema = z.strictObject({
	base: text,
	verify: verifyList,
	install: text.nullable(),
	maxAttempts: attempts,
	pushAttempts: attempts,
	worktreeRoot: absolutePath,
	repoPath: absolutePath.nullable(),
	// The bb host the project's repository, worktrees, checks and agents live on; null is this machine.
	machineId: text
		.regex(/^[A-Za-z0-9_-]+$/, "must be a bb host id such as host_abc123")
		.nullable(),
	presetName: text.nullable(),
	investigateModel: text,
	// Tokens one task may use across its Gaffer-launched threads (builder, reviewer, investigate); null is off.
	tokenBudget: z.number().int().min(1).nullable(),
});

// The fields a user sets; `null` clears a nullable field.
export const settingsPatch = settingsSchema.partial().strict();
