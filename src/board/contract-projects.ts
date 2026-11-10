import { z } from "zod";
import { identifier } from "./inputs.js";

const bbProject = z.object({
	id: z.string(),
	name: z.string(),
	sourcePath: z.string().nullable(),
	hostId: z.string().nullable(),
	hostName: z.string().nullable(),
});
const changed = z.object({ changed: z.boolean() });

// Managing the projects themselves (ADR 0058). `tracker` is the project id or its prefix.
export const projectsContract = {
	bbProjects: { input: z.object({}).strict(), output: z.array(bbProject) },
	projectCreate: {
		input: z
			.object({
				name: z.string().max(200),
				prefix: z.string().max(20).optional(),
				bbProjectId: identifier,
			})
			.strict(),
		output: z.object({ id: z.string(), prefix: z.string(), name: z.string() }),
	},
	projectArchive: {
		input: z
			.object({
				tracker: identifier,
				archived: z.boolean(),
				force: z.boolean().optional(),
			})
			.strict(),
		output: changed,
	},
	projectRename: {
		input: z
			.object({ tracker: identifier, name: z.string().max(200) })
			.strict(),
		output: changed.extend({ name: z.string() }),
	},
	projectDelete: {
		input: z.object({ tracker: identifier }).strict(),
		output: z.object({ deleted: z.string() }),
	},
};
