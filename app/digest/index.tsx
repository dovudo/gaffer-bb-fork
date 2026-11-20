import { useRpc } from "@get-bb/plugin-sdk/app";
import { useEffect, useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import type { DigestView } from "../../src/board/schema-digest.js";
import { DIGEST_BUTTON, sinceLabel } from "../../src/ui/index.js";
import { PANEL } from "../attention/panel-class.js";
import { Button, messageOf } from "../shared/index.js";
import { DigestSections } from "./sections.js";

// «Сводка» (ADR 0074): what happened since the last daily push or the owner's last look. Closing it counts as
// the look, so the next one starts from then.
const DigestPanel = (props: { onClose: () => void }) => {
	const rpc = useRpc<typeof rpcContract>();
	const [digest, setDigest] = useState<DigestView | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let open = true;

		rpc
			.call("digestGet", {})
			.then((next) => open && setDigest(next))
			.catch((cause) => open && setError(messageOf(cause)));

		return () => {
			open = false;
		};
	}, [rpc]);

	const close = () => {
		if (digest) {
			void rpc.call("digestSeen", {}).catch(() => {});
		}

		props.onClose();
	};

	return (
		<section
			aria-label={DIGEST_BUTTON}
			className={PANEL}
			onKeyDown={(event) => event.key === "Escape" && close()}
		>
			<header className="flex items-center justify-between gap-2">
				<h2 className="text-sm font-semibold">
					{digest
						? `Что произошло с ${sinceLabel(digest.since, digest.until)}`
						: DIGEST_BUTTON}
				</h2>
				<Button tone="ghost" onClick={close}>
					Понятно
				</Button>
			</header>
			{error && <p className="text-destructive">{error}</p>}
			{digest === null && !error && (
				<p className="text-muted-foreground">Собираю сводку…</p>
			)}
			{digest && <DigestSections digest={digest} />}
		</section>
	);
};

// The toolbar's «Сводка» button and its panel.
export const DigestButton = () => {
	const [open, setOpen] = useState(false);

	return (
		<div className="relative">
			<Button aria-expanded={open} onClick={() => setOpen(!open)}>
				{DIGEST_BUTTON}
			</Button>
			{open && <DigestPanel onClose={() => setOpen(false)} />}
		</div>
	);
};
