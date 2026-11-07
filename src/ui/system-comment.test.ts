import { expect, it } from "vitest";
import { systemLine } from "./system-comment.js";

it("strips the Gaffer prefix and reads the tone from the words", () => {
	expect(systemLine("Gaffer: checks passed")).toMatchObject({
		text: "Checks passed",
		actor: "gaffer",
		tone: "good",
		stage: null,
	});
	expect(systemLine("Gaffer: dispatched to haiku-demo").tone).toBe("neutral");
	expect(systemLine("Gaffer: reverted").tone).toBe("warn");
	expect(systemLine("Gaffer: attempt failed\nmore")).toMatchObject({
		text: "Attempt failed",
		rest: "more",
	});
	expect(systemLine("Gaffer: merged abc to main").tone).toBe("good");
	expect(systemLine("Gaffer: approval rejected").tone).toBe("bad");
	expect(systemLine("Gaffer: review passed then failed").tone).toBe("bad");
	expect(systemLine("plain").rest).toBeNull();
});

it("names the stage of a stage comment", () => {
	expect(systemLine("Gaffer: stage needs_human")).toMatchObject({
		text: "Stage needs human",
		rest: null,
		stage: "needs_human",
		tone: "bad",
	});
	expect(systemLine("Gaffer: stage a_b_c").text).toBe("Stage a b c");
});

it("reads a `by You` comment as the person's action", () => {
	expect(systemLine("Approve & merge by You")).toMatchObject({
		text: "Approve & merge",
		actor: "you",
		tone: "good",
		stage: null,
	});
	expect(systemLine("Revert by You").tone).toBe("warn");
});
