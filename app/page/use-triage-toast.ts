import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { runEnded, triageLine } from "../../src/ui/index.js";
import type { useTriageRun } from "./use-triage.js";

// A toast when a run of «Найти незаконченное» ends, with «Итог» to open its summary; the line itself stays
// only in the «⋯» menu.
export const useTriageToast = (
	triage: ReturnType<typeof useTriageRun>,
	openSummary: () => void,
) => {
	const was = useRef(false);

	useEffect(() => {
		const ended = runEnded(was.current, triage.running);

		was.current = triage.running;

		const line = triageLine(triage.run);

		if (ended && line) {
			toast.info(line, { action: { label: "Итог", onClick: openSummary } });
		}
	}, [triage.running, triage.run, openSummary]);
};
