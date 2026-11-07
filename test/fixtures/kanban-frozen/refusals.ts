import { StageName } from "../../../src/flow/index.js";

const drop = (title: string) =>
	`${title} is driven by gaffer; drop into Backlog, Todo or Canceled.`;
const DONE = "Done is reached only by merging; gaffer moves the task there.";
const FLAGS =
	"Gaffer flags tasks that need a person; you cannot drop one here.";
const MERGING = "Merging into main — cannot be stopped";

// Today's drop refusals (moveRefusal before ADR 0022) by `from>to`; every pair not listed has none.
export const FROZEN_REFUSALS: Readonly<Record<string, string>> = {
	[`${StageName.Backlog}>${StageName.Claiming}`]: drop("Claiming"),
	[`${StageName.Backlog}>${StageName.Building}`]: drop("Building"),
	[`${StageName.Backlog}>${StageName.Verifying}`]: drop("Verifying"),
	[`${StageName.Backlog}>${StageName.Review}`]: drop("Human review"),
	[`${StageName.Backlog}>${StageName.Merging}`]: drop("Merging"),
	[`${StageName.Backlog}>${StageName.NeedsHuman}`]: FLAGS,
	[`${StageName.Backlog}>${StageName.Done}`]: DONE,
	[`${StageName.Todo}>${StageName.Claiming}`]: drop("Claiming"),
	[`${StageName.Todo}>${StageName.Building}`]: drop("Building"),
	[`${StageName.Todo}>${StageName.Verifying}`]: drop("Verifying"),
	[`${StageName.Todo}>${StageName.Review}`]: drop("Human review"),
	[`${StageName.Todo}>${StageName.Merging}`]: drop("Merging"),
	[`${StageName.Todo}>${StageName.NeedsHuman}`]: FLAGS,
	[`${StageName.Todo}>${StageName.Done}`]: DONE,
	[`${StageName.Merging}>${StageName.Backlog}`]: MERGING,
	[`${StageName.Merging}>${StageName.Todo}`]: MERGING,
	[`${StageName.Merging}>${StageName.Claiming}`]: MERGING,
	[`${StageName.Merging}>${StageName.Building}`]: MERGING,
	[`${StageName.Merging}>${StageName.Verifying}`]: MERGING,
	[`${StageName.Merging}>${StageName.Review}`]: MERGING,
	[`${StageName.Merging}>${StageName.NeedsHuman}`]: MERGING,
	[`${StageName.Merging}>${StageName.Done}`]: MERGING,
	[`${StageName.Merging}>${StageName.Canceled}`]: MERGING,
	[`${StageName.NeedsHuman}>${StageName.Claiming}`]: drop("Claiming"),
	[`${StageName.NeedsHuman}>${StageName.Building}`]: drop("Building"),
	[`${StageName.NeedsHuman}>${StageName.Verifying}`]: drop("Verifying"),
	[`${StageName.NeedsHuman}>${StageName.Review}`]: drop("Human review"),
	[`${StageName.NeedsHuman}>${StageName.Merging}`]: drop("Merging"),
	[`${StageName.NeedsHuman}>${StageName.Done}`]: DONE,
	[`${StageName.Done}>${StageName.Claiming}`]: drop("Claiming"),
	[`${StageName.Done}>${StageName.Building}`]: drop("Building"),
	[`${StageName.Done}>${StageName.Verifying}`]: drop("Verifying"),
	[`${StageName.Done}>${StageName.Review}`]: drop("Human review"),
	[`${StageName.Done}>${StageName.Merging}`]: drop("Merging"),
	[`${StageName.Done}>${StageName.NeedsHuman}`]: FLAGS,
	[`${StageName.Canceled}>${StageName.Claiming}`]: drop("Claiming"),
	[`${StageName.Canceled}>${StageName.Building}`]: drop("Building"),
	[`${StageName.Canceled}>${StageName.Verifying}`]: drop("Verifying"),
	[`${StageName.Canceled}>${StageName.Review}`]: drop("Human review"),
	[`${StageName.Canceled}>${StageName.Merging}`]: drop("Merging"),
	[`${StageName.Canceled}>${StageName.NeedsHuman}`]: FLAGS,
	[`${StageName.Canceled}>${StageName.Done}`]: DONE,
};
