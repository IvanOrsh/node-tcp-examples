/**
 * 06 - A small chat server. Logic lives in src/lib/chat-server.ts.
 *
 *   vp run chat:server
 *   nc 127.0.0.1 4003    # open this in 2-3 terminals and chat
 *
 * Press Ctrl+C for a graceful shutdown
 */
import { errorCode, HOST, port } from "../lib/config.ts";
import { createChatServer } from "../lib/chat-server.ts";

const PORT = port(4003);
const chat = createChatServer({ log: console.log });

chat.server.on("error", (error) => {
  console.error("server error:", errorCode(error));
  process.exitCode = 1;
});

chat.server.listen(PORT, HOST, () => console.log(`chat on ${HOST}:${PORT}`));

process.on("SIGINT", () => {
  console.log("shutting down");
  void chat.shutdown().then(() => console.log("bye"));
});
