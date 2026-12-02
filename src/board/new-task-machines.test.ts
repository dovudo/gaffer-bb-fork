import { describe, expect, it } from "vitest";
import {
	machineChoices,
	NO_REPO,
	NOT_YET,
	UNCHECKED,
} from "./new-task-machines.js";

const hosts = new Map([
	["host_server", "build-server"],
	["host_mac", "MacBook"],
	["host_lab", "lab"],
]);

describe("machineChoices", () => {
	it("offers the project's machine first and enabled", () => {
		const [first] = machineChoices({
			project: { id: "host_server", name: "build-server" },
			hosts,
			repoHosts: ["host_server"],
		});

		expect(first).toEqual({
			id: "host_server",
			name: "build-server",
			project: true,
			disabled: null,
		});
	});

	it("disables a machine without the project's repository, with the reason", () => {
		const choices = machineChoices({
			project: { id: "host_server", name: "build-server" },
			hosts,
			repoHosts: ["host_server", "host_mac"],
		});

		expect(choices.slice(1)).toEqual([
			{ id: "host_lab", name: "lab", project: false, disabled: NO_REPO },
			{ id: "host_mac", name: "MacBook", project: false, disabled: NOT_YET },
		]);
	});

	it("disables every other machine when the repository hosts cannot be read", () => {
		const choices = machineChoices({
			project: { id: null, name: "local" },
			hosts: new Map([["host_server", "build-server"]]),
			repoHosts: null,
		});

		expect(choices).toEqual([
			{ id: null, name: "local", project: true, disabled: null },
			{
				id: "host_server",
				name: "build-server",
				project: false,
				disabled: UNCHECKED,
			},
		]);
	});
});
