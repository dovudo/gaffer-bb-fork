import { moveRefusalIn } from "../../src/ui/index.js";
import { useBoardLayout } from "../shared/index.js";
import { ColumnCards } from "./column-cards.js";
import { dropHandlers } from "./column-drop.js";
import { ColumnHeader } from "./column-header.js";
import type { ColumnProps } from "./column-props.js";

const surfaceClass = (props: ColumnProps, dimmed: boolean) => {
	const width = props.collapsed ? "w-10" : "w-72";
	const tone =
		props.state.over === props.column.stage
			? "bg-accent ring-1 ring-ring"
			: "bg-muted/30";

	return `flex shrink-0 flex-col rounded-lg transition-[opacity,width] ${width} ${dimmed ? "opacity-35" : ""} ${tone}`;
};

// One board column: a drop target that dims and explains itself while a refused drag hovers.
export const BoardColumn = (props: ColumnProps) => {
	const { column, state } = props;
	const { drag } = state;
	const layout = useBoardLayout();
	const target = state.allowed(column.stage);
	const dimmed = drag !== null && !target && column.stage !== drag.from;
	const { title } = column;

	return (
		<section
			aria-label={title}
			title={
				dimmed && drag
					? (moveRefusalIn(layout, drag.from, column.stage, drag) ?? undefined)
					: undefined
			}
			{...dropHandlers(props, target, layout)}
			className={surfaceClass(props, dimmed)}
		>
			<ColumnHeader
				icon={column.icon}
				title={title}
				count={props.rows.length}
				collapsed={props.collapsed}
				onToggle={props.onToggle}
			/>
			{!props.collapsed && <ColumnCards {...props} />}
		</section>
	);
};
