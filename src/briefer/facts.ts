import type { LayoutAction } from "../board/ui.js";
import { commentNeeded } from "../ui/comment-needed.js";
import { actionConsequence, actionLabel } from "../ui/decision-words.js";
import { clip, tail } from "./clip.js";
import type {
	AskedQuestion,
	BriefAction,
	BriefComment,
	BriefContext,
	BriefCriterion,
	BriefFacts,
} from "./types.js";

export const MAX_DESCRIPTION = 4000;
export const MAX_COMMENTS = 12;
export const MAX_COMMENT = 900;
export const MAX_EVIDENCE = 400;
export const MAX_TAIL = 3000;

export type RawComment = {
	authorName: string;
	body: string;
	createdAt: number;
};

export type RawFacts = Omit<
	BriefFacts,
	"description" | "actions" | "comments" | "criteria" | "workerTail"
> & {
	description: string;
	actions: readonly LayoutAction[];
	comments: readonly RawComment[];
	criteria: readonly BriefCriterion[];
	workerTail: string | null;
};

export const briefActionOf = (action: LayoutAction): BriefAction => ({
	effect: action.effect,
	label: actionLabel(action),
	does: actionConsequence(action),
	// The built-in rework takes a change request too, so the brief writes one (the panel would otherwise send
	// the option's own words).
	takesText: commentNeeded(action),
});

const commentOf = (comment: RawComment): BriefComment => ({
	author: comment.authorName,
	at: new Date(comment.createdAt).toISOString(),
	body: clip(comment.body, MAX_COMMENT),
});

// The facts as the prompt gets them: long texts trimmed, the newest comments only, every stage action described.
export const factsOf = (raw: RawFacts): BriefFacts => ({
	...raw,
	description: clip(raw.description, MAX_DESCRIPTION),
	criteria: raw.criteria.map((item) => ({
		...item,
		evidence: item.evidence === null ? null : clip(item.evidence, MAX_EVIDENCE),
	})),
	actions: raw.actions.map(briefActionOf),
	comments: raw.comments.slice(-MAX_COMMENTS).map(commentOf),
	workerTail: raw.workerTail === null ? null : tail(raw.workerTail, MAX_TAIL),
});

export const contextOf = (facts: BriefFacts): BriefContext => ({
	actions: facts.actions.map((action) => ({
		effect: action.effect,
		takesText: action.takesText,
	})),
	rules: facts.rules.map((rule) => rule.id),
});

// Owner questions as the briefer reads them: the asker's option labels only.
export const askedOf = (
	questions: readonly {
		id: number;
		question: string;
		blocking: boolean;
		answer: string | null;
		brief?: { options: readonly { label: string }[] } | undefined;
	}[],
): AskedQuestion[] =>
	questions.map((item) => ({
		id: item.id,
		question: item.question,
		blocking: item.blocking,
		answer: item.answer,
		options: (item.brief?.options ?? []).map((option) => option.label),
	}));
