import type { LayoutColumn } from "../../../src/board/ui.js";
import { FilterMenu, StatusIcon } from "../../shared/index.js";

// The status chip as a menu, like the priority one: the current stage and the columns a drag could land in.
export const StatusPicker = (props: {
	stage: string;
	title: string;
	icon: string;
	moves: readonly LayoutColumn[];
	onPick: (stage: string) => void;
}) => (
	<FilterMenu
		label="Status"
		value={props.stage}
		options={[
			{
				value: props.stage,
				label: props.title,
				icon: <StatusIcon icon={props.icon} title={props.title} />,
			},
			...props.moves.map((column) => ({
				value: column.stage,
				label: column.title,
				icon: <StatusIcon icon={column.icon} title={column.title} />,
			})),
		]}
		onPick={(stage) => {
			if (stage !== props.stage) {
				props.onPick(stage);
			}
		}}
	/>
);
