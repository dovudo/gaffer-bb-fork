import { useRpc } from "@get-bb/plugin-sdk/app";
import { useEffect, useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import { messageOf } from "../shared/index.js";

// The bb projects the user has (the server keeps them 30 s), fetched once `enabled` turns on.
export const useBbProjects = (enabled: boolean) => {
	const rpc = useRpc<typeof rpcContract>();
	const [projects, setProjects] = useState<
		{ id: string; name: string; hostName: string | null }[] | null
	>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (!enabled || projects !== null) {
			return;
		}

		let active = true;

		rpc.call("bbProjects", {}).then(
			(list) => active && setProjects(list),
			(cause: unknown) => active && setError(messageOf(cause)),
		);

		return () => {
			active = false;
		};
	}, [enabled, projects, rpc]);

	return { projects, error };
};
