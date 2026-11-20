import type { z } from "zod";
import type { Outcome } from "../types.js";
import { answerFailure, broken, network, TIMEOUT } from "./failure.js";
import { type LinearHttp, TIMEOUT_MS } from "./http.js";
import { envelope } from "./schema.js";

const json = (text: string): unknown => {
	try {
		return JSON.parse(text);
	} catch {
		return undefined;
	}
};

// One query: the typed `data`, or why it failed in plain words (the key is never in a message).
export const post = async <Schema extends z.ZodType>(
	http: LinearHttp,
	key: string,
	query: string,
	variables: Record<string, unknown>,
	schema: Schema,
): Promise<Outcome<z.output<Schema>>> => {
	let answer: Awaited<ReturnType<LinearHttp>>;

	try {
		answer = await http({
			body: JSON.stringify({ query, variables }),
			key,
			timeoutMs: TIMEOUT_MS,
		});
	} catch (error) {
		const timedOut = error instanceof Error && error.name === "TimeoutError";

		return { ok: false, failure: timedOut ? TIMEOUT : network(error) };
	}

	const parsed = envelope.safeParse(json(answer.text));
	const errors = parsed.success ? (parsed.data.errors ?? []) : [];
	const failed = answerFailure(
		answer.status,
		errors.flatMap((item) => item.extensions?.code ?? []),
		errors[0]?.message,
	);

	if (failed) {
		return { ok: false, failure: failed };
	}

	const data = schema.safeParse(parsed.success ? parsed.data.data : undefined);

	return data.success
		? { ok: true, value: data.data }
		: { ok: false, failure: broken(data.error.issues[0]?.message ?? "") };
};
