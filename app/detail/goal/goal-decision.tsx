// The merge decision of a goal whose tasks are all done (ADR 0075), drawn with the briefer card's parts:
// «Слить PR #N в main?» with «Слить сейчас» (confirmed: it cannot be undone), «Перевести в ready»,
// «Открыть на GitHub», and «Создать задачу-починку» recommended while checks fail or the PR conflicts.
import { useBbNavigate } from "@get-bb/plugin-sdk/app";
import { useState } from "react";
import { GoalPrAct, type TaskDetail } from "../../../src/board/ui.js";
import { goalDecisionOf, OPEN_PR } from "../../../src/ui/index.js";
import { ConfirmButton } from "../../shared/index.js";
import { BriefedFolds } from "../banner/briefed-folds.js";
import { BriefedHead } from "../banner/briefed-head.js";
import { BriefedOptions, OWN, type Picked } from "../banner/briefed-options.js";
import type { GoalCalls } from "./use-goal.js";

const ACTS: readonly string[] = Object.values(GoalPrAct);
const isAct = (value: string): value is GoalPrAct => ACTS.includes(value);

export const GoalDecision = (props: {
	detail: TaskDetail;
	calls: GoalCalls;
}) => {
	const { detail, calls } = props;
	const navigate = useBbNavigate();
	const owner = goalDecisionOf(detail.goalBranch, detail.pr, detail.task.title);
	const [picked, setPicked] = useState<Picked>(owner?.recommended ?? 0);

	if (!owner || !detail.pr) {
		return null;
	}

	const url = detail.pr.url;
	const option = picked === OWN ? undefined : owner.options[picked];
	const send = () => {
		if (!option) {
			return;
		}

		if (option.action === OPEN_PR) {
			if (!navigate.openUrl(url)) {
				window.open(url, "_blank", "noopener");
			}

			return;
		}

		if (isAct(option.action)) {
			void calls.act(option.action);
		}
	};

	return (
		<section className="mx-4 mb-3 space-y-3 rounded-md border-2 border-amber-400/60 bg-amber-400/10 p-3 text-sm">
			<BriefedHead owner={owner} since={null} title="PR цели ждёт решения" />
			<BriefedOptions
				owner={owner}
				ownAnswer={false}
				picked={picked}
				onPick={setPicked}
				text=""
				onText={() => {}}
				onSend={send}
			/>
			<div className="flex flex-wrap items-center gap-2">
				<ConfirmButton
					confirm={option?.action === GoalPrAct.Merge}
					label={option?.label ?? "Выберите вариант"}
					consequence={option?.outcome}
					tone="primary"
					loading={calls.busy !== null && calls.busy === option?.action}
					disabled={!option || calls.busy !== null}
					onClick={send}
				/>
			</div>
			{calls.error && <p className="text-xs text-destructive">{calls.error}</p>}
			{calls.note && (
				<p className="text-xs text-muted-foreground">{calls.note}</p>
			)}
			<BriefedFolds owner={owner} />
		</section>
	);
};
