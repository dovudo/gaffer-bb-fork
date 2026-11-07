import { useState } from "react";
import { Button, CONTROL } from "../shared/index.js";

// "New task" opens a title field; Enter creates the task, Escape closes the field.
export const NewTask = (props: {
	onCreate: (title: string) => Promise<void>;
}) => {
	const [title, setTitle] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	if (title === null) {
		return <Button onClick={() => setTitle("")}>New task</Button>;
	}

	return (
		<form
			className="flex items-center gap-1"
			onSubmit={(event) => {
				event.preventDefault();

				if (title.trim() === "") {
					return;
				}

				setBusy(true);
				void props
					.onCreate(title)
					.then(() => setTitle(null))
					.finally(() => setBusy(false));
			}}
		>
			<input
				// biome-ignore lint/a11y/noAutofocus: the field opens on a click and should take the typing
				autoFocus
				aria-label="New task title"
				placeholder="Title"
				value={title}
				onChange={(event) => setTitle(event.target.value)}
				onKeyDown={(event) => event.key === "Escape" && setTitle(null)}
				className={`${CONTROL} w-56`}
			/>
			<Button
				type="submit"
				tone="primary"
				loading={busy}
				disabled={title.trim() === ""}
			>
				Create
			</Button>
		</form>
	);
};
