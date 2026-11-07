import { useState } from "react";
import { Button } from "../shared/index.js";

// The description box; submit calls start with its text.
export const DescribeForm = (props: {
	pending: boolean;
	start: (description: string) => void;
}) => {
	const [text, setText] = useState("");

	return (
		<form
			className="flex flex-col items-start gap-2"
			onSubmit={(event) => {
				event.preventDefault();
				props.start(text);
			}}
		>
			<textarea
				aria-label="Flow description"
				placeholder="How work moves from idea to done…"
				value={text}
				onChange={(event) => setText(event.target.value)}
				className="h-28 w-full max-w-2xl rounded border border-border bg-transparent p-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
			/>
			<Button
				type="submit"
				loading={props.pending}
				disabled={text.trim() === ""}
			>
				Draft with an agent
			</Button>
		</form>
	);
};
