import { readFileSync } from "node:fs";
import {
	Bucket,
	type CliOutput,
	FollowUpState,
	type HermesCli,
	type HermesItem,
	RunState,
} from "../../src/hermes/index.js";
import { review as reviewSchema } from "../../src/hermes/schema.js";

// The recorded `bb hermes review --json` of test/fixtures/hermes (README "CLI for other plugins").
export const recordedReview = () =>
	reviewSchema.parse(
		JSON.parse(
			readFileSync(
				new URL("../fixtures/hermes/review.json", import.meta.url),
				"utf8",
			),
		),
	);

const ok = (value: unknown): CliOutput => ({
	exitCode: 0,
	stdout: JSON.stringify(value),
	stderr: "",
});
const refused = (stderr: string): CliOutput => ({
	exitCode: 1,
	stdout: "",
	stderr,
});

const flag = (args: readonly string[], name: string) => {
	const at = args.indexOf(name);

	return at < 0 ? undefined : args[at + 1];
};

// The Hermes plugin as its CLI behaves, over a review the test edits: the same refusals (unknown card, Hermes
// still at work, an outdated nextMessage), a plugin that is not there or too old, and every call recorded.
export const fakeHermes = (now: () => number) => {
	const state = {
		review: recordedReview(),
		calls: [] as string[][],
		missing: false,
		old: false,
		// The next review-send is refused with this (a Telegram turn, a run already active).
		refuseSend: null as string | null,
		// A review runs: this many more reads say so, then it is finished.
		runningReads: 0,
	};
	const itemOf = (sessionId: string | undefined) =>
		state.review.items.find((item) => item.sessionId === sessionId);
	const answer = (
		sessionId: string,
		state_: FollowUpState.Replied | FollowUpState.Asks,
		reply: string,
	) => {
		const item = itemOf(sessionId);

		if (item) {
			item.followUp = {
				...item.followUp,
				state: state_,
				reply,
				finishedAt: now(),
			};
			item.bucket = Bucket.WaitingForMe;
		}
	};
	const send = (args: readonly string[]): CliOutput => {
		const item = itemOf(args[1]);

		if (!item) {
			return refused(`Нет карточки для сессии ${args[1]} в текущем разборе.`);
		}

		if (item.bucket === Bucket.HermesWorking) {
			return refused("Hermes ещё работает над прошлым сообщением из карточки.");
		}

		if (
			item.followUp.state !== FollowUpState.None &&
			flag(args, "--text") === undefined
		) {
			return refused(
				"Hermes уже ответил, рекомендация устарела. Напишите ответ: --text",
			);
		}

		if (state.refuseSend) {
			const message = state.refuseSend;

			state.refuseSend = null;

			return refused(message);
		}

		item.bucket = Bucket.HermesWorking;
		item.followUp = {
			...item.followUp,
			state: FollowUpState.Working,
			sentAt: now(),
			finishedAt: null,
			reply: "",
		};

		return ok({
			confirmed: true,
			sessionId: item.sessionId,
			runId: "run_1",
			followUp: item.followUp,
		});
	};
	const close = (args: readonly string[]): CliOutput => {
		const item = itemOf(args[1]);

		if (!item) {
			return refused(`Нет карточки для сессии ${args[1]} в текущем разборе.`);
		}

		item.resolved = args.includes("--done");
		item.dismissed = args.includes("--dismiss");
		const hours = Number(flag(args, "--snooze") ?? 0);

		item.snoozedUntil = hours > 0 ? now() + hours * 3_600_000 : null;
		item.bucket = hours > 0 ? Bucket.Snoozed : Bucket.Closed;

		return ok(item);
	};
	const cli: HermesCli = async (args) => {
		state.calls.push([...args]);

		if (state.missing) {
			return refused(
				"error: unknown command 'hermes'\nCommands: browser, status",
			);
		}

		if (state.old) {
			return refused("Usage:\n  bb hermes status [--json]");
		}

		switch (args[0]) {
			case "review":
			case "review-recheck":
				if (state.runningReads > 0) {
					state.runningReads -= 1;

					return ok({
						...state.review,
						run: { ...state.review.run, state: RunState.Running },
					});
				}

				return ok(state.review);
			case "review-start":
				state.review.run = {
					...state.review.run,
					state: RunState.Finished,
					finishedAt: now(),
					error: null,
				};

				return ok(state.review);
			case "review-send":
				return send(args);
			case "review-close":
				return close(args);
			case "open":
				return {
					exitCode: 0,
					stdout: `Открываю сессию ${args[1]} в BB`,
					stderr: "",
				};
			default:
				return refused("Usage:\n  bb hermes status [--json]");
		}
	};

	return {
		cli,
		state,
		item: (sessionId: string): HermesItem | undefined => itemOf(sessionId),
		// Hermes answers the card's message: with a question, or done with nothing to ask.
		asks: (sessionId: string, reply: string) =>
			answer(sessionId, FollowUpState.Asks, reply),
		replied: (sessionId: string, reply: string) =>
			answer(sessionId, FollowUpState.Replied, reply),
		// Hermes' own review (its daily cron) finishes now, with these cards added.
		reviewed: (...added: HermesItem[]) => {
			state.review.items.push(...added);
			state.review.run = {
				...state.review.run,
				state: RunState.Finished,
				finishedAt: now(),
				error: null,
			};
		},
		calls: (command: string) =>
			state.calls.filter((call) => call[0] === command),
	};
};

export type FakeHermes = ReturnType<typeof fakeHermes>;
