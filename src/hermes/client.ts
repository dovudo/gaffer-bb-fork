import type { z } from "zod";
import type { CliOutput, HermesCli } from "./cli.js";
import { broken, failureOf } from "./failure.js";
import { review, reviewItem, sent } from "./schema.js";
import { CloseAct, type Outcome } from "./types.js";

// The review period Gaffer asks for (as the Hermes page's default) and how long one `--wait` may take.
export const REVIEW_HOURS = 48;
export const WAIT_SEC = 540;
export const SNOOZE_HOURS = 12;

const READ_MS = 30_000;
const SEND_MS = 90_000;
const WAIT_MS = (WAIT_SEC + 30) * 1000;

const json = (text: string): unknown => {
	try {
		return JSON.parse(text);
	} catch {
		return undefined;
	}
};

// The printed JSON when it has the promised shape, whatever the exit code (after `--wait` Hermes prints the
// review on 1 and 2 too); else why the call failed.
const parsed = <Schema extends z.ZodType>(
	output: CliOutput,
	schema: Schema,
): Outcome<z.output<Schema>> => {
	const checked = schema.safeParse(json(output.stdout));

	if (checked.success) {
		return { ok: true, value: checked.data };
	}

	return output.exitCode === 0
		? { ok: false, failure: broken(checked.error.issues[0]?.message ?? "") }
		: { ok: false, failure: failureOf(output) };
};

const closeFlags = (act: CloseAct): string[] =>
	act === CloseAct.Snooze ? ["--snooze", String(SNOOZE_HOURS)] : [`--${act}`];

// The commands of README "CLI for other plugins", each as one typed call.
export const hermesClient = (cli: HermesCli) => ({
	review: async () => parsed(await cli(["review", "--json"], READ_MS), review),
	start: async () =>
		parsed(
			await cli(
				[
					"review-start",
					"--hours",
					String(REVIEW_HOURS),
					"--wait",
					"--timeout",
					String(WAIT_SEC),
					"--json",
				],
				WAIT_MS,
			),
			review,
		),
	send: async (
		sessionId: string,
		choices: Readonly<Record<string, number>>,
		text: string | null,
	) =>
		parsed(
			await cli(
				[
					"review-send",
					sessionId,
					...Object.entries(choices).flatMap(([id, index]) => [
						"--choice",
						`${id}=${index}`,
					]),
					...(text === null ? [] : ["--text", text]),
					"--json",
					"--confirm",
				],
				SEND_MS,
			),
			sent,
		),
	close: async (sessionId: string, act: CloseAct) =>
		parsed(
			await cli(
				["review-close", sessionId, ...closeFlags(act), "--json"],
				READ_MS,
			),
			reviewItem,
		),
	recheck: async (sessionId: string) =>
		parsed(await cli(["review-recheck", sessionId, "--json"], READ_MS), review),
	open: async (sessionId: string, profile: string): Promise<Outcome<null>> => {
		const output = await cli(
			["open", sessionId, "--profile", profile],
			READ_MS,
		);

		return output.exitCode === 0
			? { ok: true, value: null }
			: { ok: false, failure: failureOf(output) };
	},
});

export type HermesClient = ReturnType<typeof hermesClient>;
