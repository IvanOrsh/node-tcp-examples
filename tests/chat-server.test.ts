import net from "node:net";
import { once } from "node:events";
import { afterEach, expect, it } from "vite-plus/test";
import { createChatServer, type ChatServer } from "../src/lib/chat-server.ts";

let chat: ChatServer | undefined;

afterEach(async () => {
  await chat?.shutdown(100);
  chat = undefined;
});

/** Connect a client and collect everything it receives as one string. */
async function connect(port: number) {
  const socket = net.connect(port);
  socket.setEncoding("utf8");
  let text = "";
  socket.on("data", (chunk: string) => (text += chunk));
  await once(socket, "connect");

  const waitFor = async (needle: string, timeoutMs = 2_000): Promise<void> => {
    const deadline = Date.now() + timeoutMs;
    while (!text.includes(needle)) {
      if (Date.now() > deadline) throw new Error(`timed out waiting for ${needle}`);
      await new Promise((r) => setTimeout(r, 10));
    }
  };
  return { socket, waitFor, received: () => text };
}

async function startServer(idleTimeoutMs?: number): Promise<number> {
  chat = createChatServer({ idleTimeoutMs });
  chat.server.listen(0, "127.0.0.1"); // port 0: let the OS pick a free port
  await once(chat.server, "listening");
  return (chat.server.address() as net.AddressInfo).port;
}

it("broadcasts a line to other clients but not the sender", async () => {
  const port = await startServer();
  const alice = await connect(port);
  const bob = await connect(port);
  await alice.waitFor("Welcome");
  await bob.waitFor("Welcome");

  alice.socket.write("hi bob\n");
  await bob.waitFor("hi bob");
  expect(alice.received()).not.toContain("hi bob");
});

it("closes idle clients", async () => {
  const port = await startServer(100);
  const client = await connect(port);
  await once(client.socket, "close");
  expect(client.received()).toContain("Idle too long");
});

it("shutdown() says goodbye and closes every client", async () => {
  const port = await startServer();
  const a = await connect(port);
  const b = await connect(port);
  await a.waitFor("Welcome");
  await b.waitFor("Welcome");

  const closed = Promise.all([once(a.socket, "close"), once(b.socket, "close")]);
  chat!.shutdown();
  chat = undefined;
  await closed;

  expect(a.received()).toContain("Server shutting down");
  expect(b.received()).toContain("Server shutting down");
});
