import { StageName } from "../flow/index.js";
import { NotifyMode } from "./types.js";

// How a stage entry is announced. `level` is the lowest mode that announces it, `label` finishes
// "<KEY>: …" when the task has no reason of its own.
export type Notice = {
	level: NotifyMode;
	label: string;
	// Whether a person is expected to act; a stage that only reports (done) says so in its text.
	waits: boolean;
	// Whether the task's own `reason` is what it waits for (needs_human); other stages may carry a stale one.
	reasoned: boolean;
};

// Which stages call for a person is the pinned spec's business (`attention`, src/spec/roles.ts).
// This table only words the stages the built-in flows name; `done` is the one stage that merely reports.
const WORDS: Readonly<Record<string, Pick<Notice, "label" | "reasoned">>> = {
	[StageName.Review]: { label: "Принять результат?", reasoned: false },
	[StageName.NeedsHuman]: { label: "нужно ваше решение", reasoned: true },
	pr_open: { label: "PR открыт — посмотреть?", reasoned: false },
	plan_review: { label: "Утвердить план?", reasoned: false },
};

// A stage of a flow of one's own that calls for a person (ops `check`): no wording of its own.
const GENERIC_LABEL = "нужно ваше действие";

const DONE: Notice = {
	level: NotifyMode.All,
	label: "готово",
	waits: false,
	reasoned: false,
};

// How the stage is announced, or undefined when entering it is not announced at all. `attention` is what
// the task's pinned spec says about the stage.
export const noticeOf = (
	stage: string,
	attention: boolean,
): Notice | undefined => {
	if (attention) {
		return {
			level: NotifyMode.Attention,
			label: WORDS[stage]?.label ?? GENERIC_LABEL,
			waits: true,
			reasoned: WORDS[stage]?.reasoned ?? false,
		};
	}

	return stage === StageName.Done ? DONE : undefined;
};

const MODES = [NotifyMode.Attention, NotifyMode.All];

// Whether `mode` announces an entry like this; nothing for off.
export const announces = (mode: NotifyMode, notice: Notice): boolean => {
	const rank = MODES.indexOf(mode);

	return rank >= 0 && MODES.indexOf(notice.level) <= rank;
};
