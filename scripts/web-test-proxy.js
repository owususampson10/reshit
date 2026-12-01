// Browser testing only. Passes http://localhost:8090 on to Expo on port 8081 and
// adds the headers expo-sqlite needs on web. Expo's dev page can't set them itself.
// Run: npx expo start, then: node scripts/web-test-proxy.js
const http = require("node:http");
const net = require("node:net");

const EXPO = { host: "127.0.0.1", port: 8081 };
const PORT = 8090;

const server = http.createServer((req, res) => {
  const upstream = http.request(
    {
      ...EXPO,
      path: req.url,
      method: req.method,
      headers: { ...req.headers, host: `localhost:${EXPO.port}` },
    },
    (reply) => {
      res.writeHead(reply.statusCode, {
        ...reply.headers,
        "cross-origin-embedder-policy": "credentialless",
        "cross-origin-opener-policy": "same-origin",
      });
      reply.pipe(res);
    },
  );
  upstream.on("error", (error) => {
    if (!res.headersSent) res.writeHead(502);
    res.end(`Expo isn't answering: ${error.message}`);
  });
  req.pipe(upstream);
});

// Live reload uses a WebSocket, so pass those through untouched.
server.on("upgrade", (req, socket, head) => {
  const upstream = net.connect(EXPO.port, EXPO.host, () => {
    const headers = Object.entries(req.headers)
      .map(([name, value]) => `${name}: ${value}`)
      .join("\r\n");
    upstream.write(`${req.method} ${req.url} HTTP/1.1\r\n${headers}\r\n\r\n`);
    upstream.write(head);
    upstream.pipe(socket).pipe(upstream);
  });
  upstream.on("error", () => socket.destroy());
  socket.on("error", () => upstream.destroy());
});

// 127.0.0.1 keeps it on this Mac only.
server.listen(PORT, "127.0.0.1", () =>
  console.log(`Browser test page: http://localhost:${PORT}`),
);
