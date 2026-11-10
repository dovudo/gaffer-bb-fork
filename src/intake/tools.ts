import type { Store } from "../store/index.js";
import { question } from "./schema.js";
import { OVER, sessionOf } from "./session.js";
import {
	type Brief,
	INTAKE_ASK_TOOL,
	INTAKE_PROPOSE_TOOL,
	INTAKE_ROLE,
	IntakeStatus,
	type Question,
	type Session,
} from "./types.js";
import { validateBrief } from "./validate.js";

export type ToolStore = Pick<
	Store,
	"getIntakeByThread" | "getIntakeSession" | "patchIntakeSession"
>;

export type Answered<Value> =
	| { ok: true; value: Value }
	| { ok: false; error: string };

const reasonOver = (status: IntakeStatus) => {
	if (status === IntakeStatus.Proposed) {
		return "the brief is already proposed and the person is reviewing it; stop and wait, a comment arrives as a new message";
	}

	return OVER.includes(status)
		? `this interview is over (${status})`
		: `this interview is ${status}`;
};

// The session the calling thread belongs to, and only while it is interviewing: a thread that is not a session's
// own (another thread, a builder, a spoofed id), a session that has ended, or one that waits on the person is refused.
const own = (store: ToolStore, threadId: string): Answered<Session> => {
	const row = store.getIntakeByThread(threadId);

	if (!row) {
		return {
			ok: false,
			error: `this thread is not an ${INTAKE_ROLE} interview`,
		};
	}

	const session = sessionOf(row);

	return session.status === IntakeStatus.Interviewing
		? { ok: true, value: session }
		: { ok: false, error: reasonOver(session.status) };
};

const asking = (input: Question) =>
	new Set(input.options.map((item) => item.label.toLowerCase())).size ===
	input.options.length;

// `gaffer_intake_ask`: stores the question for the window and tells the model to end its turn.
export const askQuestion = (
	store: ToolStore,
	threadId: string,
	input: unknown,
): Answered<Question> => {
	const found = own(store, threadId);

	if (!found.ok) {
		return found;
	}

	const parsed = question.safeParse(input);

	if (!parsed.success) {
		return {
			ok: false,
			error: `The question was not accepted. Fix these and call ${INTAKE_ASK_TOOL} again:\n- ${parsed.error.issues.map((issue) => `${issue.path.join(".") || "question"}: ${issue.message}`).join("\n- ")}`,
		};
	}

	if (!asking(parsed.data)) {
		return {
			ok: false,
			error: `The question was not accepted: option labels must differ. Call ${INTAKE_ASK_TOOL} again.`,
		};
	}

	const stored = store.patchIntakeSession(
		found.value.id,
		{ pending: JSON.stringify(parsed.data), asked: found.value.asked + 1 },
		[IntakeStatus.Interviewing],
	);

	return stored
		? { ok: true, value: parsed.data }
		: { ok: false, error: "this interview changed meanwhile; stop" };
};

// `gaffer_intake_propose`: only the interviewing thread of a session, and a brief that passes validation. A bad
// brief is refused with every problem listed and the last good one stays; a good one ends the interview round.
export const proposeBrief = (
	store: ToolStore,
	threadId: string,
	input: unknown,
): Answered<Brief> => {
	const found = own(store, threadId);

	if (!found.ok) {
		return found;
	}

	const checked = validateBrief(input);

	if (!checked.ok) {
		return {
			ok: false,
			error: `The brief was not accepted. Fix these and call ${INTAKE_PROPOSE_TOOL} again:\n- ${checked.errors.join("\n- ")}`,
		};
	}

	const stored = store.patchIntakeSession(
		found.value.id,
		{
			brief: JSON.stringify(checked.value),
			status: IntakeStatus.Proposed,
			pending: null,
		},
		[IntakeStatus.Interviewing],
	);

	return stored
		? { ok: true, value: checked.value }
		: { ok: false, error: "this interview changed meanwhile; stop" };
};
