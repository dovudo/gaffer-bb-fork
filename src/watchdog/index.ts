export { createWatchdog, type Watchdog } from "./service.js";
export {
	DEFAULT_STUCK_AFTER_HOURS,
	DEFAULT_STUCK_CHECK_MINUTES,
	WATCHDOG_SETTINGS,
	watchdogConfig,
} from "./settings.js";
export { nudgeText, parkReason } from "./text.js";
export {
	StuckKind,
	type WatchdogConfig,
	type WatchdogDeps,
	type Watched,
} from "./types.js";
