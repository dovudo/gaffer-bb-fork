import { useRpc } from "@get-bb/plugin-sdk/app";
import { useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import type { Tracker } from "../../src/board/ui.js";
import { relinkChoices } from "../../src/ui/index.js";
import { Button, CONTROL, messageOf } from "../shared/index.js";
import { useBbProjects } from "./use-bb-projects.js";

// Relink: pick one of the user's bb projects and link the project to it. A refusal (a task at work, a bb
// project bb cannot read) is shown as the server wrote it; a warning of a successful link too.
export const RelinkControl = (props: {
	tracker: Pick<Tracker, "id" | "prefix" | "projectId">;
	onLinked: () => void;
}) => {
	const rpc = useRpc<typeof rpcContract>();
	const [open, setOpen] = useState(false);
	const [pick, setPick] = useState("");
	const [busy, setBusy] = useState(false);
	const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
	const bb = useBbProjects(open);
	const choices = relinkChoices(bb.projects ?? [], props.tracker.projectId);

	const link = () => {
		setBusy(true);
		setNote(null);
		rpc
			.call("projectLink", { tracker: props.tracker.id, bbProjectId: pick })
			.then((result) => {
				if (result.warning) {
					setNote({ text: result.warning, bad: false });
				} else {
					setOpen(false);
				}

				props.onLinked();
			})
			.catch((cause: unknown) => setNote({ text: messageOf(cause), bad: true }))
			.finally(() => setBusy(false));
	};

	return (
		<div className="flex flex-col gap-1">
			<Button tone="ghost" aria-expanded={open} onClick={() => setOpen(!open)}>
				Relink
			</Button>
			{open && (
				<div className="flex flex-wrap items-center gap-2">
					<select
						aria-label={`bb project for ${props.tracker.prefix}`}
						value={pick}
						onChange={(event) => setPick(event.target.value)}
						className={`${CONTROL} max-w-64`}
					>
						<option value="">Pick a bb project</option>
						{choices.map((choice) => (
							<option
								key={choice.id}
								value={choice.id}
								disabled={choice.current}
							>
								{choice.label}
							</option>
						))}
					</select>
					<Button
						tone="primary"
						loading={busy}
						disabled={pick === ""}
						onClick={link}
					>
						Link
					</Button>
					{bb.error && (
						<span role="alert" className="text-xs text-destructive">
							{bb.error}
						</span>
					)}
				</div>
			)}
			{note && (
				<p
					role="alert"
					className={`max-w-xl text-xs ${note.bad ? "text-destructive" : "text-amber-400"}`}
				>
					{note.text}
				</p>
			)}
		</div>
	);
};
