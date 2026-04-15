// build.mjs - esbuild bundler for boost.
// Produces /dist/boost.js (readable + sourcemap) and /dist/boost.min.js (minified).
// Usage:
//   node build.mjs            -> one-off build
//   node build.mjs --watch    -> watch mode
//   node build.mjs --serve    -> also serve /examples at http://localhost:8080

import esbuild from 'esbuild';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const args = new Set(process.argv.slice(2));
const watch = args.has('--watch');
const serve = args.has('--serve');

const common = {
  entryPoints: [path.join(__dirname, 'src/index.ts')],
  bundle: true,
  format: 'iife',
  target: ['es2018'],
  logLevel: 'info',
  legalComments: 'none',
};

const readable = {
  ...common,
  outfile: path.join(__dirname, 'dist/boost.js'),
  minify: false,
  sourcemap: true,
};

const minified = {
  ...common,
  outfile: path.join(__dirname, 'dist/boost.min.js'),
  minify: true,
  sourcemap: false,
};

async function buildOnce() {
  await Promise.all([esbuild.build(readable), esbuild.build(minified)]);
  const size = fs.statSync(minified.outfile).size;
  console.log(`[boost] built boost.min.js: ${size} bytes (${(size / 1024).toFixed(2)} KB)`);
}

async function watchMode() {
  const ctxA = await esbuild.context(readable);
  const ctxB = await esbuild.context(minified);
  await ctxA.watch();
  await ctxB.watch();
  console.log('[boost] watching for changes...');
}

function startServer() {
  const root = path.join(__dirname, 'examples');
  const distRoot = path.join(__dirname, 'dist');
  const mime = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.map': 'application/json; charset=utf-8',
  };
  const server = http.createServer((req, res) => {
    let urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    if (urlPath === '/') urlPath = '/index.html';
    let filePath;
    if (urlPath.startsWith('/dist/')) {
      filePath = path.join(distRoot, urlPath.replace('/dist/', ''));
    } else {
      filePath = path.join(root, urlPath);
    }
    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath);
      res.writeHead(200, { 'Content-Type': mime[ext] || 'text/plain' });
      res.end(data);
    });
  });
  server.listen(8080, () => {
    console.log('[boost] examples server at http://localhost:8080/');
  });
}

if (watch) {
  await watchMode();
  if (serve) startServer();
} else {
  await buildOnce();
  if (serve) startServer();
}
