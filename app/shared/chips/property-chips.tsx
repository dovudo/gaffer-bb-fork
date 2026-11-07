import { PRIORITY_TITLE, PriorityIcon } from "../priority-icon/index.js";
import { StatusIcon } from "../status-icon/index.js";
import { Chip } from "./chip.js";

// The stage's column icon and title, from the layout or the detail's stageIcon/stageTitle.
export const StatusChip = (props: { icon: string; title: string }) => (
	<Chip title="Status">
		<StatusIcon icon={props.icon} title={props.title} />
		{props.title}
	</Chip>
);

export const PriorityChip = (props: { priority: string }) => (
	<Chip title="Priority">
		<PriorityIcon priority={props.priority} />
		{PRIORITY_TITLE[props.priority] ?? props.priority}
	</Chip>
);
