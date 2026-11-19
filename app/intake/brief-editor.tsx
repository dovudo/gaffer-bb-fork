import { useMemo, useState } from "react";
import type { Tracker } from "../../src/board/ui.js";
import { type Brief, BriefSize } from "../../src/intake/types.js";
import { validateBrief } from "../../src/intake/validate.js";
import { PlanFlow } from "../../src/plan/types.js";
import {
	createInOptions,
	defaultCreateIn,
	proposedCount,
} from "../../src/ui/index.js";
import { Button, CONTROL, ConfirmButton } from "../shared/index.js";
import { BriefReview } from "./brief-review.js";
import { BriefRunbook } from "./brief-runbook.js";
import { CriteriaEditor } from "./criteria-editor.js";
import { AREA, Block, Field, LinesField } from "./fields.js";
import { GatesEditor } from "./gates-editor.js";
import type { IntakeState } from "./use-intake.js";

const SIZE_HINT: Record<BriefSize, string> = {
	[BriefSize.Task]: "One agent builds it in a few hours.",
	[BriefSize.Goal]:
		"Several results: a planner splits it into tasks, and you review that plan first.",
};

const FLOW_LABEL: Record<PlanFlow, string> = {
	[PlanFlow.Code]: "Code in a repository",
	[PlanFlow.Ops]: "Operations without git",
};

const pick = <Value extends string>(
	values: Record<Value, string>,
	picked: string,
	fallback: Value,
): Value =>
	Object.keys(values).find((key): key is Value => key === picked) ?? fallback;

