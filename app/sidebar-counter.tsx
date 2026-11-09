import { useAttention } from "./shared/index.js";

// Sidebar accessory on the Gaffer row: how many tasks need a human now and how many wait
// for review. Counts current state, not unread events; renders nothing when both are zero.
export const SidebarCounter = () => {
	const { attention } = useAttention();

	if (
		!attention ||
		(attention.needsHuman === 0 &&
			attention.review === 0 &&
			attention.prOpen === 0)
	) {
		return null;
	}

	const { needsHuman, prOpen } = attention;
	// A pull request that waits for its check is a review too, just later in the flow.
	const review = attention.review + prOpen;
	const title = [
		needsHuman > 0
			? `${needsHuman} need${needsHuman === 1 ? "s" : ""} a human`
			: null,
		attention.review > 0 ? `${attention.review} in review` : null,
		prOpen > 0 ? `${prOpen} PR to check` : null,
	]
		.filter(Boolean)
		.join(" · ");

	return (
		<span
			className="flex items-center gap-1.5 text-xs tabular-nums"
			title={title}
		>
			{needsHuman > 0 && (
				<span className="font-medium text-destructive">{needsHuman}</span>
			)}
			{review > 0 && <span className="text-muted-foreground">{review}</span>}
		</span>
	);
};
