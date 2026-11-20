import type { Send } from "../notify/index.js";
import type { Threads } from "../threads/index.js";
import { reviewerPush } from "../ui/reviewer-notice.js";
import { type ReviewerKv, readDown, serialUpdate } from "./kv.js";
import { type ProbeClock, probeReviewer } from "./probe.js";
import {
	DAY_MS,
	heldOf,
	sameReviewer,
	withFailure,
	withoutReviewer,
} from "./record.js";
import type {
	ReviewerDown,
	ReviewerHealthPort,
	ReviewerNoticeView,
} from "./types.js";

const TICK_MS = 60_000;

export type ReviewerHealthDeps = {
	kv: ReviewerKv;
	threads: Threads;
	send: Send;
	// Pushes are on (the `notify` setting is not off).
	pushOn: () => Promise<boolean>;
	hostNames: () => Promise<ReadonlyMap<string, string>>;
	clock: ProbeClock;
	warn: (message: string) => void;
};

// Reviewers that are down (ADR 0076): the port the reviews use, the board's notice, the owner's "check again",
// and the two pushes (when it goes down, when it has been down for a day).
export const createReviewerHealth = (deps: ReviewerHealthDeps) => {
	const update = serialUpdate(deps.kv);

	const names = async () => {
		try {
			return await deps.hostNames();
		} catch {
			return new Map<string, string>();
		}
	};

	// The pushes still owed, marked as sent first so a slow send never sends twice.
	const owes = (item: ReviewerDown, now: number) =>
		!item.pushed.down || (now - item.firstAt >= DAY_MS && !item.pushed.day);

	const pushDue = async () => {
		const now = deps.clock.now();

		if (!(await readDown(deps.kv)).some((item) => owes(item, now))) {
			return;
		}

		const due = await update((list) => {
			const owed: { item: ReviewerDown; day: boolean }[] = [];
			const next = list.map((item) => {
				const day = now - item.firstAt >= DAY_MS && !item.pushed.day;

				if (item.pushed.down && !day) {
					return item;
				}

				owed.push({ item, day });

				return { ...item, pushed: { down: true, day: item.pushed.day || day } };
			});

			return { list: next, value: owed };
		});

		if (due.length === 0 || !(await deps.pushOn())) {
			return;
		}

		const map = await names();

		for (const { item, day } of due) {
			const machineName = item.machine ? (map.get(item.machine) ?? null) : null;

			await deps
				.send(reviewerPush({ ...item, machineName }, day))
				.catch((error: unknown) =>
					deps.warn(`reviewer push: ${String(error)}`),
				);
		}
	};

	const port: ReviewerHealthPort = {
		held: async (key) => heldOf(await readDown(deps.kv), key, deps.clock.now()),
		failed: async (failure) => {
			await update((list) => ({
				list: withFailure(list, failure, deps.clock.now()),
				value: null,
			}));
			await pushDue();
		},
		ok: async (key) => {
			const list = await readDown(deps.kv);

			if (list.some((item) => sameReviewer(item, key))) {
				await update((current) => ({
					list: withoutReviewer(current, key),
					value: null,
				}));
			}
		},
	};

	const view = async (): Promise<ReviewerNoticeView> => {
		const map = await names();

		return {
			down: (await readDown(deps.kv)).map((item) => ({
				...item,
				machineName: item.machine ? (map.get(item.machine) ?? null) : null,
			})),
		};
	};

	// "Проверить снова": probes every reviewer recorded as down now; a success clears it, a failure counts.
	const probe = async () => {
		for (const item of await readDown(deps.kv)) {
			const probed = await probeReviewer(deps.threads, item, deps.clock);

			if (probed.ok) {
				await port.ok(item);
			} else {
				await port.failed({ ...item, error: probed.error });
			}
		}

		return view();
	};

	let nextTick = Number.NEGATIVE_INFINITY;

	return {
		port,
		view,
		probe,
		// From the projection pass, never awaited, at most once a minute: the day push of a reviewer that has
		// not been tried since.
		tick: () => {
			const now = deps.clock.now();

			if (now < nextTick) {
				return;
			}

			nextTick = now + TICK_MS;
			void pushDue().catch((error: unknown) =>
				deps.warn(`reviewer health: ${String(error)}`),
			);
		},
	};
};

export type ReviewerHealth = ReturnType<typeof createReviewerHealth>;
