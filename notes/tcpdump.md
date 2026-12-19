`tcpdump` lets you watch the actual packets your TCP code sends and receives.

It needs root (or the right capabilities), and on a shared or work network you should only capture traffic you're allowed to see, since packets can contain passwords and other private data.

### Getting started

```bash
sudo tcpdump -D                         # list interfaces you can capture on
sudo tcpdump -i lo -nn 'tcp port 4000'  # Linux loopback
sudo tcpdump -i lo0 -nn 'tcp port 4000' # macOS loopback is called lo0
```

- `-i <iface>`: which interface: `lo` for local traffic, `eth0` / `en0` for the network. On Linux, `-i any` captures all interfaces.

- `-nn`: don't turn IPs into hostnames or ports into service names. It's faster and shows you the real numbers.

- `-c N`: stop after N packets.

- `-S`: show the full sequence numbers instead of numbers relative to the start.

- `-A` / `-X`: also print the packet contents, as text (`-A`) or hex plus text (`-X`).

- `-v` / `-vv`: more detail (IP header fields, checksums).

- `-w file.pcap` / `-r file.pcap`: save the capture to a file, or read a saved one.

- `-tttt`: human-readable date and time on each line.

- `-l`: line-buffered output, needed whey you pipe into `grep`.

### Reading the output: a real capture of our echo example

Run out echo server, start `sudo tcpdump -i lo -nn -S 'tcp port 4000'` , and then run `vp run echo:client`.

What you should expect to see:

```bash
.543142 IP 127.0.0.1.50024 > 127.0.0.1.4000: Flags [S],  seq 2979495776, win 65495, length 0
.543155 IP 127.0.0.1.4000 > 127.0.0.1.50024: Flags [S.], seq 4237388061, ack 2979495777, length 0
.543166 IP 127.0.0.1.50024 > 127.0.0.1.4000: Flags [.],  ack 4237388062, length 0
.544367 IP 127.0.0.1.50024 > 127.0.0.1.4000: Flags [P.], seq 2979495777:2979495783, length 6
.544376 IP 127.0.0.1.4000 > 127.0.0.1.50024: Flags [.],  ack 2979495783, length 0
.545612 IP 127.0.0.1.4000 > 127.0.0.1.50024: Flags [P.], seq 4237388062:4237388074, length 12
.545633 IP 127.0.0.1.50024 > 127.0.0.1.4000: Flags [.],  ack 4237388074, length 0
.745855 IP 127.0.0.1.50024 > 127.0.0.1.4000: Flags [F.], seq 2979495783, length 0
.746757 IP 127.0.0.1.4000 > 127.0.0.1.50024: Flags [F.], seq 4237388074, length 0
.746790 IP 127.0.0.1.50024 > 127.0.0.1.4000: Flags [.],  ack 4237388075, length 0
```

Output:

- each line is one packet: time, source IP.port > destination IP.port, flags, then details.

The **three-way handshake**, which happens inside `net.connect()`:

- `[S]`: the client sends SYN with a random starting sequence number.
- `[S.]`: the server replies SYN-ACK and acknowledges the client's number + 1.
- `[.]`: the client acknowledges. Now the `'connect'` event fires.

The **data**:

- `[P.] ... length 6`: the client's `socket.write('hello\n')`. Six bytes, so the sequence range is `...777:...783`.
- `[.] ack ...783`: the server's kernel confirms it received everything up to byte 783. **Your code doesn't send ACKs**; the kernel does it for you.
- `[P.] ... length 12`: the server's `write('echo: hello\n')`. Twelve bytes.
- `[.]`: the client's kernel acknowledges. Now the `'connect'` even fires.

The **shutdown**:

- `[F.]` from the client, about 200ms later: that's the `setTimeout(() => socket.end(), 200)` in the client sending FIN.
- `[F.]` from the server: Node automatically ends its side too, as covered earlier (`allowHalfOpen: false`).
- `[.]`: the final acknowledgement. The connection is closed.

---

The flags:

- `S`: SYN - Open a connection
- `.`: ACK - Acknowledges received data. Appears on almost every packet.
- `P`: PUSH - "Deliver this data to the application now".
- `F`: FIN - "I've finished sending" (graceful close).
- `R`: RST - "Abort": the connection is refused or killed.

Other fields:

- `length` is the number of payload bytes.
- `win` is how much more the receiver can accept now (this is flow control).
- `win 64` combined with `wscale 10` from the handshake means 64 * 2^10 = 65,536 bytes

### Seeing what's inside the packets

Add `-A` to print payload as text. From the same capture:

```bash
20:19:15.544367 IP 127.0.0.1.50024 > 127.0.0.1.4000: Flags [P.], seq 1:7, ..., length 6
E..:..@.@.E..........h.....a..i....@.......
......ZNhello

20:19:15.545612 IP 127.0.0.1.4000 > 127.0.0.1.50024: Flags [P.], seq 1:13, ..., length 12
E..@{.@.@..0...........h..i....g...@.4.....
..ZQ....echo: hello
```

The garbled text is the IP and TCP headers printed as characters. Your data is at the end. Use `-X` to see the same packet in hex. Two notes:

- Without `-S`, sequence numbers are counted from the start of the connection (`seq 1:7`), which is easier to read.
- This only works for unencrypted traffic. With TLS (HTTPS, `node:tls`) you'll still see the handshake, sizes and timing, but not the contents.

### Filters: capture only what you need

The quoted expression at the end of the command line is a filter. Always use one: a busy interface produces thousands of packets per second. You can combine these building blocks with `and`, `or`, `not` and parentheses:

```bash
sudo tcpdump -i any -nn 'tcp port 4000'                  # one port, either direction
sudo tcpdump -i any -nn 'tcp dst port 4000'              # only traffic going to the server
sudo tcpdump -i any -nn 'host 10.0.0.5'                  # anything to or from one machine
sudo tcpdump -i any -nn 'host 10.0.0.5 and tcp port 443'
sudo tcpdump -i any -nn 'tcp portrange 4000-4003'        # all four example servers
sudo tcpdump -i any -nn 'tcp and not port 22'            # everything except your SSH session
```

You can also filter on TCP flags, which is very useful for problems with connections:

```bash
# New connection attempts only (SYN without ACK)
sudo tcpdump -i any -nn 'tcp[tcpflags] & tcp-syn != 0 and tcp[tcpflags] & tcp-ack == 0'

# Resets only: refused or aborted connections
sudo tcpdump -i any -nn 'tcp[tcpflags] & tcp-rst != 0'

# Only packets that carry data
sudo tcpdump -i any -nn 'tcp port 4000 and tcp[tcpflags] & tcp-push != 0'
```
