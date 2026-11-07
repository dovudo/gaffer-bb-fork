import { definePluginApp } from "@get-bb/plugin-sdk/app";
import { GoofyIcon } from "./app/icon.js";
import Page from "./app/page/index.js";
import { ErrorBoundary } from "./app/shared/index.js";
import { SidebarCounter } from "./app/sidebar-counter.js";
import { StatusToasts } from "./app/status-toasts/index.js";
import { TaskCard, TaskCardPanel } from "./app/task-card/index.js";

const ICON = "gaffer-bb/goofy";

export default definePluginApp((app) => {
	app.experimental_icons.register({ name: ICON, component: GoofyIcon });
	app.slots.experimental_appOverlay({
		id: "status-toasts",
		component: StatusToasts,
	});
	app.slots.navPanel({
		id: "gaffer-bb",
		title: "Gaffer",
		icon: ICON,
		path: "gaffer-bb",
		component: (props) => (
			<ErrorBoundary label="board">
				<Page {...props} />
			</ErrorBoundary>
		),
		experimental_sidebarAccessory: SidebarCounter,
	});
	app.slots.threadPanelAction({
		id: "gaffer-card",
		title: "Gaffer card",
		icon: ICON,
		component: TaskCardPanel,
		layout: "padded",
	});
	app.slots.messageDirective({ id: "gaffer-card", component: TaskCard });
});
