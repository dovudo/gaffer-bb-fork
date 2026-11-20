// The goal's own branch in its panel (ADR 0075): the branch its tasks merge into, a field to name another
// (an existing branch is adopted), why publishing failed with «Повторить», and a closed pull request.
import { useState } from "react";
import {
	GoalPhase,
	GoalPrAct,
	type TaskDetail,
} from "../../../src/board/ui.js";
import { Button, CONTROL } from "../../shared/index.js";
import { Section } from "../section/index.js";
import type { GoalCalls } from "./use-goal.js";

export const GoalBranchSection = (props: {
	detail: TaskDetail;
	calls: GoalCalls;
}) => {
	const { detail, calls } = props;
	const view = detail.goalBranch;
	const [branch, setBranch] = useState(view?.branch ?? "");

	if (!view) {
		return null;
	}

	const changed = branch.trim() !== "" && branch.trim() !== view.branch;

	return (
		<Section title="Goal branch">
			<form
				className="flex flex-wrap items-center gap-2 text-xs"
				onSubmit={(event) => {
					event.preventDefault();

					if (changed) {
						void calls.setBranch(branch.trim());
					}
				}}
			>
				<input
					aria-label="Goal branch"
					className={`${CONTROL} min-w-0 flex-1 font-mono`}
					value={branch}
					onChange={(event) => setBranch(event.target.value)}
				/>
				<Button
					type="submit"
					disabled={!changed || calls.busy !== null}
					loading={calls.busy === "branch"}
				>
					Use this branch
				</Button>
			</form>
			<p className="mt-1 text-xs text-muted-foreground">
				The goal's tasks start from and merge into this branch
				{view.publishes
					? `; it is pushed and has one draft pull request into ${view.base}.`
					: " on the project's machine; nothing is pushed."}
			</p>
			{view.note && (
				<div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
					<p role="alert" className="flex-1 text-red-500">
						Не удалось опубликовать ветку цели: {view.note}
					</p>
					<Button
						tone="warning"
						loading={calls.busy === GoalPrAct.Retry}
						disabled={calls.busy !== null}
						onClick={() => void calls.act(GoalPrAct.Retry)}
					>
						Повторить
					</Button>
				</div>
			)}
			{view.phase === GoalPhase.Closed && (
				<p role="alert" className="mt-2 text-xs text-red-500">
					PR цели закрыт на GitHub без слияния. Откройте его снова на GitHub или
					назовите другую ветку.
				</p>
			)}
			{calls.error && (
				<p className="mt-1 text-xs text-destructive">{calls.error}</p>
			)}
			{calls.note && (
				<p className="mt-1 text-xs text-muted-foreground">{calls.note}</p>
			)}
		</Section>
	);
};
