import type { Project } from "../store/index.js";
import { derivePrefixOf, PREFIX_PATTERN } from "./prefix.js";
import {
	type ManageDeps,
	ManageRefusal,
	type Refused,
	refuse,
} from "./types.js";

export type NewProject = {
	name: string;
	prefix?: string | undefined;
	bbProjectId: string | null;
};

export type ProjectCreated = { ok: true; project: Project } | Refused;

// The prefix a new project gets: the given one, else derived from the name, upper-cased and checked.
export const prefixFor = (
	name: string,
	given: string | undefined,
): { ok: true; prefix: string } | Refused => {
	const prefix = (given ?? derivePrefixOf(name))?.toUpperCase();

	if (prefix === undefined) {
		return refuse(
			ManageRefusal.BadPrefix,
			"cannot derive a prefix from the name; pass a prefix",
		);
	}

	return PREFIX_PATTERN.test(prefix)
		? { ok: true, prefix }
		: refuse(
				ManageRefusal.BadPrefix,
				`invalid prefix: ${prefix} (use A-Z and 0-9, a letter first, at most 10)`,
			);
};

// A project, with the validation `project create` and the Projects panel share (ADR 0058).
export const createProject = (
	deps: Pick<ManageDeps, "store">,
	input: NewProject,
): ProjectCreated => {
	const name = input.name.trim();

	if (name === "") {
		return refuse(ManageRefusal.BadName, "the project name is empty");
	}

	const picked = prefixFor(name, input.prefix);

	if (!picked.ok) {
		return picked;
	}

	if (deps.store.getProjectByPrefix(picked.prefix)) {
		return refuse(
			ManageRefusal.PrefixTaken,
			`a project with the prefix ${picked.prefix} already exists`,
		);
	}

	return {
		ok: true,
		project: deps.store.createProject({
			prefix: picked.prefix,
			name,
			bbProjectId: input.bbProjectId ?? undefined,
		}),
	};
};
