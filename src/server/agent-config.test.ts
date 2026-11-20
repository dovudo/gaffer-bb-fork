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

	it("gives the briefer its brief tool and nothing else (ADR 0069)", () => {
		expect(agentConfiguration({ [ROLE_KEY]: "briefer" })).toEqual({
			tools: ["gaffer_brief"],
			skills: [],
		});
	});

	it("gives the backlog review its report tool and nothing else (ADR 0079)", () => {
		expect(agentConfiguration({ [ROLE_KEY]: "backlog-review" })).toEqual({
			tools: ["gaffer_backlog_review"],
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

	it("gives an interviewer its two tools and its own skill instead of the plugin's", () => {
		const config = agentConfiguration({ [ROLE_KEY]: "intake" });

		expect(config).toEqual({
			tools: ["gaffer_intake_ask", "gaffer_intake_propose"],
			skills: ["gaffer-intake"],
		});
		expect(config.skills).not.toContain("gaffer-bb");
	});

	it("keeps the interview tools out of every other thread", () => {
		for (const metadata of [
			{ [ROLE_KEY]: "planner" },
			{ [ROLE_KEY]: "evaluator" },
			builder(Autonomy.Strict),
			builder(Autonomy.Off),
			{},
		]) {
			const tools = JSON.stringify(agentConfiguration(metadata).tools);

			expect(tools).not.toContain("gaffer_intake");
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

// The skill is packaged by package.json "skills" (a root folder of <name>/SKILL.md), and the name the
// configuration lists must be the skill's frontmatter name, or bb rejects the whole selection.
describe("the interview skill", () => {
	it("is in a packaged skill root under the name the configuration lists", () => {
		const root = new URL("../../", import.meta.url);
		const manifest: { bb: { skills: string[] } } = JSON.parse(
			readFileSync(new URL("package.json", root), "utf8"),
		);
		const skill = readFileSync(
			new URL("skills/gaffer-intake/SKILL.md", root),
			"utf8",
		);

		expect(manifest.bb.skills).toContain("skills");
		expect(skill).toMatch(/^---\nname: gaffer-intake\n/);
		expect(agentConfiguration({ [ROLE_KEY]: "intake" }).skills).toEqual([
			"gaffer-intake",
		]);
	});
});
