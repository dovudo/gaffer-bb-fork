import { type Described, make } from "./describe-make.js";
import { special } from "./describe-special.js";
import { PHASE_TITLE, SIMPLE } from "./describe-table.js";
import type { RawEvent } from "./types.js";

export const describe = (raw: RawEvent): Described => {
	const detail = raw.detail?.trim() || null;

	if (raw.event.startsWith("phase:")) {
		const phase = raw.event.slice("phase:".length);

		return make(
			PHASE_TITLE[phase] ?? `Phase ${phase}`,
			"gaffer",
			phase === "review" ? "warn" : "neutral",
			detail,
		);
	}

	const simple = SIMPLE[raw.event];

	if (simple) {
		return make(
			simple.title,
			simple.actor,
			simple.tone,
			simple.keepDetail ? detail : null,
		);
	}

	return special(raw, detail) ?? make(raw.event, "gaffer", "neutral", detail);
};
