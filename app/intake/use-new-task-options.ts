import { useRpc } from "@get-bb/plugin-sdk/app";
import { useEffect, useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import type { NewTaskOptions } from "../../src/board/ui.js";
import { messageOf } from "../shared/index.js";

// The models and machines the New task window offers for the picked project (ADR 0090); refetched when the
// project changes. An empty project id reads nothing.
export const useNewTaskOptions = (projectId: string) => {
	const rpc = useRpc<typeof rpcContract>();
	const [options, setOptions] = useState<NewTaskOptions | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let current = true;

		setOptions(null);
		setError(null);

		if (projectId !== "") {
			rpc
				.call("newTaskOptions", { tracker: projectId })
				.then((next) => current && setOptions(next))
				.catch((cause: unknown) => current && setError(messageOf(cause)));
		}

		return () => {
			current = false;
		};
	}, [rpc, projectId]);

	return { options, error };
};
