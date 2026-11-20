import { useState } from "react";
import type { PlanViewData } from "../../../src/board/contract-plan.js";
import { Button, ConfirmButton, TaskLink } from "../../shared/index.js";

type PlanItem = PlanViewData["tasks"][number];

const touchesText = (touches: NonNullable<PlanItem["touches"]>) =>
	Array.isArray(touches) ? touches.join(", ") : "not known";

// One planned task: indented by its depth in the dependency chain; while the plan is editable the title and
// description can be changed and the task removed. A task others wait for is removed with rewiring, which
// gives them its own dependencies; the button says so.
export const PlanTaskRow = (props: {
	item: PlanItem;
	dependents: readonly string[];
	editable: boolean;
	busy: boolean;
	onTitle: (title: string) => void;
	onDescription: (description: string) => void;
	onRemove: (rewire: boolean) => void;
}) => {
	const { item, editable } = props;
	const [title, setTitle] = useState(item.title);
	const [text, setText] = useState(item.description);
	const [open, setOpen] = useState(false);

	return (
		<li
			className="rounded border border-border p-2"
			style={{ marginLeft: `${item.depth * 16}px` }}
		>
			<div className="flex flex-wrap items-center gap-2">
				<code className="text-[11px] text-muted-foreground">{item.ref}</code>
				{editable ? (
					<input
						aria-label={`Title ${item.ref}`}
						value={title}
						onChange={(event) => setTitle(event.target.value)}
						onBlur={() => title.trim() !== item.title && props.onTitle(title)}
						className="h-7 min-w-0 flex-1 rounded border border-border bg-transparent px-2 text-xs"
					/>
				) : (
					<span className="flex-1 font-medium">{item.title}</span>
				)}
				{item.key && <TaskLink taskKey={item.key} />}
				<span className="text-muted-foreground">{item.flow}</span>
			</div>
			{item.dependsOn.length > 0 && (
				<p className="mt-1 text-muted-foreground">
					waiting on: {item.dependsOn.join(", ")}
				</p>
			)}
			{item.touches && (
				<p
					className="mt-1 truncate text-muted-foreground"
					title={touchesText(item.touches)}
				>
					changes: {touchesText(item.touches)}
				</p>
			)}
			<ul className="mt-1 list-disc pl-4">
				{item.acceptance.map((line) => (
					<li key={line}>{line}</li>
				))}
			</ul>
			<div className="mt-1 flex flex-wrap items-center gap-2">
				<Button tone="ghost" onClick={() => setOpen(!open)}>
					{open ? "Hide description" : "Description"}
				</Button>
				{editable && (
					<ConfirmButton
						confirm={props.dependents.length > 0}
						tone="danger"
						disabled={props.busy}
						title={
							props.dependents.length > 0
								? `Depends on it: ${props.dependents.join(", ")}. They inherit its dependencies.`
								: "Remove the task from the plan"
						}
						label={
							props.dependents.length > 0 ? "Remove and reconnect" : "Remove"
						}
						consequence={`The task leaves the plan; ${props.dependents.join(", ")} inherit its dependencies.`}
						onClick={() => props.onRemove(props.dependents.length > 0)}
					/>
				)}
			</div>
			{open &&
				(editable ? (
					<textarea
						aria-label={`Description ${item.ref}`}
						rows={5}
						value={text}
						onChange={(event) => setText(event.target.value)}
						onBlur={() =>
							text.trim() !== item.description && props.onDescription(text)
						}
						className="mt-1 w-full rounded border border-border bg-transparent p-2 text-xs"
					/>
				) : (
					<p className="mt-1 whitespace-pre-wrap">{item.description}</p>
				))}
		</li>
	);
};
