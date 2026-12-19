import net from "node:net";
import { errorCode } from "./config.ts";
import { createLineDecoder } from "./framing.ts";

export interface ChatServer {
  server: net.Server;
  clients: ReadonlySet<net.Socket>;
  /** Stops accepting, say goodbye to everyone, resolve once all sockets are closed. */
  shutdown(forceAfterMs?: number): Promise<void>;
}

export interface ChatServerOptions {
  idleTimeoutMs?: number;
  log?: (message: string) => void;
}

/**
 * A line-based chat server: every line a client sends is broadcast to the others.
 * Combines framing, a connection registry, timeouts, error handling and shutdown.
 */
export function createChatServer(options: ChatServerOptions = {}): ChatServer {
  const { idleTimeoutMs = 5 * 60_000, log = () => {} } = options;
  const clients = new Set<net.Socket>();

  const broadcast = (message: string, sender: net.Socket): void => {
    for (const client of clients) {
      if (client !== sender && !client.destroyed) client.write(message);
    }
  };

  const server = net.createServer((socket) => {
    const name = `${socket.remoteAddress}:${socket.remotePort}`;
    clients.add(socket);
    log(`+ ${name} (${clients.size}) online`);

    socket.setEncoding("utf8");
    socket.setNoDelay(true); // chat messages are small: send them right away
    socket.setTimeout(idleTimeoutMs);
    socket.write("Welcome! Type messages, one per line.\n");

    const decode = createLineDecoder((line) => {
      const text = line.trim();
      if (text) broadcast(`[${socket.remotePort}] ${text}\n`, socket);
    });

    socket.on("data", (chunk: string) => {
      try {
        decode(chunk);
      } catch {
        socket.destroy(); // line too long: drop the abusive client
      }
    });

    socket.on("timeout", () => socket.end("Idle too long, bye.\n"));
    socket.on("error", (error) => log(`! ${name} ${errorCode(error)}`));
    socket.on("close", () => {
      clients.delete(socket);
      log(`- ${name} (${clients.size}) online`);
    });
  });

  const shutdown = (forceAfterMs = 5_000): Promise<void> =>
    new Promise((resolve) => {
      // close() stops accepting new connections; its callback runs once all
      // existing sockets have closed. It never closes them for us.
      server.close(() => resolve());
      for (const client of clients) client.end("Server shutting down.\n");
      setTimeout(() => {
        for (const client of clients) client.destroy();
      }, forceAfterMs).unref();
    });

  return { server, clients, shutdown };
}
