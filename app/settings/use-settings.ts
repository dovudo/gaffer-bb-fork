import { useRpc } from "@get-bb/plugin-sdk/app";
import { useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import type { SettingsIssue } from "../../src/board/ui.js";
import { type SettingsDraft, settingsPatchOf } from "../../src/ui/index.js";
import { messageOf, useQuery } from "../shared/index.js";
import { settingsStore, showSaved } from "./settings-store.js";
import type { SettingsState } from "./types.js";

// A projectSettings query store, refetched on gaffer-changed, with save and reset (ADR 0028).
export const useSettings = (trackerId: string): SettingsState => {
	const rpc = useRpc<typeof rpcContract>();
	const settings = useQuery(settingsStore, trackerId);
	const [pending, setPending] = useState(false);

	const write = async (patch: unknown, reset: boolean) => {
		setPending(true);

		try {
			const result = await rpc.call("saveSettings", {
				trackerId,
				patch,
				reset,
			});

			if (!result.ok) {
				return result.issues;
			}

			showSaved(trackerId, result.settings);

			return [];
		} catch (cause) {
			return [{ field: "", message: messageOf(cause) }];
		} finally {
			setPending(false);
		}
	};

	const save = async (draft: SettingsDraft): Promise<SettingsIssue[]> => {
		const loaded = settings.value?.settings;
		const result = loaded ? settingsPatchOf(loaded, draft) : null;

		if (result === null) {
			return [{ field: "", message: "settings are not loaded" }];
		}

		return "issues" in result ? result.issues : write(result.patch, false);
	};

	return { settings, pending, save, reset: () => write({}, true) };
};
