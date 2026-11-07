import { z } from "zod";
import { BlockKind } from "./types.js";

// A reference as JSON; its params are validated against the block's own schema later.
export const blockRef = z.strictObject({
	block: z.enum(BlockKind),
	params: z.record(z.string(), z.unknown()),
});

// Effect name to block reference, validated as a whole by the flow spec.
export const composition = z.record(z.string().min(1), blockRef);

// Effect name to anything, so effectsOf can report the first bad entry by name.
export const entries = z.record(z.string().min(1), z.unknown());
