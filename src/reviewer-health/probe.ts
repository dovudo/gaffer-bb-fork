import type { Preset } from "../store/index.js";
import type { Threads } from "../threads/index.js";
import type { ReviewerDown } from "./types.js";

export const PROBE_WAIT_MS = 120_000;
const PROBE_POLL_MS = 3_000;
const PROBE_PROMPT =
	"Gaffer is checking that this model can run. Reply with the single word OK. Do not run tools or change files.";

export type ProbeClock = {
	now: () => number;
	sleep: (ms: number) => Promise<void>;
};

export type Probed = { ok: true } | { ok: false; error: string };

const presetOf = (item: ReviewerDown): Preset => ({
	id: "ai-review",
	name: "ai-review",
	providerId: item.provider,
	modelId: item.model,
	reasoningLevel: "low",
	permissionMode: "auto",
	environmentKind: "unmanaged",
	baseBranch: null,
	machineId: item.machine,
	instructions: "",
});

const messageOf = (error: unknown) =>
	error instanceof Error ? error.message : String(error);

const waitIdle = async (
	threads: Threads,
	threadId: string,
	clock: ProbeClock,
): Promise<Probed> => {
	const deadline = clock.now() + PROBE_WAIT_MS;

	while (clock.now() < deadline) {
		const info = await threads.get(threadId);

		if (info.status === "idle") {
			return { ok: true };
		}

		if (info.status === "error" || info.deleted) {
			const said = await threads.output(threadId).catch(() => null);

			return { ok: false, error: said?.trim() || "the thread ended as error" };
		}

		await clock.sleep(PROBE_POLL_MS);
	}

	return { ok: false, error: "the check did not answer in time" };
};

// One short hidden thread with the reviewer's model where the failed review ran; stopped and archived after.
export const probeReviewer = async (
	threads: Threads,
	item: ReviewerDown,
	clock: ProbeClock,
): Promise<Probed> => {
	if (!item.place) {
		return { ok: false, error: "no project to run the check in" };
	}

	let threadId: string | null = null;

	try {
		const hostId = await threads.resolveHostId(item.machine);

		if (!hostId) {
			return { ok: false, error: "no connected host to run the reviewer on" };
		}

		threadId = await threads.spawn({
			projectId: item.place.bbProjectId,
			preset: presetOf(item),
			title: `Gaffer: reviewer check ${item.provider}/${item.model}`,
			prompt: PROBE_PROMPT,
			worktreePath: item.place.path,
			hostId,
			hidden: true,
		});

		return await waitIdle(threads, threadId, clock);
	} catch (error) {
		return { ok: false, error: messageOf(error) };
	} finally {
		if (threadId) {
			const id = threadId;

			await threads.stop(id).catch(() => {});
			await threads.archive(id).catch(() => {});
		}
	}
};
