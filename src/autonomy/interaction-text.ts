import { z } from "zod";

const LIMIT = 600;

const payload = z.looseObject({
	kind: z.string(),
	questions: z.array(z.looseObject({ prompt: z.string() })).optional(),
	reason: z.string().nullable().optional(),
	title: z.string().optional(),
	subject: z.looseObject({ command: z.string().optional() }).optional(),
});

const entry = z.looseObject({ payload });

const clip = (text: string) =>
	text.length <= LIMIT ? text : `${text.slice(0, LIMIT - 1)}…`;

// What a pending interaction asks, in one line: the questions of a user_question, else the reason or
// command of an approval, else a plugin interaction's title. Null when the entry says nothing readable.
export const interactionText = (interaction: unknown): string | null => {
	const parsed = entry.safeParse(interaction);

	if (!parsed.success) {
		return null;
	}

	const { payload: body } = parsed.data;
	const questions = body.questions?.map((item) => item.prompt.trim());
	const text =
		(questions && questions.length > 0 ? questions.join(" / ") : null) ??
		body.reason ??
		body.subject?.command ??
		body.title ??
		null;

	return text?.trim() ? clip(text.replace(/\s+/g, " ").trim()) : null;
};

// Whether the entry still waits for an answer (a list entry without a status counts as waiting).
export const isWaiting = (interaction: unknown): boolean => {
	const parsed = z
		.looseObject({ status: z.string().optional() })
		.safeParse(interaction);

	return parsed.success && (parsed.data.status ?? "pending") === "pending";
};
