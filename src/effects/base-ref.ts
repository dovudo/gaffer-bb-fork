import { Delivery, type Settings } from "../settings/index.js";
import type { Ports } from "./ports.js";

// With delivery pr the base branch moves on the remote: pull requests are merged there, not in the local
// checkout. A task must start from the fetched remote base, and its diff is read against the same ref, or a
// dependent task builds without the code of the task it depends on (ADR 0042). With a local merge the local
// base is the truth.
export const baseRefOf = (
	settings: Pick<Settings, "delivery" | "remote" | "base">,
): string =>
	settings.delivery === Delivery.Pr
		? `${settings.remote}/${settings.base}`
		: settings.base;

const FETCH_ATTEMPTS = 3;
const LOCK_RACE = /cannot lock ref|unable to update local ref/;

// Brings the remote base up to date before a task starts from it; nothing to do for a local merge.
export const fetchBase = async (
	ports: Pick<Ports, "git">,
	repoPath: string,
	settings: Pick<Settings, "delivery" | "remote" | "base">,
	signal?: AbortSignal,
): Promise<void> => {
	if (settings.delivery !== Delivery.Pr) {
		return;
	}

	let output = "";

	for (let attempt = 1; attempt <= FETCH_ATTEMPTS; attempt += 1) {
		const fetched = await ports.git.exec(
			"git",
			["fetch", settings.remote, settings.base],
			repoPath,
			signal,
		);

		if (fetched.ok) {
			return;
		}

		output = fetched.output;

		// Two tasks that start together fetch in one repository: the second loses the ref lock, but the
		// first has already moved the ref to the same commit, so another try succeeds.
		if (!LOCK_RACE.test(output)) {
			break;
		}
	}

	throw new Error(
		`could not fetch ${settings.remote}/${settings.base}: ${output.trim().slice(-300)}`,
	);
};
