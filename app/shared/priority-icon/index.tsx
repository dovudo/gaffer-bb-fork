import { Bars } from "./bars.js";
import { PRIORITY_TITLE } from "./titles.js";

export { PRIORITY_TITLE };

const PRIORITY_BARS: Record<string, number> = { high: 3, medium: 2, low: 1 };

const Urgent = () => (
	<>
		<rect
			x="1"
			y="1"
			width="12"
			height="12"
			rx="3"
			className="fill-orange-400"
		/>
		<path
			d="M7 3.8v4M7 10.2v.01"
			className="stroke-background"
			strokeWidth="1.6"
			strokeLinecap="round"
		/>
	</>
);

const None = () => (
	<path
		d="M3 7h8"
		className="stroke-muted-foreground"
		strokeWidth="1.5"
		strokeLinecap="round"
		strokeDasharray="1.5 2"
	/>
);

// Three signal bars for high/medium/low, a filled square for urgent, a dash for none.
export const PriorityIcon = (props: { priority: string }) => {
	const title = PRIORITY_TITLE[props.priority] ?? props.priority;
	const bars = PRIORITY_BARS[props.priority] ?? 0;

	return (
		<svg
			role="img"
			aria-label={title}
			viewBox="0 0 14 14"
			className="size-3.5 shrink-0"
		>
			<title>{title}</title>
			{props.priority === "urgent" ? (
				<Urgent />
			) : bars === 0 ? (
				<None />
			) : (
				<Bars bars={bars} />
			)}
		</svg>
	);
};
