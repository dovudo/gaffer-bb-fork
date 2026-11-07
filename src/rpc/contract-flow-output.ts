import { z } from "zod";

const Outcome = {
	migrated: z.array(z.string()),
	displaced: z.array(z.string()),
	draining: z.array(z.string()),
	unfinished: z.array(z.string()),
};

const Refused = z.object({ ok: z.literal(false), issues: z.array(z.string()) });

export const FlowVersionsOutput = z.union([
	z.object({
		ok: z.literal(true),
		// `spec` is the stored JSON, parsed: what a task pinned to that version runs; null when the text is
		// not JSON. `issue` is readVersion's reason for an unreadable version, else null. `pins` give each
		// task's key (as in apply and migrate results) and its flow_versions id, or null for built-in.
		versions: z.array(
			z.object({
				id: z.number(),
				version: z.number(),
				spec: z.unknown(),
				issue: z.string().nullable(),
				createdAt: z.string(),
			}),
		),
		pins: z.array(
			z.object({
				taskId: z.string(),
				key: z.string(),
				flowVersionId: z.number().nullable(),
			}),
		),
	}),
	Refused,
]);

export const ApplyFlowOutput = z.union([
	z.object({
		ok: z.literal(true),
		version: z.number(),
		warnings: z.array(z.string()),
		...Outcome,
	}),
	Refused,
]);

export const MigrateFlowOutput = z.union([
	z.object({ ok: z.literal(true), version: z.number().nullable(), ...Outcome }),
	Refused,
]);
