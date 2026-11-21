import type { BoardRow } from "../../src/board/ui.js";
import {
	activateOnKey,
	ClampedText,
	PriorityIcon,
	ProjectTagChip,
	type SelectionProps,
	StatusIcon,
	useProjects,
} from "../shared/index.js";

// The row's keyboard button. Its ::after covers the whole row, so a click anywhere opens
// it; the chips are positioned siblings that paint above the cover.
export const RowButton = (
	props: {
		row: BoardRow;
		stageIcon: string;
		stageTitle: string;
		selected: boolean;
	} & Pick<SelectionProps, "onOpen">,
) => {
	const { row } = props;
	const projects = useProjects();
	const tag = projects.all ? projects.tagOf(row.tracker) : undefined;

	return (
		<button
			type="button"
			data-card={row.key}
			aria-current={props.selected || undefined}
			onClick={() => props.onOpen(row.key)}
			onKeyDown={activateOnKey(() => props.onOpen(row.key))}
			className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 self-stretch rounded-sm text-left after:absolute after:inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
		>
			<PriorityIcon priority={row.priority} />
			{tag && <ProjectTagChip tag={tag} />}
			<span className="w-16 shrink-0 font-mono text-xs text-muted-foreground">
				{row.key}
			</span>
			<StatusIcon icon={props.stageIcon} title={props.stageTitle} />
			<ClampedText
				text={row.title}
				clamp="truncate"
				className="min-w-0 flex-1"
				inControl
			/>
		</button>
	);
};
