import type { Send } from "../notify/index.js";
import { composeDigest, quiet, tokenTotals } from "./compose.js";
import { type DigestKv, readMark, SEEN, SENT, sinceMark } from "./marks.js";
import { digestDue, digestMinutes } from "./schedule.js";
import type { DigestReads } from "./sql.js";
import { digestMessage } from "./text.js";
import type { AskOfTask } from "./types.js";

// The projection pass runs every second; the schedule is looked at this often, a failed push tried again after RETRY_MS.
export const CHECK_EVERY_MS = 30_000;
export const RETRY_MS = 5 * 60_000;

export type DigestDeps = {
	reads: DigestReads;
	kv: DigestKv;
	ask: AskOfTask;
	send: Send;
	now: () => number;
	// The `digestTime` setting, and whether pushes are on at all (notify is not off).
	schedule: () => Promise<{ time: string; push: boolean }>;
	warn: (message: string) => void;
};

// «Сводка» (ADR 0074): the panel's view since the last push or look, the owner's look, and the daily push.
export const createDigest = (deps: DigestDeps) => {
	let next = Number.NEGATIVE_INFINITY;

	const mark = (key: string, now: number) =>
		deps.kv.set(key, { at: now, tokens: tokenTotals(deps.reads) });

	const push = async (now: number) => {
		const { time, push: on } = await deps.schedule();
		const minutes = digestMinutes(time);
		const sent = await readMark(deps.kv, SENT);

		if (!on || minutes === null) {
			return;
		}

		// The first pass ever only records the moment: an upgrade does not send a digest at once.
		if (!sent) {
			await mark(SENT, now);

			return;
		}

		if (!digestDue(now, minutes, sent.at)) {
			return;
		}

		const digest = await composeDigest(
			deps.reads,
			deps.ask,
			await sinceMark(deps.kv),
			now,
		);

		if (!quiet(digest)) {
			await deps.send(digestMessage(digest));
		}

		await mark(SENT, now);
	};

	return {
		view: async () =>
			composeDigest(deps.reads, deps.ask, await sinceMark(deps.kv), deps.now()),
		seen: () => mark(SEEN, deps.now()),
		// From the projection pass: sends today's digest once it is due.
		pass: async () => {
			const now = deps.now();

			if (now < next) {
				return;
			}

			next = now + CHECK_EVERY_MS;

			try {
				await push(now);
			} catch (error) {
				deps.warn(`digest: could not send: ${String(error)}`);
				next = now + RETRY_MS;
			}
		},
	};
};

export type DigestService = ReturnType<typeof createDigest>;
