import { createServer, type Socket } from "node:net";
import path from "node:path";

// A Unix-socket server that test scripts connect to. The OS closes a connection when its process
// dies, so `closed` shows that a process is gone.
export type Control = {
	socketPath: string;
	// The nth connection (from 0), in arrival order.
	connection: (index: number) => Promise<Socket>;
	closed: (socket: Socket) => Promise<void>;
	stop: () => Promise<void>;
};

export const controlSocket = async (dir: string): Promise<Control> => {
	const socketPath = path.join(dir, "control.sock");
	const sockets: Socket[] = [];
	const waiting: Array<() => void> = [];
	const server = createServer((socket) => {
		socket.on("error", () => undefined);
		sockets.push(socket);
		waiting.splice(0).forEach((wake) => {
			wake();
		});
	});

	await new Promise<void>((resolve) => server.listen(socketPath, resolve));

	const connection = async (index: number): Promise<Socket> => {
		for (;;) {
			const socket = sockets[index];

			if (socket) {
				return socket;
			}

			await new Promise<void>((wake) => waiting.push(wake));
		}
	};

	const closed = (socket: Socket) =>
		new Promise<void>((resolve) => {
			if (socket.closed) {
				resolve();
				return;
			}

			socket.on("close", () => resolve());
		});

	return {
		socketPath,
		connection,
		closed,
		stop: () => new Promise((resolve) => server.close(() => resolve())),
	};
};
