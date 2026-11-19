import { useState } from "react";
import { MarkdownBody } from "../../shared/index.js";

/** Details longer than this fold behind "show details". */
const SHORT_DETAIL = 90;

export const Fold = (props: { text: string }) => {
	const [open, setOpen] = useState(false);

	if (props.text.length <= SHORT_DETAIL && !props.text.includes("\n")) {
		return (
			<div className="text-muted-foreground">
				<MarkdownBody source={props.text} />
			</div>
		);
	}

	return (
		<div>
			<button
				type="button"
				className="rounded text-[11px] text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
				onClick={() => setOpen(!open)}
			>
				{open ? "hide details" : "show details"}
			</button>
			{open && (
				<div className="mt-1 rounded border border-border bg-muted/50 p-2">
					<MarkdownBody source={props.text} />
				</div>
			)}
		</div>
	);
};
