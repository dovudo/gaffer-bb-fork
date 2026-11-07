import { useRpc } from "@get-bb/plugin-sdk/app";
import { useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import type { FlowPreview } from "../../src/board/ui.js";
import { messageOf } from "../shared/index.js";
import type { PreviewState } from "./types.js";

// pick calls flowPreview with the spec; show sets a draft's preview; back clears it.
export const usePreview = (trackerId: string): PreviewState => {
	const rpc = useRpc<typeof rpcContract>();
	const [preview, setPreview] = useState<FlowPreview | null>(null);
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const pick = (spec: unknown) => {
		setPending(true);
		setError(null);
		void rpc
			.call("flowPreview", { trackerId, spec })
			.then(setPreview, (cause: unknown) => setError(messageOf(cause)))
			.finally(() => setPending(false));
	};

	const show = (next: FlowPreview) => {
		setError(null);
		setPreview(next);
	};

	return { preview, pending, error, pick, show, back: () => setPreview(null) };
};
