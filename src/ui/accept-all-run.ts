// Applies the rows of «Принять все рекомендации» one after another (ADR 0074): each row's result is reported as
// it ends, and a refusal or an error never stops the rows after it.
import { acceptRefusal } from "./accept-refusal.js";

export enum AcceptState {
	Running = "running",
	Done = "done",
	Refused = "refused",
}

export type AcceptResult =
	| { state: AcceptState.Running | AcceptState.Done }
	// `reason` in plain Russian (acceptRefusal); `raw`: the refusal as it came, kept for tests and logs.
	| { state: AcceptState.Refused; reason: string; raw: string };

const refused = (message: string): AcceptResult => ({
	state: AcceptState.Refused,
	reason: acceptRefusal(message),
	raw: message,
});

// `run` answers one row: null when it went through, else the refusal in words; a throw counts as a refusal.
export const applyInOrder = async <Item>(
	items: readonly Item[],
	run: (item: Item) => Promise<string | null>,
	report: (item: Item, result: AcceptResult) => void,
) => {
	for (const item of items) {
		report(item, { state: AcceptState.Running });

		try {
			const refusal = await run(item);

			report(
				item,
				refusal === null ? { state: AcceptState.Done } : refused(refusal),
			);
		} catch (cause) {
			report(
				item,
				refused(cause instanceof Error ? cause.message : String(cause)),
			);
		}
	}
};
