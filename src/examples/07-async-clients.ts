/**
 * 07 - Async/await style: sockets are async-iterable streams.
 *
 *   vp run chat:server    # terminal 1
 *   vp run async:client   # terminal 2 - prints everything the server sends
 */
import net from "node:net";
import { once } from "node:events";
import { errorCode, HOST, port } from "../lib/config.ts";

const PORT = port(4003);

async function main(): Promise<void> {
  const socket = net.connect(PORT, HOST);
  await once(socket, "connect"); // rejects on ECONNREFUSED

  socket.write("hi from the async client\n");

  // Each chunk is an arbitrary slice of the stream  - framing still applies.
  for await (const chunk of socket as AsyncIterable<Buffer>) {
    process.stdout.write(chunk.toString("utf-8"));
  }
  console.log("connection ended");
}

main().catch((error: unknown) => {
  console.error("client failed:", errorCode(error));
  process.exitCode = 1;
});
