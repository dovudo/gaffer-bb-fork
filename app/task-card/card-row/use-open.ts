import { useBbNavigate } from "@get-bb/plugin-sdk/app";
import type { MouseEvent } from "react";
import { PANEL_PATH, taskSubPath } from "../../shared/index.js";

// The chat directive `::gaffer-card{key="…"}` and its thread panel action share this id.
export const ACTION_ID = "gaffer-card";

// Opens the card in a thread panel (else in the Gaffer tab), and in the Gaffer tab.
export const useOpen = (taskKey: string, onOpen?: () => void) => {
	const navigate = useBbNavigate();

	const openTab = (event?: MouseEvent) => {
		event?.stopPropagation();
		navigate.toPluginPanel(PANEL_PATH, { subPath: taskSubPath(taskKey) });
	};
	const open =
		onOpen ??
		(() => {
			const opened = navigate.openThreadPanel({
				actionId: ACTION_ID,
				title: taskKey,
				params: { key: taskKey },
			});

			if (!opened) {
				openTab();
			}
		});

	return { open, openTab };
};
