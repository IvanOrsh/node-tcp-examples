/**
 * 03 - Length-prefixed JSON messages (server side).
 *
 * Each message is [4-byte length][JSON]. The decoder reassembles whole
 * messages no matter how TCP splits or merges the bytes.
 *
 *   vp run framed:server  # terminal 1
 *   vp run framed:client  # terminal 2
 */
import net from "node:net";
import { errorCode, HOST, port } from "../lib/config.ts";
import { createFrameDecoder, encodeFrame } from "../lib/framing.ts";

const PORT = port(4001);

interface Request {
  id: number;
  text: string;
}

const server = net.createServer((socket) => {
  // No setEncoding(): the decoder needs raw Buffers.
  const decode = createFrameDecoder<Request>((request) => {
    console.log("request:", request);
    socket.write(encodeFrame({ id: request.id, upper: request.text.toUpperCase() }));
  });

  socket.on("data", (chunk: Buffer) => {
    try {
      decode(chunk);
    } catch (error) {
      // Oversized frame or invalid JSON: this client is broken or hostile.
      console.error("bad frame:", errorCode(error));
      socket.destroy();
    }
  });
  socket.on("error", (error) => console.error("socket error:", errorCode(error)));
});

server.listen(PORT, HOST, () => console.log(`framed server listening on ${HOST}:${PORT}`));
