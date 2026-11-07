import { useAttention } from "./shared/index.js";

// Sidebar accessory on the Gaffer row: how many tasks need a human now and how many wait
// for review. Counts current state, not unread events; renders nothing when both are zero.
export const SidebarCounter = () => {
	const { attention } = useAttention();

	if (!attention || (attention.needsHuman === 0 && attention.review === 0)) {
		return null;
	}

	const { needsHuman, review } = attention;
	const title = [
		needsHuman > 0
			? `${needsHuman} need${needsHuman === 1 ? "s" : ""} a human`
			: null,
		review > 0 ? `${review} in review` : null,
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
