import { CheckKind, isWant } from "../../src/contract/index.js";
import type { Brief } from "../../src/intake/types.js";
import {
	addCriterion,
	editCriterion,
	priorityLabel,
	removeCriterion,
	togglePriority,
} from "../../src/ui/index.js";
import { Button, CONTROL } from "../shared/index.js";
import { AREA } from "./fields.js";

const KIND_LABEL: Record<CheckKind, string> = {
	[CheckKind.Command]: "Run a command",
	[CheckKind.Inspect]: "Read files, logs or a page",
	[CheckKind.Owner]: "Only you can confirm",
};

// The criteria of the brief: each is a claim that is true or false and how the evaluator will check it.
// The ones the interviewer added on its own initiative are marked until the person edits or removes them.
export const CriteriaEditor = (props: {
	brief: Brief;
	onChange: (brief: Brief) => void;
}) => {
	const { brief, onChange } = props;

	return (
		<div className="flex flex-col gap-2">
			<ol className="flex flex-col gap-2">
				{brief.contract.criteria.map((item, index) => {
					const proposed = brief.proposedCriteria.includes(item.id);

					return (
						<li
							key={item.id}
							className="flex flex-col gap-1.5 rounded-md border border-border bg-background p-2"
						>
							<div className="flex items-center gap-2 text-[11px] text-muted-foreground">
								<code>{item.id}</code>
								{proposed && (
									<span
										title="The interviewer added this on its own. Keep, edit or remove it."
										className="rounded-full bg-amber-400/10 px-1.5 py-px font-medium text-amber-400"
									>
										Added by the interviewer
									</span>
								)}
								<Button
									tone="ghost"
									className="ml-auto"
									aria-pressed={isWant(item)}
									title="Must: done needs it. Want: judged and reported, never blocks done."
									aria-label={`Priority of ${item.id}: ${priorityLabel(item)}. Click to change`}
									onClick={() => onChange(togglePriority(brief, index))}
								>
									{priorityLabel(item)}
								</Button>
								<Button
									tone="ghost"
									aria-label={`Remove criterion ${item.id}`}
									onClick={() => onChange(removeCriterion(brief, index))}
								>
									Remove
								</Button>
							</div>
							<textarea
								aria-label={`Criterion ${item.id}`}
								placeholder="One claim that is either true or false"
								rows={2}
								value={item.text}
								onChange={(event) =>
									onChange(
										editCriterion(brief, index, { text: event.target.value }),
									)
								}
								className={AREA}
							/>
							<div className="flex flex-wrap gap-2">
								<select
									aria-label={`How ${item.id} is checked`}
									value={item.check.kind}
									onChange={(event) =>
										onChange(
											editCriterion(brief, index, {
												check: {
													...item.check,
													kind:
														Object.values(CheckKind).find(
															(kind) => kind === event.target.value,
														) ?? item.check.kind,
												},
											}),
										)
									}
									className={CONTROL}
								>
									{Object.values(CheckKind).map((kind) => (
										<option key={kind} value={kind}>
											{KIND_LABEL[kind]}
										</option>
									))}
								</select>
								<input
									aria-label={`Check for ${item.id}`}
									placeholder="Exactly what to run or read, and what passes"
									value={item.check.how}
									onChange={(event) =>
										onChange(
											editCriterion(brief, index, {
												check: { ...item.check, how: event.target.value },
											}),
										)
									}
									className={`${CONTROL} min-w-0 flex-1`}
								/>
							</div>
						</li>
					);
				})}
			</ol>
			<Button
				className="self-start"
				onClick={() => onChange(addCriterion(brief))}
			>
				Add criterion
			</Button>
		</div>
	);
};
