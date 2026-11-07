import type { BbPluginApi } from "@get-bb/plugin-sdk";
import { rpcContract } from "./contract.js";
import { boardHandlers } from "./handlers.js";
import type { BoardPorts } from "./types.js";

export const registerBoard = (bb: BbPluginApi, ports: BoardPorts) => {
	bb.rpc.register(rpcContract, boardHandlers(ports));
};
