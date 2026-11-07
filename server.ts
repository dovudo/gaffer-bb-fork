import type { BbPluginApi } from "@get-bb/plugin-sdk";
import { setupPlugin } from "./src/server/index.js";

export default async function plugin(bb: BbPluginApi) {
	setupPlugin(bb);
}
