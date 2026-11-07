import { z } from "zod";
import { effectName } from "../spec/index.js";
import { identifier } from "./inputs.js";
import { versionField } from "./schema-row.js";

// A spec action by name; `comment` is the change request a NeedsComment action needs (ADR 0025).
export const runActionInput = z
	.object({
		key: identifier,
		version: versionField,
		effect: effectName,
		comment: z.string().trim().min(1).max(20000).optional(),
	})
	.strict();
