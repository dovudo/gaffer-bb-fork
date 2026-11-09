import type { Store } from "../store/index.js";
import { contract } from "./schema.js";
import { type Contract, CriterionStatus, type Draft } from "./types.js";

export type ContractReader = Pick<Store, "getContractData">;
export type ContractAdder = Pick<Store, "addContractData">;
export type ContractStore = ContractReader &
	Pick<Store, "saveContractData" | "addContractData">;

export type Stored = {
	contract: Contract;
	approvedAt: string | null;
	updatedAt: string;
};

// Throws on a stored value that no longer matches the schema: a corrupt contract must be seen, not skipped.
export const readStored = (
	store: ContractReader,
	taskId: string,
): Stored | undefined => {
	const data = store.getContractData(taskId);

	return data === undefined
		? undefined
		: {
				contract: contract.parse(JSON.parse(data.body)),
				approvedAt: data.approvedAt,
				updatedAt: data.updatedAt,
			};
};

export const readContract = (
	store: ContractReader,
	taskId: string,
): Contract | undefined => readStored(store, taskId)?.contract;

// Every criterion of a new contract is pending: nobody has checked anything yet.
export const freshContract = (input: Draft): Contract => ({
	...input,
	criteria: input.criteria.map((item) => ({
		...item,
		status: CriterionStatus.Pending,
		evidence: null,
	})),
});

// Writes a contract. `approved`: the owner approved it with this write (the approval time is stamped).
export const writeContract = (
	store: ContractStore,
	taskId: string,
	value: Contract,
	approved: boolean,
): void => {
	store.saveContractData(
		taskId,
		JSON.stringify(contract.parse(value)),
		approved,
	);
};

// The task's first contract (a plan approval); a task that has one keeps it. True when it was written.
export const addContract = (
	store: ContractAdder,
	taskId: string,
	input: Draft,
): boolean =>
	store.addContractData(
		taskId,
		JSON.stringify(contract.parse(freshContract(input))),
	);
