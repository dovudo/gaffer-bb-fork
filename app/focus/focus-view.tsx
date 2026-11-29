import { useMemo } from "react";
import { focusGroups, laneOfStage, shownStarts } from "../../src/ui/index.js";
import { DecideSection } from "./decide-section.js";
import { FocusEmpty } from "./empty.js";
import { RunningSection } from "./running-section.js";
import { useSnoozed } from "./snoozed.js";
import { StartSection } from "./start-section.js";
import type { FocusProps } from "./types.js";

// The Focus view (ADR 0091): what needs the owner's decision, what to start, what runs now. It shows every task of
// the project (or of all projects) shown; the toolbar's filters do not narrow it.
export const FocusView = (props: FocusProps) => {
	const { rows, layout } = props;
	const groups = useMemo(
		() => focusGroups(rows, (row) => laneOfStage(layout, row.stage)),
		[rows, layout],
	);
	const { snoozed, snooze, unsnooze } = useSnoozed(groups.start);
	const starts = shownStarts(groups.start, snoozed);
	const calm = groups.decide.length === 0 && starts.length === 0;

	return (
		<div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4">
			{calm && <FocusEmpty onBoard={props.onBoard} />}
			{groups.decide.length > 0 && (
				<DecideSection {...props} rows={groups.decide} />
			)}
			<StartSection
				rows={starts}
				snoozed={groups.start.length - starts.length}
				board={props.board}
				onOpen={props.onOpen}
				snooze={snooze}
				unsnooze={unsnooze}
			/>
			<RunningSection {...props} rows={groups.running} />
		</div>
	);
};
