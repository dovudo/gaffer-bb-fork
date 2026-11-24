// What the page shows and plays for one "gaffer-task-status" message: the toast's tone and text and the
// chime, and the task `key`. Null for a status that is not worth a notice (a machine stage).
export type StatusNotice = {
	key: string;
	tone: "warning" | "info" | "success";
	text: string;
	// Null: a quiet notice (a result ready for review, a return to work; ADR 0082, 0083).
	chime: "attention" | "reply" | "done" | null;
};

const field = (payload: object, name: string) =>
	name in payload ? (payload as Record<string, unknown>)[name] : undefined;

export const statusNotice = (payload: unknown): StatusNotice | null => {
	if (typeof payload !== "object" || payload === null) {
		return null;
	}

	const status = field(payload, "status");
	const key = String(field(payload, "key") ?? "");
	const title = String(field(payload, "title") ?? "");
	const name = `${key} · ${title}`;

	if (status === "reply") {
		return {
			key,
			tone: "info",
			text: `${name} — agent replied`,
			chime: "reply",
		};
	}

	if (status === "done") {
		return { key, tone: "success", text: `${name} — done`, chime: "done" };
	}

	if (status === "needs_human") {
		return {
			key,
			tone: "warning",
			text: `${name} — needs your decision`,
			chime: "attention",
		};
	}

	if (status === "returned") {
		return {
			key,
			tone: "warning",
			text: `${name} — не прошла проверку перед Review: ${String(field(payload, "reason") ?? "")}. Возвращена в работу, круг ${String(field(payload, "round") ?? "?")}/${String(field(payload, "maxRounds") ?? "?")}`,
			chime: null,
		};
	}

	if (field(payload, "review") === true) {
		return {
			key,
			tone: "info",
			text: `${name} — result ready for review (${String(status).replaceAll("_", " ")})`,
			chime: null,
		};
	}

	if (status === "review" || field(payload, "attention") === true) {
		return {
			key,
			tone: "info",
			text: `${name} — waits for you (${String(status).replaceAll("_", " ")})`,
			chime: "attention",
		};
	}

	return null;
};
