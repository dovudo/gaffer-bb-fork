import { Priority } from "../../../src/board/ui.js";
import { PRIORITIES } from "../../../src/ui/index.js";
import { FilterMenu, PriorityIcon } from "../../shared/index.js";

export const PriorityPicker = (props: {
	priority: Priority;
	onPick: (priority: Priority) => void;
}) => {
	return (
		<FilterMenu
			label="Priority"
			value={props.priority}
			options={PRIORITIES.map((item) => ({
				value: item,
				label: item,
				icon: <PriorityIcon priority={item} />,
			}))}
			onPick={(value) => {
				const next = Object.values(Priority).find((item) => item === value);

				if (next && next !== props.priority) {
					props.onPick(next);
				}
			}}
		/>
	);
};
