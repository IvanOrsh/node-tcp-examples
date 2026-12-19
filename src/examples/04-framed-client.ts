/**
 * 04- Length-prefixed JSON messages (client side), with backpressure.
 *
 * To prove framing works, we deliberately send the bytes in awkward pieces:
 * two messages glued together, then split in the middle of a header.
 */
import net from "node:net";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import { writeAll } from "../lib/backpressure.ts";
import { errorCode, HOST, port } from "../lib/config.ts";
import { createFrameDecoder, encodeFrame } from "../lib/framing.ts";

const PORT = port(4001);

interface Response {
  id: number;
  upper: string;
}

async function main(): Promise<void> {
  const socket = net.connect(PORT, HOST);
  await once(socket, "connect");

  const total = 3;
  let received = 0;
  socket.on(
    "data",
    createFrameDecoder<Response>((response) => {
      console.log("response:", response);
      if (++received === total) socket.end();
    }),
  );

  // Messages 1 and 2 in one buffer, cut after 3 byes (mid-header).
  const glued = Buffer.concat([
    encodeFrame({ id: 1, text: "hello" }),
    encodeFrame({ id: 2, text: "tcp" }),
  ]);
  socket.write(glued.subarray(0, 3));
  await sleep(100);
  socket.write(glued.subarray(3));

  // Message 3 sent through writeAll(), which waits for 'drain' when needed.
  await writeAll(socket, [encodeFrame({ id: 3, text: "framing works" })]);

  await once(socket, "close");
}

main().catch((error: unknown) => {
  console.error("client failed:", errorCode(error));
  process.exitCode = 1;
});
