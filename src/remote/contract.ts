import { defineRpcContract } from "@get-bb/plugin-sdk";
import {
	existsInput,
	existsOutput,
	pingInput,
	pingOutput,
	runInput,
	runOutput,
} from "./schemas.js";

// The host entry's whole surface (bb.host): run a program, check a path. No file contents leave the host
// other than the bounded tails of a program's output. Checked by tsconfig.plugin.json (like src/board/contract.ts).
export const hostContract = defineRpcContract({
	run: {
		experimental_description:
			"Run a program in a directory on this machine; returns its exit and the tails of its output",
		input: runInput,
		output: runOutput,
	},
	exists: {
		experimental_description: "Whether a path exists on this machine",
		input: existsInput,
		output: existsOutput,
	},
	ping: {
		experimental_description: "The host entry is installed and answers",
		input: pingInput,
		output: pingOutput,
	},
});
