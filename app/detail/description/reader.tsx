import { useState } from "react";
import { Button, MarkdownBody } from "../../shared/index.js";

/** Past this, the description starts collapsed behind "Show more". */
const LONG_CHARS = 600;
const LONG_LINES = 12;
const LOCKED_HINT = "gaffer is working on it; edit it once it stops";

export const DescriptionReader = (props: {
	description: string;
	locked: boolean;
	onEdit: () => void;
}) => {
	const [expanded, setExpanded] = useState(false);
	const { description, locked } = props;
	const long =
		description.length > LONG_CHARS ||
		description.split("\n").length > LONG_LINES;

	return (
		<>
			{description.trim() ? (
				<div
					className={long && !expanded ? "max-h-40 overflow-hidden" : undefined}
				>
					<MarkdownBody source={description} />
				</div>
			) : (
				<p className="text-xs text-muted-foreground">No description.</p>
			)}
			<div className="flex flex-wrap items-center gap-2">
				{long && (
					<Button tone="ghost" onClick={() => setExpanded(!expanded)}>
						{expanded ? "Show less" : "Show more"}
					</Button>
				)}
				<Button
					tone="ghost"
					disabled={locked}
					title={locked ? LOCKED_HINT : undefined}
					onClick={props.onEdit}
				>
					Edit
				</Button>
				{locked && (
					<span className="text-xs text-muted-foreground">{LOCKED_HINT}</span>
				)}
			</div>
		</>
	);
};
