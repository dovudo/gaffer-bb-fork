import { LabelChip } from "../../shared/index.js";
import type { Edit } from "../task-actions/index.js";
import { useLabels } from "./use-labels.js";

/** Label chips with a remove button each, and a small input that adds one on Enter. */
export const LabelEditor = (props: {
	labels: string[];
	locked: boolean;
	onChange: Edit<string[]>;
}) => {
	const { text, setText, error, add, change } = useLabels(
		props.labels,
		props.onChange,
	);

	return (
		<>
			{props.labels.map((label) => (
				<span key={label} className="inline-flex items-center gap-0.5">
					<LabelChip label={label} />
					{!props.locked && (
						<button
							type="button"
							aria-label={`Remove label ${label}`}
							title="Remove label"
							onClick={() =>
								void change(props.labels.filter((item) => item !== label))
							}
							className="rounded px-0.5 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						>
							×
						</button>
					)}
				</span>
			))}
			{!props.locked && (
				<input
					value={text}
					aria-label="Add label"
					placeholder="+ Add label"
					onChange={(event) => setText(event.target.value)}
					onKeyDown={(event) => {
						if (event.key === "Enter") {
							add();
						}
					}}
					className="h-6 w-24 rounded-full border border-dashed border-border bg-transparent px-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
				/>
			)}
			{error && (
				<span className="basis-full text-xs text-destructive">{error}</span>
			)}
		</>
	);
};
