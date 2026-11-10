// A time as `2026-03-10 12:30 UTC`; the app passes its own local formatter instead.
export const utcText = (iso: string) => {
	const at = new Date(iso);

	return Number.isNaN(at.getTime())
		? iso
		: `${at.toISOString().slice(0, 16).replace("T", " ")} UTC`;
};

// What a card and the panel say about a task that waits (ADR 0053): `Waiting until <time> · <waitFor>`.
export const waitingLine = (
	waiting: { until: string; waitFor: string | null },
	formatTime: (iso: string) => string = utcText,
) =>
	`Waiting until ${formatTime(waiting.until)}${waiting.waitFor ? ` · ${waiting.waitFor}` : ""}`;
