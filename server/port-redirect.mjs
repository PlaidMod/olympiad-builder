import http from 'node:http';

const FROM_PORT = Number(process.env.REDIRECT_FROM_PORT || 8181);
const TO_PORT = Number(process.env.REDIRECT_TO_PORT || 8081);

const server = http.createServer((req, res) => {
  const target = `http://localhost:${TO_PORT}${req.url || '/'}`;
  res.writeHead(302, {
    Location: target,
    'Content-Type': 'text/plain',
  });
  res.end(`Redirecting to ${target}`);
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.log(`Port ${FROM_PORT} already in use; redirect server skipped.`);
    return;
  }
  throw error;
});

server.listen(FROM_PORT, () => {
  console.log(`Redirecting http://localhost:${FROM_PORT} -> http://localhost:${TO_PORT}`);
});
