import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BUILDER_ROLE } from "../prompt/index.js";
import { Autonomy } from "../settings/index.js";
import { agentConfiguration, ROLE_KEY, SKILLS } from "./agent-config.js";

const builder = (autonomy: Autonomy) => ({
	role: BUILDER_ROLE,
	autonomy,
	taskKey: "ABC-12",
});

describe("agentConfiguration", () => {
	it("gives the planner its plan tool and nothing else", () => {
		expect(agentConfiguration({ [ROLE_KEY]: "planner" })).toEqual({
			tools: ["gaffer_propose_plan"],
			skills: [],
		});
	});

	it("gives the evaluator its verdict tool and nothing else, not even the skill", () => {
		expect(agentConfiguration({ [ROLE_KEY]: "evaluator" })).toEqual({
			tools: ["gaffer_verdict"],
			skills: [],
		});
	});

	it("does not hand the verdict tool to a thread that only claims a similar role", () => {
		for (const metadata of [
			{ role: "evaluator" },
			{ [ROLE_KEY]: "builder" },
			{ [ROLE_KEY]: "Evaluator" },
		]) {
			expect(agentConfiguration(metadata).tools ?? []).not.toContain(
				"gaffer_verdict",
			);
		}
	});

	it("gives a builder of a strict project the autonomy rules and the skill", () => {
		const config = agentConfiguration(builder(Autonomy.Strict));

		expect(config.skills).toEqual(SKILLS);
		expect(config.instructions).toContain("ABC-12");
	});

	it("gives every other thread the skill only", () => {
		for (const metadata of [builder(Autonomy.Off), {}, { role: "reviewer" }]) {
			const config = agentConfiguration(metadata);

			expect(config.skills).toEqual(SKILLS);
			expect(config.instructions).toBeUndefined();
		}
	});
});

// bb refuses a second agent configuration of one plugin ("agent configuration is already registered"),
// and that refusal stops the plugin from loading. The fakes accept any number, so this guards the source.
describe("the plugin's server", () => {
	it("registers exactly one agent configuration", () => {
		const dir = new URL(".", import.meta.url);
		const calls = readdirSync(dir)
			.filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
			.flatMap(
				(name) =>
					readFileSync(new URL(name, dir), "utf8").match(/\.configure\(/g) ??
					[],
			);

		expect(calls).toHaveLength(1);
	});
});
