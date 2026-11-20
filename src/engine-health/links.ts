import type { LinkError } from "./types.js";

export const LINK_WINDOW_MS = 60 * 60_000;
const KEEP_ERRORS = 5;

// Lost host calls per machine over the last hour, in memory only: a restart starts the count again.
export const createLinkLog = (now: () => number) => {
	const seen = new Map<string, LinkError[]>();

	const prune = (machine: string, at: number) => {
		const kept = (seen.get(machine) ?? []).filter(
			(item) => at - item.at < LINK_WINDOW_MS,
		);

		kept.length > 0 ? seen.set(machine, kept) : seen.delete(machine);

		return kept;
	};

	return {
		record: (machine: string, error: string) => {
			const at = now();
			const text = (error.trim().split("\n")[0] ?? "").slice(0, 200);

			seen.set(machine, [...prune(machine, at), { at, text }]);
		},
		// Per machine: the count in the last hour and the newest errors, newest first.
		stats: () => {
			const at = now();

			return [...seen.keys()].flatMap((machine) => {
				const kept = prune(machine, at);

				return kept.length === 0
					? []
					: [
							{
								machine,
								drops: kept.length,
								errors: kept.slice(-KEEP_ERRORS).reverse(),
							},
						];
			});
		},
	};
};

export type LinkLog = ReturnType<typeof createLinkLog>;
