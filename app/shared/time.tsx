import { relativeTime } from "../../src/ui/index.js";

export const formatTime = (at: number | string) =>
	new Date(at).toLocaleString(undefined, {
		month: "short",
		day: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});

// "2h ago", with the absolute time on hover.
export const RelativeTime = (props: { at: number }) => (
	<time
		dateTime={new Date(props.at).toISOString()}
		title={formatTime(props.at)}
	>
		{relativeTime(props.at, Date.now())}
	</time>
);
