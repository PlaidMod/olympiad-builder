import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';

const port = Number(process.env.PORT || 4173);
const packageBasePath = process.env.npm_package_name ? `/${process.env.npm_package_name}` : '';
const basePath = (process.env.EXPO_PUBLIC_BASE_URL || packageBasePath).replace(/\/$/, '');
const outputDirectory = resolve(process.cwd(), 'dist');
const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

http.createServer(async (request, response) => {
  const pathname = new URL(request.url || '/', 'http://localhost').pathname;
  const relativePath = pathname.startsWith(basePath) ? pathname.slice(basePath.length) : pathname;
  const requestedFile = relativePath === '/' || !relativePath ? 'index.html' : relativePath.replace(/^\/+/, '');
  const resolvedFile = resolve(outputDirectory, requestedFile);

  if (resolvedFile !== outputDirectory && !resolvedFile.startsWith(`${outputDirectory}${sep}`)) {
    response.writeHead(400).end('Invalid path');
    return;
  }

  try {
    const body = await readFile(resolvedFile);
    response.writeHead(200, { 'Content-Type': mimeTypes[extname(resolvedFile)] || 'application/octet-stream' });
    response.end(body);
  } catch {
    const body = await readFile(resolve(outputDirectory, '404.html'));
    response.writeHead(200, { 'Content-Type': mimeTypes['.html'] });
    response.end(body);
  }
}).listen(port, () => {
  console.log(`Pages preview: http://localhost:${port}${basePath}/`);
});
