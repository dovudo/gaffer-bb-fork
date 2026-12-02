import { acceptItem } from "./accept.js";
import type { SyncDeps } from "./deps.js";
import { dismissItem } from "./pending.js";

export type Decided = {
	accepted: { identifier: string; key: string }[];
	dismissed: string[];
	failed: { identifier: string; message: string }[];
};

const messageOf = (error: unknown) =>
	error instanceof Error ? error.message : String(error);

// Decisions on several suggestions, one at a time; an identifier being decided by another click is refused, so
// a double click never makes two tasks. Each failure is reported with its identifier and the rest go on.
export const decider = (deps: SyncDeps) => {
	const deciding = new Set<string>();

	const each = async (
		identifiers: readonly string[],
		decide: (identifier: string, done: Decided) => Promise<void>,
	): Promise<Decided> => {
		const done: Decided = { accepted: [], dismissed: [], failed: [] };

		for (const identifier of new Set(identifiers)) {
			if (deciding.has(identifier)) {
				done.failed.push({
					identifier,
					message: `Gaffer: ${identifier} уже решается`,
				});
				continue;
			}

			deciding.add(identifier);

			try {
				await decide(identifier, done);
			} catch (error) {
				done.failed.push({ identifier, message: messageOf(error) });
			} finally {
				deciding.delete(identifier);
			}
		}

		deps.changed();

		return done;
	};

	return {
		accept: (identifiers: readonly string[], projectId: string | null) =>
			each(identifiers, async (identifier, done) => {
				done.accepted.push(await acceptItem(deps, identifier, projectId));
			}),
		dismiss: (identifiers: readonly string[]) =>
			each(identifiers, async (identifier, done) => {
				dismissItem(deps, identifier);
				done.dismissed.push(identifier);
			}),
	};
};
