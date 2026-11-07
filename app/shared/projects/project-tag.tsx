import { type ProjectTag, tint } from "./project-color.js";

// The coloured project mark on a card or list row of the "all projects" board.
export const ProjectTagChip = (props: { tag: ProjectTag }) => {
	const { tag } = props;

	return (
		<span
			title={`${tag.name} · ${tag.bbProjectId}`}
			className="inline-flex items-center gap-1 rounded px-1 font-mono text-[10px] font-semibold text-foreground"
			style={{ backgroundColor: tint(tag.color, 22) }}
		>
			<span
				aria-hidden
				className="size-2 shrink-0 rounded-full"
				style={{ backgroundColor: tag.color }}
			/>
			{tag.prefix}
		</span>
	);
};
