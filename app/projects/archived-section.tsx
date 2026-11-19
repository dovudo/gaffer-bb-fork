import { useRpc } from "@get-bb/plugin-sdk/app";
import type { ReactNode } from "react";
import type { rpcContract } from "../../src/board/index.js";
import type { Tracker } from "../../src/board/ui.js";
import { canDelete, deleteBlock } from "../../src/ui/index.js";
import { Button, ConfirmButton } from "../shared/index.js";
import { useGuard } from "./use-guard.js";

const ArchivedRow = (props: {
	tracker: Tracker;
	color: string;
	changed: () => void;
}) => {
	const rpc = useRpc<typeof rpcContract>();
	const { busy, note, guard } = useGuard(props.changed);
	const { tracker } = props;
	const allowed = canDelete(tracker);
	const count = tracker.taskCount ?? 0;

	return (
		<li className="flex flex-col gap-1 rounded border border-border px-2 py-1.5">
			<div className="flex flex-wrap items-center gap-2">
				<span
					aria-hidden
					className="size-2.5 shrink-0 rounded-full opacity-60"
					style={{ backgroundColor: props.color }}
				/>
				<span className="text-muted-foreground">{tracker.projectName}</span>
				<span className="font-mono text-muted-foreground">
					{tracker.prefix}
				</span>
				<span className="text-muted-foreground">
					{count} task{count === 1 ? "" : "s"} kept
				</span>
				<span className="ml-auto flex items-center gap-1">
					<Button
						tone="ghost"
						loading={busy}
						onClick={() =>
							guard(() =>
								rpc.call("projectArchive", {
									tracker: tracker.id,
									archived: false,
								}),
							)
						}
					>
						Restore
					</Button>
					{allowed && (
						<ConfirmButton
							confirm
							tone="danger"
							label="Delete project"
							consequence="The project and its tasks are removed from Gaffer for good. Its bb project and repository are not touched."
							disabled={busy}
							title="Delete this project; its bb project is not touched"
							onClick={() =>
								guard(() => rpc.call("projectDelete", { tracker: tracker.id }))
							}
						/>
					)}
				</span>
			</div>
			{!allowed && (
				<p className="text-muted-foreground">{deleteBlock(tracker)}</p>
			)}
			{note && (
				<p role="alert" className="text-destructive">
					{note}
				</p>
			)}
		</li>
	);
};

// The Archived disclosure: each project with Restore, and Delete only when the project has no task.
export const ArchivedSection = (props: {
	trackers: readonly Tracker[];
	colorOf: (tracker: Tracker) => string;
	changed: () => void;
}): ReactNode =>
	props.trackers.length === 0 ? null : (
		<details className="text-xs">
			<summary className="cursor-pointer select-none text-muted-foreground hover:text-foreground">
				Archived ({props.trackers.length})
			</summary>
			<ul className="mt-2 flex flex-col gap-1.5">
				{props.trackers.map((tracker) => (
					<ArchivedRow
						key={tracker.id}
						tracker={tracker}
						color={props.colorOf(tracker)}
						changed={props.changed}
					/>
				))}
			</ul>
		</details>
	);
