import { useRpc } from "@get-bb/plugin-sdk/app";
import { type ReactNode, useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import type { Tracker } from "../../src/board/ui.js";
import {
	countsText,
	healthBadge,
	isHermesProject,
} from "../../src/ui/index.js";
import { Button, CONTROL, useProjects } from "../shared/index.js";
import { HealthBadgeView } from "./health-badge.js";
import { RelinkControl } from "./relink.js";
import { useGuard } from "./use-guard.js";

// One active project: its colour, name, prefix, bb project and machine, health, counts, and the actions.
export const ProjectRow = (props: {
	tracker: Tracker;
	counts: { open: number; needYou: number } | undefined;
	color: string;
	changed: () => void;
	close: () => void;
}): ReactNode => {
	const rpc = useRpc<typeof rpcContract>();
	const { openSettings } = useProjects();
	const { tracker } = props;
	const [renaming, setRenaming] = useState<string | null>(null);
	const { busy, note, guard } = useGuard(props.changed);
	const fix = healthBadge(tracker.health)?.fix;
	const where = tracker.machine?.id ? tracker.machine.name : "this machine";
	// The Hermes project needs no bb project: nothing to link (ADR 0071).
	const hermes = isHermesProject(tracker);

	return (
		<li className="flex flex-col gap-1 rounded border border-border px-2 py-1.5">
			<div className="flex flex-wrap items-center gap-2">
				<span
					aria-hidden
					className="size-2.5 shrink-0 rounded-full"
					style={{ backgroundColor: props.color }}
				/>
				{renaming === null ? (
					<span className="font-medium">{tracker.projectName}</span>
				) : (
					<form
						className="flex items-center gap-1"
						onSubmit={(event) => {
							event.preventDefault();
							guard(async () => {
								await rpc.call("projectRename", {
									tracker: tracker.id,
									name: renaming,
								});
								setRenaming(null);
							});
						}}
					>
						<input
							// biome-ignore lint/a11y/noAutofocus: the field appears on a click and takes the typing
							autoFocus
							aria-label={`New name for ${tracker.prefix}`}
							value={renaming}
							onChange={(event) => setRenaming(event.target.value)}
							onKeyDown={(event) => event.key === "Escape" && setRenaming(null)}
							className={`${CONTROL} w-48`}
						/>
						<Button type="submit" tone="primary" loading={busy}>
							Save
						</Button>
					</form>
				)}
				<span className="font-mono text-muted-foreground">
					{tracker.prefix}
				</span>
				<HealthBadgeView health={tracker.health} />
				<span className="ml-auto text-muted-foreground">
					{countsText(props.counts)}
				</span>
			</div>
			{hermes ? (
				<p className="text-muted-foreground">
					Cards from Hermes' review · no bb project needed
				</p>
			) : (
				<p className="text-muted-foreground">
					bb: <span className="font-mono">{tracker.projectId}</span> · on{" "}
					{where}
				</p>
			)}
			{fix && <p className="text-muted-foreground">{fix}</p>}
			<div className="flex flex-wrap items-start gap-1">
				<Button
					tone="ghost"
					onClick={() =>
						setRenaming(renaming === null ? tracker.projectName : null)
					}
				>
					Rename
				</Button>
				{!hermes && (
					<RelinkControl tracker={tracker} onLinked={props.changed} />
				)}
				<Button
					tone="ghost"
					onClick={() => {
						openSettings(tracker.id);
						props.close();
					}}
				>
					Settings
				</Button>
				<Button
					tone="ghost"
					loading={busy}
					onClick={() =>
						guard(() =>
							rpc.call("projectArchive", {
								tracker: tracker.id,
								archived: true,
							}),
						)
					}
				>
					Archive
				</Button>
			</div>
			{note && (
				<p role="alert" className="text-destructive">
					{note}
				</p>
			)}
		</li>
	);
};
