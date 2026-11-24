import { type AcceptResult, AcceptState } from "../../src/ui/index.js";
import { Button } from "../shared/index.js";

// How the row's last run went: under way, or refused in plain words with «Повторить». An applied row has left
// the list.
export const AcceptResultLine = (props: {
	result: AcceptResult | undefined;
	busy: boolean;
	onRetry: () => void;
}) => {
	const { result } = props;

	if (result?.state === AcceptState.Running) {
		return <p className="text-muted-foreground">Применяю…</p>;
	}

	if (result?.state !== AcceptState.Refused) {
		return null;
	}

	return (
		<div className="flex flex-wrap items-center gap-2">
			<p className="min-w-0 flex-1 text-destructive">
				Не применено: {result.reason}
			</p>
			<Button disabled={props.busy} onClick={props.onRetry}>
				Повторить
			</Button>
		</div>
	);
};
