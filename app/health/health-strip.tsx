import { useRpc } from "@get-bb/plugin-sdk/app";
import { useCallback, useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import { healthBlocking, healthLines } from "../../src/ui/index.js";
import { HealthPanel } from "./health-panel.js";
import { usePolled } from "./use-polled.js";

// One line above the board while the engine or a project machine is in trouble (ADR 0076); nothing when all is
// well. A click opens the machines' state and their last errors.
export const HealthStrip = () => {
	const rpc = useRpc<typeof rpcContract>();
	const read = useCallback(() => rpc.call("health", {}), [rpc]);
	const { value } = usePolled(read);
	const [open, setOpen] = useState(false);
	const lines = value ? healthLines(value) : [];

	if (value === null || lines.length === 0) {
		return null;
	}

	const tone = healthBlocking(value)
		? "border-red-500/40 bg-red-500/10"
		: "border-amber-400/40 bg-amber-400/10";

	return (
		<section
			role="status"
			aria-label="Состояние движка и машин"
			className={`mx-3 mt-2 rounded-md border px-3 py-1.5 ${tone}`}
		>
			<button
				type="button"
				aria-expanded={open}
				onClick={() => setOpen(!open)}
				className="flex w-full items-center gap-2 text-left text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
			>
				<span aria-hidden="true">{open ? "▾" : "▸"}</span>
				<span className="min-w-0 flex-1">{lines.join(" · ")}</span>
			</button>
			{open && <HealthPanel view={value} />}
		</section>
	);
};
