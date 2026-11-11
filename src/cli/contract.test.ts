import { describe, expect, it } from "vitest";
import { createTestCli } from "../../test/fakes/cli.js";
import { draftOf } from "../contract/fixtures.js";
import { readContract, recordEvaluation } from "../contract/index.js";
import { LiveStatus, REFERENCE_PRESET } from "../store/index.js";

const FILE = "/work/contract.json";
const asFile = (value: unknown) => ({ [FILE]: JSON.stringify(value) });
const SET = ["contract", "set", "ABC-1", "--file", FILE];

describe("contract set and show", () => {
	it("sets a contract from a file and shows it as text, JSON and an editable draft", async () => {
		const cli = createTestCli(asFile(draftOf()));
		const task = cli.addTask("One");

		const shownEarly = await cli.json(["contract", "show", "ABC-1"]);

		expect(shownEarly.body.error.code).toBe("no_contract");

		const set = await cli.json(SET);

		expect(set.exitCode).toBe(0);
		expect(set.body.contract.criteria).toHaveLength(2);
		expect(cli.changes).toHaveLength(1);
		expect(readContract(cli.store, task.id)?.goal).toBe(draftOf().goal);

		const text = await cli.run(["contract", "show", "ABC-1"]);

		expect(text.stdout).toContain("ABC-1 contract: 0 of 2 passed");
		expect(text.stdout).toContain(
			"[ ] c1 The report job is scheduled for 09:00",
		);
		expect(text.stdout).toContain("check (command): npm run report -- --dry");
		expect(text.stdout).toContain("send: the first real send to the team");

		const draft = await cli.json(["contract", "show", "ABC-1", "--draft"]);

		expect(draft.body.criteria[0]).toEqual(draftOf().criteria[0]);
		expect(Object.keys(draft.body.criteria[0])).toEqual([
			"id",
			"text",
			"check",
			"priority",
		]);
	});

	it("the draft that show prints is what set takes back", async () => {
		const cli = createTestCli(asFile(draftOf()));

		cli.addTask("One");
		await cli.run(SET);
		const draft = await cli.json(["contract", "show", "ABC-1", "--draft"]);
		const again = createTestCli(asFile(draft.body));

		again.addTask("One");

		expect((await again.json(SET)).exitCode).toBe(0);
	});

	it("lists every problem of an invalid file and stores nothing", async () => {
		const cli = createTestCli(
			asFile({
				goal: " ",
				criteria: [{ text: "x", check: { kind: "owner" } }],
			}),
		);
		const task = cli.addTask("One");
		const result = await cli.json(SET);

		expect(result.body.error.code).toBe("invalid_contract");
		expect(result.body.error.message).toContain("goal: goal must not be empty");
		expect(result.body.error.message).toContain("criteria.0.check.how");
		expect(readContract(cli.store, task.id)).toBeUndefined();
	});

	it("says when the file is not JSON or cannot be read", async () => {
		const cli = createTestCli({ [FILE]: "{ nope" });

		cli.addTask("One");

		expect((await cli.json(SET)).body.error.code).toBe("invalid_json");
		expect(
			(await cli.json(["contract", "set", "ABC-1", "--file", "/missing"])).body
				.error.code,
		).toBe("file_unreadable");
	});

	it("refuses a file that carries status or evidence", async () => {
		const sneaky = {
			...draftOf(),
			criteria: draftOf().criteria.map((item) => ({
				...item,
				status: "passed",
				evidence: "trust me",
			})),
		};
		const cli = createTestCli(asFile(sneaky));
		const task = cli.addTask("One");
		const result = await cli.json(SET);

		expect(result.body.error.code).toBe("invalid_contract");
		expect(result.body.error.message).toContain(
			"status and evidence are set by the evaluator",
		);
		expect(readContract(cli.store, task.id)).toBeUndefined();
	});

	it("an agent thread of the task cannot change its contract; the owner and other threads can", async () => {
		const cli = createTestCli(asFile(draftOf()));
		const task = cli.addTask("One");
		const other = cli.addTask("Two");

		cli.store.attachThread({
			taskId: task.id,
			threadId: "thr_builder",
			presetName: "p",
			title: "t",
			liveStatus: LiveStatus.Working,
		});
		cli.store.attachThread({
			taskId: task.id,
			threadId: "thr_ref",
			presetName: REFERENCE_PRESET,
			title: "old",
			liveStatus: LiveStatus.Idle,
		});

		const refused = await cli.json(SET, { threadId: "thr_builder" });

		expect(refused.body.error.code).toBe("owner_only");
		expect(readContract(cli.store, task.id)).toBeUndefined();

		// A thread of another task (the coordinator) and a reference thread are not the builder.
		cli.store.attachThread({
			taskId: other.id,
			threadId: "thr_other",
			presetName: "p",
			title: "t",
			liveStatus: LiveStatus.Working,
		});

		expect((await cli.json(SET, { threadId: "thr_other" })).exitCode).toBe(0);
		expect((await cli.json(SET, { threadId: "thr_ref" })).exitCode).toBe(0);
		expect((await cli.json(SET)).exitCode).toBe(0);
	});

	it("keeps what the evaluator wrote for criteria the file did not change", async () => {
		const cli = createTestCli(asFile({ ...draftOf(), goal: "A sharper goal" }));
		const task = cli.addTask("One");

		cli.store.addContractData(task.id, "placeholder");
		cli.store.saveContractData(
			task.id,
			JSON.stringify({
				...draftOf(),
				criteria: draftOf().criteria.map((item) => ({
					...item,
					status: "pending",
					evidence: null,
				})),
			}),
			true,
		);
		recordEvaluation(cli.store, task.id, [
			{ id: "c2", status: "passed", evidence: "exit 0" },
		]);

		await cli.run(SET);

		expect(readContract(cli.store, task.id)?.criteria[1]).toMatchObject({
			status: "passed",
			evidence: "exit 0",
		});
	});
});
