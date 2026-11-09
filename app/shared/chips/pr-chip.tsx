import { useBbNavigate } from "@get-bb/plugin-sdk/app";
import { prChipText } from "../../../src/ui/index.js";

// The task's pull request as a link chip; it opens GitHub, not the card.
export const PrChip = (props: {
	pr: { url: string; number: number; state: string | null };
}) => {
	const navigate = useBbNavigate();
	const { pr } = props;

	return (
		<a
			href={pr.url}
			title={pr.url}
			className="whitespace-nowrap rounded border border-sky-400/50 px-1.5 font-mono text-[10.5px] leading-4 text-sky-400 hover:underline"
			onClick={(event) => {
				event.stopPropagation();

				if (navigate.openUrl(pr.url)) {
					event.preventDefault();
				}
			}}
		>
			{prChipText(pr)}
		</a>
	);
};
