import { readdirSync, readFileSync } from "node:fs";
import { type FlowSpec, parseFlowSpec } from "../../src/spec/index.js";

const DIR = new URL("../../flows-proposed/", import.meta.url);

// Every flow of flows-proposed/ parsed, by file name without `.flow.json`.
export const proposedFlows = (): Record<string, FlowSpec> =>
	Object.fromEntries(
		readdirSync(DIR)
			.filter((file) => file.endsWith(".flow.json"))
			.map((file) => {
				const parsed = parseFlowSpec(
					JSON.parse(readFileSync(new URL(file, DIR), "utf8")),
				);

				if (!("spec" in parsed)) {
					throw new Error(`${file}: ${parsed.issues.join("; ")}`);
				}

				return [file.replace(".flow.json", ""), parsed.spec];
			}),
	);
