import { useRpc } from "@get-bb/plugin-sdk/app";
import { type ReactNode, useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import { relinkChoices } from "../../src/ui/index.js";
import { Button, CONTROL } from "../shared/index.js";
import { useBbProjects } from "./use-bb-projects.js";
import { useGuard } from "./use-guard.js";

// New project: a name, an optional key prefix (derived from the name when empty) and the bb project the agents
// run in, picked from the user's own. The server validates the prefix as `project create` does.
export const NewProjectForm = (props: { changed: () => void }): ReactNode => {
	const rpc = useRpc<typeof rpcContract>();
	const [open, setOpen] = useState(false);
	const [name, setName] = useState("");
	const [prefix, setPrefix] = useState("");
	const [bbProjectId, setBbProjectId] = useState("");
	const bb = useBbProjects(open);
	const { busy, note, guard } = useGuard(() => {
		setOpen(false);
		setName("");
		setPrefix("");
		setBbProjectId("");
		props.changed();
	});
	const choices = relinkChoices(bb.projects ?? [], "");

	if (!open) {
		return (
			<div>
				<Button onClick={() => setOpen(true)}>New project</Button>
			</div>
		);
	}

	return (
		<form
			aria-label="New project"
			className="flex flex-col gap-2 rounded border border-border p-2"
			onSubmit={(event) => {
				event.preventDefault();
				guard(() =>
					rpc.call("projectCreate", {
						name,
						...(prefix.trim() === "" ? {} : { prefix: prefix.trim() }),
						bbProjectId,
					}),
				);
			}}
		>
			<div className="flex flex-wrap gap-2">
				<label className="flex flex-col gap-1">
					Name
					<input
						// biome-ignore lint/a11y/noAutofocus: the form appears on a click and takes the typing
						autoFocus
						required
						value={name}
						onChange={(event) => setName(event.target.value)}
						className={`${CONTROL} w-48`}
					/>
				</label>
				<label className="flex flex-col gap-1">
					Prefix (optional)
					<input
						value={prefix}
						placeholder="from the name"
						maxLength={10}
						onChange={(event) => setPrefix(event.target.value.toUpperCase())}
						className={`${CONTROL} w-28 font-mono`}
					/>
				</label>
				<label className="flex flex-col gap-1">
					bb project
					<select
						required
						value={bbProjectId}
						onChange={(event) => setBbProjectId(event.target.value)}
						className={`${CONTROL} max-w-64`}
					>
						<option value="">Pick a bb project</option>
						{choices.map((choice) => (
							<option key={choice.id} value={choice.id}>
								{choice.label}
							</option>
						))}
					</select>
				</label>
			</div>
			{(bb.error ?? note) && (
				<p role="alert" className="text-destructive">
					{bb.error ?? note}
				</p>
			)}
			<div className="flex gap-2">
				<Button
					type="submit"
					tone="primary"
					loading={busy}
					disabled={name.trim() === "" || bbProjectId === ""}
				>
					Create
				</Button>
				<Button tone="ghost" onClick={() => setOpen(false)}>
					Cancel
				</Button>
			</div>
		</form>
	);
};
