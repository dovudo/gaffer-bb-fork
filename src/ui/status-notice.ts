// What the page shows and plays for one "gaffer-task-status" message: the toast's tone and text and the
// chime. Null for a status that is not worth a notice (a machine stage).
export type StatusNotice = {
	tone: "warning" | "info" | "success";
	text: string;
	chime: "attention" | "reply" | "done";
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
		return { tone: "info", text: `${name} — agent replied`, chime: "reply" };
	}

	if (status === "done") {
		return { tone: "success", text: `${name} — done`, chime: "done" };
	}

	if (status === "needs_human") {
		return {
			tone: "warning",
			text: `${name} — needs your decision`,
			chime: "attention",
		};
	}

	if (status === "review" || field(payload, "attention") === true) {
		return {
			tone: "info",
			text: `${name} — waits for you (${String(status).replaceAll("_", " ")})`,
			chime: "attention",
		};
	}

	return null;
};
