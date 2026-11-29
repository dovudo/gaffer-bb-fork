import { MarkdownBody } from "../shared/index.js";

// Where «В бэклог» would put a suggestion: the project's prefix, or amber «нет проекта» until one is picked.
export const InboxTargetChip = (props: {
	target: string | null;
	teamKey: string;
}) => (
	<span
		className={`w-20 shrink-0 truncate font-mono text-[11px] ${props.target ? "text-muted-foreground" : "text-amber-500"}`}
		title={
			props.target
				? `В бэклог проекта ${props.target}`
				: `Команда Linear ${props.teamKey} не связана с проектом: выберите его вверху`
		}
	>
		{props.target ? `→ ${props.target}` : "нет проекта"}
	</span>
);

// The issue's description as Linear has it, cut for a preview; the accepted task gets it whole.
export const InboxDescription = (props: { description: string }) => (
	<div className="ml-10 max-w-3xl py-1 text-muted-foreground">
		{props.description ? (
			<MarkdownBody source={props.description} />
		) : (
			<p className="text-[12px]">В Linear нет описания.</p>
		)}
	</div>
);
