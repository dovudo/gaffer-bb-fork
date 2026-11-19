// The card's button row. With a radio list: "Ответить и продолжить" (or the picked action's own name) and
// "Решу позже". Without one: each option is a button, its consequence listed below. The row wraps, so a third
// button ("не спрашивай больше об этом") fits later.
import {
	type BriefOption,
	type DecisionBrief,
	submission,
	submitLabel,
} from "../../../src/ui/index.js";
import { Button, ConfirmButton } from "../../shared/index.js";
import { ConflictButtons } from "./conflict-buttons.js";
import type { BannerFacts, Busy } from "./types.js";
import { useRun } from "./use-run.js";

export const DecisionActions = (props: {
	facts: BannerFacts;
	brief: DecisionBrief;
	radios: boolean;
	selected: string | null;
	text: string;
	busy: string | null;
	onSubmit: () => void;
	onOption: (option: BriefOption) => void;
}) => {
	const { brief, busy } = props;
	const banner = useRun();
	const picked = brief.options.find((option) => option.id === props.selected);
	const buttons = props.radios ? [] : brief.options;
	const primaryId = brief.recommendedId ?? buttons[0]?.id;

	return (
		<div className="space-y-2">
			<div className="flex flex-wrap items-center gap-2">
				{props.radios && (
					<ConfirmButton
						confirm={picked?.confirm ?? false}
						label={submitLabel(brief, props.selected)}
						consequence={picked?.consequence}
						tone="primary"
						loading={busy === "submit"}
						disabled={
							busy !== null ||
							submission(brief, props.selected, props.text) === null
						}
						onClick={props.onSubmit}
					/>
				)}
				{buttons.map((option) => (
					<ConfirmButton
						key={option.id}
						confirm={option.confirm}
						label={option.label}
						consequence={option.consequence}
						tone={option.id === primaryId ? "primary" : "default"}
						loading={busy === option.id}
						disabled={busy !== null}
						title={option.consequence}
						onClick={() => props.onOption(option)}
					/>
				))}
				{brief.conflict && (
					<ConflictButtons
						facts={props.facts}
						busy={banner.busy}
						run={(which: Busy, action) => banner.run(which, action)}
					/>
				)}
				{brief.later && (
					<Button
						loading={busy === brief.later.id}
						disabled={busy !== null}
						title={brief.later.consequence}
						onClick={() => brief.later && props.onOption(brief.later)}
					>
						{brief.later.label}
					</Button>
				)}
			</div>
			{buttons.length > 0 && (
				<ul className="space-y-0.5 text-xs text-muted-foreground">
					{buttons.map((option) => (
						<li key={option.id}>
							{option.label} — {option.consequence}
						</li>
					))}
				</ul>
			)}
			{banner.error && (
				<p className="text-xs text-destructive">{banner.error}</p>
			)}
		</div>
	);
};
