import { isAllTracker, type Tracker } from "../../src/board/ui.js";
import { isBbMissing, PICKER_MISSING } from "../../src/ui/index.js";
import type { FilterOption, ProjectTag } from "../shared/index.js";

const Dot = (props: { color: string }) => (
	<span
		aria-hidden
		className="size-2.5 shrink-0 rounded-full"
		style={{ backgroundColor: props.color }}
	/>
);

// A project picker entry: "All projects", or the project's colour, name and key prefix; the hint names the
// bb project it is linked to.
export const projectOption =
	(tags: readonly ProjectTag[]) =>
	(tracker: Tracker): FilterOption => {
		if (isAllTracker(tracker.id)) {
			return { value: tracker.id, label: tracker.projectName };
		}

		const tag = tags.find((item) => item.id === tracker.id);
		const unset = tracker.configured === false ? " · not set up" : "";
		const where = tracker.machine?.id ? ` · ${tracker.machine.name}` : "";
		const missing = isBbMissing(tracker) ? ` ${PICKER_MISSING}` : "";

		return {
			value: tracker.id,
			label: `${tracker.projectName} · ${tracker.prefix}${missing}`,
			hint: `bb: ${tracker.projectId}${where}${unset}`,
			...(tag ? { icon: <Dot color={tag.color} /> } : {}),
		};
	};
