import type { ReactNode } from "react";
import { linkView } from "../../src/ui/index.js";

// Read-only: the bb project the project is linked to and the machine it runs on. The link changes only with
// the CLI command shown (ADR 0049); the machine is edited in the form below.
export const LinkInfo = (props: {
	prefix: string;
	bbProjectId: string | null;
	machineId: string | null | undefined;
}): ReactNode => {
	const view = linkView(props);

	return (
		<dl className="flex max-w-2xl flex-col gap-1 text-xs">
			<div className="flex gap-2">
				<dt className="text-muted-foreground">Linked bb project</dt>
				<dd className="font-mono">{view.bbProject}</dd>
			</div>
			<div className="flex gap-2">
				<dt className="text-muted-foreground">Runs on</dt>
				<dd className="font-mono">{view.machine}</dd>
			</div>
			<p className="text-muted-foreground">
				To link another bb project, run{" "}
				<code className="font-mono">{view.command}</code>
			</p>
		</dl>
	);
};
