import type { Manager } from "../manager/index.js";
import type { BoardPorts } from "./types.js";

const need = (ports: BoardPorts): Manager => {
	if (!ports.manager) {
		throw new Error("Gaffer: менеджер недоступен");
	}

	return ports.manager;
};

export const managerHandlers = (ports: BoardPorts) => ({
	managerOpen: () => need(ports).open(),
	managerNew: () => need(ports).renew(),
	managerRefresh: () => need(ports).refresh(),
});
