// The decision card the briefer wrote for a person who never saw the task (ADR 0069): the goal, what happened,
// one question, the options with what each leads to (the recommended one picked), the own answer, [Ответить]
// [Позже] and "⋯"; what it checked and the technical facts are folded. Text wraps and is never cut.
import { useState } from "react";
import type { LayoutAction } from "../../../src/board/ui.js";
import {
	type BriefOption,
	commentNeeded,
	type DecisionBrief,
	hardAction,
	OptionRun,
	type OwnerBrief,
	ownerSubmission,
	ruleNote,
	type Submission,
	SubmitCall,
	stageOptions,
	submission,
} from "../../../src/ui/index.js";
import { offerRule } from "../../rules/index.js";
import { BriefedActions } from "./briefed-actions.js";
import { BriefedFolds } from "./briefed-folds.js";
import { BriefedHead } from "./briefed-head.js";
import { BriefedMenu } from "./briefed-menu.js";
import { BriefedOptions, OWN, type Picked } from "./briefed-options.js";
import type { BannerFacts } from "./types.js";
import { useBriefAgain } from "./use-brief-again.js";
import { useDecisionRun } from "./use-decision-run.js";

const effectCall = (option: BriefOption): Submission | null =>
	option.run === OptionRun.Effect
		? { call: SubmitCall.Effect, effect: option.effect }
		: null;

// An option no rule may take (ADR 0077): «Всегда так» is not offered for it.
const hardOption = (actions: readonly LayoutAction[], effect: string) => {
	const action = actions.find((item) => item.effect === effect);

	return !action || hardAction(action);
};

export const BriefedCard = (
	props: BannerFacts & {
		brief: DecisionBrief;
		owner: OwnerBrief;
		since: number | null;
		project: { id: string; name: string | null };
	},
) => {
	const { brief, owner, actions } = props;
	const run = useDecisionRun(actions);
	const again = useBriefAgain(brief.taskKey);
	const [picked, setPicked] = useState<Picked>(owner.recommended);
	const [messages, setMessages] = useState(
		owner.options.map((item) => item.message),
	);
	const [text, setText] = useState("");
	const [menu, setMenu] = useState(false);
	const stage = stageOptions(actions);
	const index = picked === OWN ? null : picked;
	const option = index === null ? undefined : owner.options[index];
	const message = index === null ? "" : (messages[index] ?? "");
	const takesText = actions.some(
		(item) => item.effect === option?.action && commentNeeded(item),
	);
	const sent = option
		? ownerSubmission(brief, actions, option, message)
		: submission(brief, OWN, text);
	// After the owner's answer with an option of the brief, «Не спрашивать о таком?» proposes a rule (ADR 0077).
	const send = async (
		what: Submission | null,
		which: string,
		asked = false,
	) => {
		if (what && run.busy === null && (await run.send(what, which))) {
			setText("");

			if (option && brief.taskKey && which === "submit") {
				offerRule({
					taskKey: brief.taskKey,
					projectId: props.project.id,
					projectName: props.project.name,
					owner,
					option,
					actions,
					asked,
				});
			}
		}
	};
	const note = ruleNote(props.brief.owner?.ruleOutcome ?? null);

	return (
		<section className="mx-4 mb-3 space-y-3 rounded-md border-2 border-amber-400/60 bg-amber-400/10 p-3 text-sm">
			<BriefedHead owner={owner} since={props.since} />
			{note && <p className="text-xs text-muted-foreground">{note}</p>}
			<BriefedOptions
				owner={owner}
				ownAnswer={brief.freeText}
				picked={picked}
				onPick={setPicked}
				text={text}
				onText={setText}
				onSend={() => void send(sent, "submit")}
			/>
			<BriefedActions
				brief={brief}
				confirm={
					stage.find((item) => item.id === option?.action)?.confirm ?? false
				}
				consequence={option?.outcome}
				canSend={sent !== null}
				busy={run.busy}
				menu={menu}
				onSend={() => void send(sent, "submit")}
				onLater={() =>
					brief.later && void send(effectCall(brief.later), brief.later.id)
				}
				onMenu={() => setMenu(!menu)}
			/>
			{run.error && <p className="text-xs text-destructive">{run.error}</p>}
			{run.note && <p className="text-xs text-muted-foreground">{run.note}</p>}
			{menu && (
				<BriefedMenu
					message={takesText ? message : null}
					onMessage={(next) =>
						setMessages((all) =>
							all.map((item, at) => (at === index ? next : item)),
						)
					}
					stage={stage}
					busy={run.busy}
					again={again}
					always={
						option && !hardOption(actions, option.action)
							? () => void send(sent, "submit", true)
							: null
					}
					onRun={(item) => void send(effectCall(item), item.id)}
				/>
			)}
			<BriefedFolds owner={owner} reviewer={brief.folded.reviewer ?? null} />
		</section>
	);
};
