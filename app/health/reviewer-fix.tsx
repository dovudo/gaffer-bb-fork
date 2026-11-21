import { Button } from "../shared/index.js";

// Under the reviewer's notice: what to do about it, the last probe's failure, and «Проверить снова».
export const ReviewerFix = (props: {
	fix: string;
	error: string | null;
	busy: boolean;
	probe: () => void;
}) => (
	<div className="flex flex-wrap items-center gap-2 py-1">
		<p className="min-w-0 flex-1 text-muted-foreground">{props.fix}</p>
		{props.error && <p className="text-red-500">{props.error}</p>}
		<Button tone="ghost" loading={props.busy} onClick={props.probe}>
			Проверить снова
		</Button>
	</div>
);
