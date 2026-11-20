import { ACCEPT_ALL, acceptAllShown } from "../../src/ui/index.js";
import { Button } from "../shared/index.js";
import { useAcceptAll } from "./provider.js";

type Row = {
	stage: string;
	briefQuestion?: string | undefined;
	hermes?: { line: string } | undefined;
};

// The Needs you header's «Принять все рекомендации»: shown once at least two waiting tasks recommend an answer.
export const AcceptAllButton = (props: { rows: readonly Row[] }) => {
	const open = useAcceptAll();

	return open && acceptAllShown(props.rows) ? (
		<Button tone="warning" className="shrink-0" onClick={open}>
			{ACCEPT_ALL}
		</Button>
	) : null;
};
