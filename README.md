# TCP in Node.js — TypeScript examples with Vite+

Runnable examples for Node's `node:net` module, written in TypeScript and set up
with [Vite+](https://viteplus.dev) (`vp`). TypeScript files run directly with
`vpx` — no build step, no `tsx` or `ts-node`.

## Setup

Requires Node.js 22.12+ (or 20.19+).

```bash
vp install        # or: npm install
```

No global `vp`? Prefix commands with `npx`, e.g. `npx vp run echo:server`.

## Examples

Run a server in one terminal and a client (or `nc`) in another.

| #   | Script                 | What it shows                                                                                                                                        |
| --- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| 01  | `vp run echo:server`   | Minimal server: `createServer`, `listen`, socket events (`data`, `end`, `close`, `error`)                                                            |
| 02  | `vp run echo:client`   | Minimal client: `net.connect`, `write`, half-close with `end()`                                                                                      |
| 03  | `vp run framed:server` | Length-prefixed JSON messages, rejecting bad frames                                                                                                  |
| 04  | `vp run framed:client` | Sends deliberately split/glued bytes to prove framing works; `writeAll()` with backpressure                                                          |
| 05  | `vp run file:server`   | Streaming a file with `pipeline()` (automatic backpressure). Try `nc 127.0.0.1 4002 > copy.bin`                                                      |
| 06  | `vp run chat:server`   | Line-based chat: connection registry, idle timeouts, `setNoDelay`, graceful Ctrl+C shutdown. Connect with `nc 127.0.0.1 4003` from several terminals |
| 07  | `vp run async:client`  | `await once(socket, 'connect')` and `for await (const chunk of socket)` (use with the chat server)                                                   |

Ports: echo 4000, framed 4001, file 4002, chat 4003. Override with `PORT=5000` and `HOST=0.0.0.0`.

## Project layout

```
src/
  lib/
    framing.ts       line decoder + length-prefixed JSON encoder/decoder
    backpressure.ts  writeAll(): waits for 'drain' when write() returns false
    chat-server.ts   createChatServer() — testable chat server factory
    config.ts        HOST/PORT from env, errorCode() helper
  examples/          the runnable scripts above
  index.ts           library entry (what `vp pack` builds)
tests/
  framing.test.ts       feeds frames byte-by-byte, glued, oversized
  chat-server.test.ts   real sockets on an OS-assigned port (listen(0))
```

## Other commands

```bash
vp test           # run the tests (Vitest)
vp check          # format + lint + type check
vp pack           # build src/index.ts into dist/ (tsdown)
vpx --watch src/examples/06-chat-server.ts   # restart on file changes
```

## Key rules these examples follow

1. Every socket and server has an `'error'` listener — an unhandled one crashes the process.
2. `'data'` chunks are never treated as messages; everything goes through a decoder.
3. Decoders cap message size so a client can't make you buffer forever.
4. `write()` returning `false` is respected (`writeAll`, `pipeline`).
5. Idle sockets time out; `'timeout'` is handled explicitly because Node doesn't close the socket for you.
6. Shutdown ends open sockets itself — `server.close()` only stops accepting new ones.
