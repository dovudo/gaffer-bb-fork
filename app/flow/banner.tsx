import { bannerOf } from "../../src/ui/index.js";
import { useFlowStats } from "../shared/index.js";

// One calm line above the board and the list, only while a lane stands out (ADR 0061). "Show them" applies
// the attention filter; it is absent when the filter is already on.
export const FlowBanner = (props: {
	attentionOn: boolean;
	onShow: () => void;
}) => {
	const banner = bannerOf(useFlowStats()?.bottleneck ?? null);

	if (banner === null) {
		return null;
	}

	return (
		<p
			role="status"
			className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-1.5 text-xs text-muted-foreground"
		>
			<span>{banner.text}</span>
			{banner.link !== null && !props.attentionOn && (
				<button
					type="button"
					onClick={props.onShow}
					className="rounded text-amber-500 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					{banner.link}
				</button>
			)}
		</p>
	);
};
