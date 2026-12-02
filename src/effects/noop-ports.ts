import { bindGit } from "../git/index.js";
import type { PortStore, Ports } from "./ports.js";

const noopStore: PortStore = {
	getTaskById: () => undefined,
	getProject: () => undefined,
	getPreset: () => undefined,
	listComments: () => [],
	attachThread: () => {
		throw new Error("no store");
	},
	listTaskThreads: () => [],
	getThread: () => undefined,
	setLiveStatus: () => false,
	recordThreadTokens: () => false,
	getPlanData: () => undefined,
	savePlanData: () => {},
	planChildId: () => undefined,
	createPlanChild: () => {
		throw new Error("no store");
	},
	addEdge: () => false,
	setAutostart: () => {},
	getContractData: () => undefined,
	addContractData: () => false,
	saveContractData: () => {},
	getVerdictData: () => undefined,
	armVerdict: () => {},
	clearVerdict: () => {},
	addOwnerQuestion: () => {
		throw new Error("no store");
	},
	listOwnerQuestions: () => [],
	answerOpenBlocking: () => 0,
	getGoalBranch: () => undefined,
	putGoalBranch: () => {},
	saveGoalState: () => {},
	listTasks: () => [],
	setTaskTouches: () => {},
	setChangedFiles: () => {},
	changedFilesOf: () => null,
	recordReviewReturn: () => {},
	clearReviewReturn: () => {},
	taskPresetOverride: () => null,
};

export const noopPorts: Ports = {
	threads: { stopTaskThreads: async () => {} },
	agents: {
		spawn: async () => {
			throw new Error("no threads");
		},
		send: async () => {},
		stop: async () => {},
		archive: async () => {},
		unarchive: async () => {},
		get: async () => ({ status: "idle", deleted: true }),
		output: async () => null,
		pending: async () => 0,
		catalog: async () => ({ available: false, loadError: null, models: [] }),
		tokens: async () => null,
		lastEventAt: async () => null,
		waiting: async () => null,
		resolveHostId: async () => undefined,
	},
	store: noopStore,
	comment: () => {},
	projects: {
		locate: async () => {
			throw new Error("no projects port");
		},
	},
	git: bindGit(async () => ({
		ok: false,
		code: null,
		stdout: "",
		output: "no git port",
	})),
	scripts: {
		run: async () => {
			throw new Error("no scripts port");
		},
		exists: async () => false,
	},
	settings: () => {
		throw new Error("no settings port");
	},
	plans: {
		models: async () => [],
		catalog: async () => ({ available: false, loadError: null, models: [] }),
		maxTasks: async () => 15,
	},
};
