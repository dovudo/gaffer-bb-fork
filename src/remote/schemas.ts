import { z } from "zod";

const absolute = z
	.string()
	.min(1)
	.refine((path) => path.startsWith("/"), "must be an absolute path");

// What the host may run: a node script, a shell command, or a program with arguments (no shell).
export const hostProgram = z.union([
	z.strictObject({ scriptPath: absolute }),
	z.strictObject({ command: z.string().min(1) }),
	z.strictObject({ file: z.string().min(1), args: z.array(z.string()) }),
]);

export const HOST_CALL_LIMIT_MS = 30 * 60_000;
// The script's own deadline stays inside the host call's, so a timeout is reported, not a dropped call.
export const HOST_MARGIN_MS = 30_000;

const tail = z.strictObject({ text: z.string(), truncated: z.boolean() });

export const runInput = z.strictObject({
	program: hostProgram,
	cwd: absolute,
	env: z.record(z.string(), z.string()),
	timeoutMs: z
		.number()
		.int()
		.min(1)
		.max(HOST_CALL_LIMIT_MS - HOST_MARGIN_MS),
	maxBytes: z.number().int().min(1).max(1_000_000),
});

export const runOutput = z.union([
	z.strictObject({
		started: z.literal(true),
		code: z.number().int().nullable(),
		signal: z.string().nullable(),
		timedOut: z.boolean(),
		stdout: tail,
		stderr: tail,
	}),
	z.strictObject({ started: z.literal(false), error: z.string() }),
]);

export const existsInput = z.strictObject({ path: absolute });
export const existsOutput = z.strictObject({ exists: z.boolean() });
export const pingInput = z.strictObject({});
export const pingOutput = z.strictObject({
	platform: z.string(),
	node: z.string(),
	execPath: z.string(),
	home: z.string(),
});

export type HostProgram = z.infer<typeof hostProgram>;
export type HostRunInput = z.input<typeof runInput>;
export type HostRunOutput = z.output<typeof runOutput>;