// The brief, editable once the interviewer has proposed it. What is approved is what is shown here, not what the
// model wrote: every edit is checked with the same rules as the model's call, and Approve waits for a valid brief.
export const BriefEditor = (props: {
	brief: Brief;
	intake: IntakeState;
	trackers: readonly Tracker[];
	interviewProject: string | null;
}) => {
	const { intake } = props;
	const [brief, setBrief] = useState(props.brief);
	const [accept, setAccept] = useState(false);
	const [createIn, setCreateIn] = useState<string | null>(null);
	// The brief opens to be read; Edit shows the fields. The edits stay while you switch.
	const [editing, setEditing] = useState(false);
	const [asking, setAsking] = useState(false);
	const [comment, setComment] = useState("");
	const problems = useMemo(() => {
		const checked = validateBrief(brief);

		return checked.ok ? [] : checked.errors;
	}, [brief]);
	// "Create in": every active project, those whose flow cannot take this brief disabled with the reason.
	const options = useMemo(
		() =>
			createInOptions(props.trackers, {
				goal: brief.size === BriefSize.Goal,
				code: brief.flow === PlanFlow.Code,
			}),
		[props.trackers, brief.size, brief.flow],
	);
	const target =
		options.find((item) => item.value === createIn && !item.disabled)?.value ??
		defaultCreateIn(options, props.interviewProject);
	const saving = intake.busy === "approve";
	const idle = intake.busy === null;
	const added = proposedCount(brief);

	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
				{!editing && <BriefReview brief={brief} />}
				{editing && added > 0 && (
					<p className="rounded-md bg-amber-400/10 px-3 py-2 text-xs text-amber-400">
						The interviewer added {added} criteri{added === 1 ? "on" : "a"} on
						its own. Keep, edit or remove them.
					</p>
				)}
				{editing && (
					<>
						<Field label="Title">
							<input
								value={brief.title}
								onChange={(event) =>
									setBrief({ ...brief, title: event.target.value })
								}
								className={`${CONTROL} w-full`}
							/>
						</Field>
						<div className="flex flex-wrap gap-3">
							<Field label="Size" hint={SIZE_HINT[brief.size]}>
								<select
									value={brief.size}
									onChange={(event) =>
										setBrief({
											...brief,
											size: pick(SIZE_HINT, event.target.value, brief.size),
										})
									}
									className={CONTROL}
								>
									<option value={BriefSize.Task}>Task</option>
									<option value={BriefSize.Goal}>Goal (planner)</option>
								</select>
							</Field>
							<Field
								label="Kind of work"
								hint="Advisory: the project's flow decides how it runs."
							>
								<select
									value={brief.flow}
									onChange={(event) =>
										setBrief({
											...brief,
											flow: pick(FLOW_LABEL, event.target.value, brief.flow),
										})
									}
									className={CONTROL}
								>
									{Object.values(PlanFlow).map((flow) => (
										<option key={flow} value={flow}>
											{FLOW_LABEL[flow]}
										</option>
									))}
								</select>
							</Field>
						</div>
						<Field
							label="Description"
							hint="Context a builder needs, written for someone who did not see the interview."
						>
							<textarea
								rows={5}
								value={brief.description}
								onChange={(event) =>
									setBrief({ ...brief, description: event.target.value })
								}
								className={AREA}
							/>
						</Field>
						<Field
							label="Goal"
							hint="The end state. Every later round is held to it."
						>
							<textarea
								rows={3}
								value={brief.contract.goal}
								onChange={(event) =>
									setBrief({
										...brief,
										contract: { ...brief.contract, goal: event.target.value },
									})
								}
								className={AREA}
							/>
						</Field>
						<Block title="Done when">
							<CriteriaEditor brief={brief} onChange={setBrief} />
						</Block>
						<Block title="Stays with you (gates)">
							<GatesEditor brief={brief} onChange={setBrief} />
						</Block>
						<BriefRunbook
							brief={brief}
							onChange={setBrief}
							accept={accept}
							onAccept={setAccept}
						/>
						<Block title="Boundaries">
							<LinesField
								label="Out of scope"
								hint="One per line."
								lines={brief.contract.outOfScope}
								onChange={(outOfScope) =>
									setBrief({
										...brief,
										contract: { ...brief.contract, outOfScope },
									})
								}
							/>
							<LinesField
								label="Assumptions"
								hint="Decisions made for you, one per line. Strike what is wrong."
								lines={brief.contract.assumptions}
								onChange={(assumptions) =>
									setBrief({
										...brief,
										contract: { ...brief.contract, assumptions },
									})
								}
							/>
						</Block>
					</>
				)}
			</div>
			<footer className="flex flex-col gap-2 border-t border-border p-3">
				{problems.length > 0 && (
					<details className="text-xs text-amber-400">
						<summary className="cursor-pointer select-none">
							{problems.length} thing{problems.length === 1 ? "" : "s"} to fix
							before approving
						</summary>
						<ul className="mt-1 list-disc pl-4">
							{problems.map((problem) => (
								<li key={problem}>{problem}</li>
							))}
						</ul>
					</details>
				)}
				{asking && (
					<div className="flex flex-col gap-2">
						<textarea
							aria-label="What should change"
							placeholder="What should the interviewer change or look at again?"
							rows={3}
							value={comment}
							onChange={(event) => setComment(event.target.value)}
							className={AREA}
						/>
						<div className="flex justify-end gap-2">
							<Button tone="ghost" onClick={() => setAsking(false)}>
								Cancel
							</Button>
							<Button
								tone="primary"
								loading={intake.busy === "revise"}
								disabled={comment.trim() === "" || !idle}
								onClick={() => void intake.revise(comment.trim())}
							>
								Send to the interviewer
							</Button>
						</div>
					</div>
				)}
				<label className="flex items-center gap-2 text-xs">
					<span className="text-muted-foreground">Create in</span>
					<select
						aria-label="Create in project"
						value={target ?? ""}
						disabled={!idle}
						onChange={(event) => setCreateIn(event.target.value)}
						className="min-w-0 flex-1 rounded-md border border-border bg-transparent px-2 py-1 text-xs"
					>
						{target === null && (
							<option value="">No project can take it</option>
						)}
						{options.map((item) => (
							<option
								key={item.value}
								value={item.value}
								disabled={item.disabled}
								title={item.reason ?? undefined}
							>
								{item.label}
							</option>
						))}
					</select>
				</label>
				<div className="flex flex-wrap items-center gap-2">
					<Button
						tone="primary"
						loading={saving}
						disabled={problems.length > 0 || !idle || target === null}
						title={
							target === null
								? "No project can take this brief: its flow needs planning or git"
								: "Create the task in the backlog. Nothing starts."
						}
						onClick={() =>
							void intake.approve(
								brief,
								accept,
								target !== props.interviewProject
									? (target ?? undefined)
									: undefined,
							)
						}
					>
						Approve → backlog
					</Button>
					<Button disabled={!idle} onClick={() => setEditing(!editing)}>
						{editing ? "Back to reading" : "Edit"}
					</Button>
					<Button disabled={!idle || asking} onClick={() => setAsking(true)}>
						Ask more
					</Button>
					<ConfirmButton
						confirm
						label="Discard brief"
						consequence="The interview and its draft brief are thrown away. This cannot be undone."
						tone="ghost"
						className="ml-auto"
						disabled={!idle}
						onClick={() => void intake.discard()}
					/>
				</div>
			</footer>
		</div>
	);
};
