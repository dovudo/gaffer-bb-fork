import {
	ACCEPT_ALL,
	applyTitle,
	countdownLine,
	progressLine,
	summaryLine,
} from "../../src/ui/index.js";
import { Phase } from "./types.js";
import type { useAccept } from "./use-accept.js";

type Accept = ReturnType<typeof useAccept>;

const ASK =
	"Уверены? Перед запуском перечитаю каждую задачу: изменившуюся не трону.";
const NOTHING = "Всё рекомендованное лучше решить самому — список ниже.";

const statusOf = (accept: Accept, count: number) => {
	if (accept.items === null) {
		return "Читаю карточки…";
	}

	if (accept.phase === Phase.Wait) {
		return countdownLine(accept.left ?? 0);
	}

	if (accept.phase === Phase.Run) {
		return accept.progress
			? progressLine(accept.progress.done, accept.progress.total)
			: "Применяю…";
	}

	if (accept.summary) {
		return summaryLine(accept.summary);
	}

	return count > 0 ? ASK : NOTHING;
};

// «Применю N рекомендаций», and under it «Уверены?», the countdown, the progress or the summary.
export const AcceptHead = (props: { accept: Accept; count: number }) => (
	<header className="space-y-1">
		<h2 className="text-sm font-semibold">
			{props.accept.items === null ? ACCEPT_ALL : applyTitle(props.count)}
		</h2>
		<p
			role="status"
			className={props.accept.summary ? "font-medium" : "text-muted-foreground"}
		>
			{statusOf(props.accept, props.count)}
		</p>
	</header>
);
