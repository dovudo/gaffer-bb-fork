import { Button } from "../../shared/index.js";

export const RevertConfirm = (props: {
	range: { base: string; tip: string };
	busy: boolean;
	onConfirm: () => void;
	onCancel: () => void;
}) => {
	const { range, busy } = props;

	return (
		<>
			<p className="text-xs">
				Revert{" "}
				<span className="font-mono">
					{range.base.slice(0, 12)}..{range.tip.slice(0, 12)}
				</span>{" "}
				on the base branch? This pushes a revert commit to the base branch.
			</p>
			<div className="flex gap-2">
				<Button
					tone="warning"
					loading={busy}
					disabled={busy}
					onClick={props.onConfirm}
				>
					Confirm
				</Button>
				<Button tone="ghost" disabled={busy} onClick={props.onCancel}>
					Cancel
				</Button>
			</div>
		</>
	);
};
