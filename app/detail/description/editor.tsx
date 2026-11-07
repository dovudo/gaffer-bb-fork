import { useState } from "react";
import { Button } from "../../shared/index.js";
import { useTaskActions } from "../task-actions/index.js";

export const DescriptionEditor = (props: {
	initial: string;
	onDone: () => void;
}) => {
	const actions = useTaskActions();
	const [text, setText] = useState(props.initial);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const save = async () => {
		setBusy(true);
		setError(null);

		try {
			const message = await actions.editDescription(text);

			setError(message);

			if (message === null) {
				props.onDone();
			}
		} finally {
			setBusy(false);
		}
	};

	return (
		<form
			className="space-y-2"
			onSubmit={(event) => {
				event.preventDefault();
				void save();
			}}
		>
			<textarea
				// biome-ignore lint/a11y/noAutofocus: the field opens on a click or key press and should take the typing
				autoFocus
				value={text}
				onChange={(event) => setText(event.target.value)}
				aria-label="Task description"
				className="h-40 w-full rounded-md border border-border bg-background p-2 font-mono text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
			/>
			<div className="flex gap-2">
				<Button type="submit" tone="primary" loading={busy} disabled={busy}>
					Save
				</Button>
				<Button tone="ghost" disabled={busy} onClick={props.onDone}>
					Cancel
				</Button>
			</div>
			{error && <p className="text-xs text-destructive">{error}</p>}
		</form>
	);
};
