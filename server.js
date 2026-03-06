const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = process.env.PORT || 3000;
const UPLOAD_DIR = path.join(__dirname, 'uploads');
// SHARE_DIR: directory to browse. Pass as env var or CLI arg, defaults to uploads
const SHARE_DIR = path.resolve(process.env.SHARE_DIR || process.argv[2] || UPLOAD_DIR);

if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

function getLocalIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) return iface.address;
    }
  }
  return 'localhost';
}

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  if (bytes < 1024 * 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + ' MB';
  return (bytes / 1024 / 1024 / 1024).toFixed(1) + ' GB';
}

function getMime(filename) {
  const ext = path.extname(filename).toLowerCase();
  const types = {
    '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
    '.json': 'application/json', '.txt': 'text/plain',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
    '.gif': 'image/gif', '.svg': 'image/svg+xml', '.webp': 'image/webp',
    '.pdf': 'application/pdf',
    '.zip': 'application/zip', '.tar': 'application/x-tar',
    '.gz': 'application/gzip', '.rar': 'application/vnd.rar',
    '.7z': 'application/x-7z-compressed',
    '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.webm': 'video/webm',
  };
  return types[ext] || 'application/octet-stream';
}

function parseMultipart(body, boundary) {
  const files = [];
  const boundaryBuf = Buffer.from('--' + boundary);
  let start = 0;
  while (true) {
    const boundaryIdx = body.indexOf(boundaryBuf, start);
    if (boundaryIdx === -1) break;
    const headerStart = boundaryIdx + boundaryBuf.length + 2;
    const headerEnd = body.indexOf(Buffer.from('\r\n\r\n'), headerStart);
    if (headerEnd === -1) break;
    const header = body.slice(headerStart, headerEnd).toString();
    const filenameMatch = header.match(/filename="([^"]+)"/);
    if (filenameMatch) {
      const dataStart = headerEnd + 4;
      const nextBoundary = body.indexOf(boundaryBuf, dataStart);
      const dataEnd = nextBoundary === -1 ? body.length : nextBoundary - 2;
      files.push({ filename: path.basename(filenameMatch[1]), data: body.slice(dataStart, dataEnd) });
    }
    start = boundaryIdx + boundaryBuf.length;
  }
  return files;
}

function renderPage(title, content) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: system-ui, sans-serif; background: #f0f2f5; color: #222; padding: 24px 16px; }
  h1 { font-size: 1.4rem; margin-bottom: 20px; }
  h2 { font-size: 1.1rem; margin-bottom: 16px; color: #444; }
  .card { background: white; border-radius: 12px; padding: 24px; max-width: 800px; margin: 0 auto 20px; box-shadow: 0 2px 10px #0001; }
  .breadcrumb { font-size: .9rem; margin-bottom: 16px; color: #888; }
  .breadcrumb a { color: #4f8ef7; text-decoration: none; }
  .breadcrumb a:hover { text-decoration: underline; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; padding: 8px 12px; border-bottom: 2px solid #eee; font-size: .8rem; color: #999; text-transform: uppercase; letter-spacing: .04em; }
  td { padding: 10px 12px; border-bottom: 1px solid #f2f2f2; font-size: .95rem; }
  tr:last-child td { border-bottom: none; }
  tr:hover td { background: #fafafa; }
  a { color: #4f8ef7; text-decoration: none; }
  a:hover { text-decoration: underline; }
  a.del { color: #e03; font-size: .85rem; }
  .icon { margin-right: 6px; }
  label.drop { display: flex; flex-direction: column; align-items: center; justify-content: center;
    border: 2px dashed #ccc; border-radius: 8px; padding: 28px; cursor: pointer;
    transition: border-color .2s, background .2s; gap: 6px; }
  label.drop:hover, label.drop.drag { border-color: #4f8ef7; background: #f0f6ff; }
  label.drop .ico { font-size: 2rem; }
  label.drop p { color: #666; font-size: .9rem; }
  input[type=file] { display: none; }
  button { margin-top: 14px; width: 100%; padding: 11px; border: none; border-radius: 8px;
    background: #4f8ef7; color: white; font-size: 1rem; cursor: pointer; font-weight: 600; transition: background .2s; }
  button:hover { background: #3a7de0; }
  #status { margin-top: 10px; font-size: .88rem; color: #4f8ef7; min-height: 1.2em; text-align: center; }
  #filenames { margin-top: 8px; font-size: .83rem; color: #666; word-break: break-all; }
  .empty { text-align: center; color: #aaa; padding: 28px; }
  .badge { display:inline-block; font-size:.72rem; padding:2px 7px; border-radius:20px; background:#f0f0f0; color:#666; margin-left:6px; }
</style>
</head>
<body>${content}</body>
</html>`;
}

function browseDir(reqPath) {
  // reqPath is URL path like /browse or /browse/subdir
  const rel = reqPath.replace(/^\/browse\/?/, '') || '';
  const absDir = path.resolve(path.join(SHARE_DIR, rel));

  // Security: must stay within SHARE_DIR
  if (!absDir.startsWith(SHARE_DIR)) return null;
  if (!fs.existsSync(absDir) || !fs.statSync(absDir).isDirectory()) return null;

  const entries = fs.readdirSync(absDir, { withFileTypes: true });
  const dirs = entries.filter(e => e.isDirectory()).sort((a, b) => a.name.localeCompare(b.name));
  const files = entries.filter(e => e.isFile()).sort((a, b) => a.name.localeCompare(b.name));

  const parts = rel ? rel.split('/') : [];
  let breadcrumb = `<a href="/browse">Home</a>`;
  let built = '';
  for (const part of parts) {
    built += '/' + part;
    breadcrumb += ` / <a href="/browse${built}">${part}</a>`;
  }

  let rows = '';
  if (rel) {
    const parentRel = parts.slice(0, -1).join('/');
    rows += `<tr><td colspan="3"><a href="/browse${parentRel ? '/' + parentRel : ''}">.. (up)</a></td></tr>`;
  }
  for (const d of dirs) {
    const link = `/browse/${rel ? rel + '/' : ''}${encodeURIComponent(d.name)}`;
    rows += `<tr><td><span class="icon">📁</span><a href="${link}">${d.name}</a></td><td>—</td><td></td></tr>`;
  }
  for (const f of files) {
    const stat = fs.statSync(path.join(absDir, f.name));
    const dlRel = (rel ? rel + '/' : '') + encodeURIComponent(f.name);
    rows += `<tr>
      <td><span class="icon">📄</span><a href="/file/${dlRel}" download>${f.name}</a></td>
      <td style="color:#888;white-space:nowrap">${formatSize(stat.size)}</td>
      <td></td>
    </tr>`;
  }
  if (!dirs.length && !files.length) rows = `<tr><td colspan="3" class="empty">Empty folder</td></tr>`;

  const sharedLabel = SHARE_DIR === UPLOAD_DIR ? 'uploads' : SHARE_DIR;
  const content = `
<div class="card">
  <h1>Local File Share</h1>
  <h2>Upload Files</h2>
  <form id="uploadForm" action="/upload" method="POST" enctype="multipart/form-data">
    <label class="drop" for="fileInput" id="dropZone">
      <span class="ico">📂</span>
      <p>Click or drag & drop — any file type (zip, folders zipped, etc.)</p>
    </label>
    <input type="file" id="fileInput" name="files" multiple>
    <div id="filenames"></div>
    <button type="submit">Upload to shared folder</button>
    <div id="status"></div>
  </form>
</div>
<div class="card">
  <div class="breadcrumb">${breadcrumb} <span class="badge">${sharedLabel}</span></div>
  <table>
    <thead><tr><th>Name</th><th>Size</th><th></th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
</div>
<script>
  const input = document.getElementById('fileInput');
  const drop = document.getElementById('dropZone');
  const names = document.getElementById('filenames');
  const form = document.getElementById('uploadForm');
  const status = document.getElementById('status');
  input.addEventListener('change', () => { names.textContent = [...input.files].map(f=>f.name).join(', '); });
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('drag'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
  drop.addEventListener('drop', e => {
    e.preventDefault(); drop.classList.remove('drag');
    const dt = e.dataTransfer;
    input.files = dt.files;
    names.textContent = [...dt.files].map(f=>f.name).join(', ');
  });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!input.files.length) { status.textContent = 'Select at least one file.'; return; }
    status.textContent = 'Uploading...';
    const res = await fetch('/upload', { method: 'POST', body: new FormData(form) });
    if (res.ok) { status.textContent = 'Done! Files uploaded.'; setTimeout(()=>location.reload(), 800); }
    else { status.textContent = 'Upload failed.'; }
  });
</script>`;

  return renderPage('Local File Share', content);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost`);
  const pathname = url.pathname;

  // Root → redirect to browse
  if (req.method === 'GET' && pathname === '/') {
    res.writeHead(302, { Location: '/browse' });
    return res.end();
  }

  // Browse directory
  if (req.method === 'GET' && (pathname === '/browse' || pathname.startsWith('/browse/'))) {
    const html = browseDir(pathname);
    if (!html) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(html);
  }

  // Download file from shared dir
  if (req.method === 'GET' && pathname.startsWith('/file/')) {
    const rel = decodeURIComponent(pathname.slice('/file/'.length));
    const filePath = path.resolve(path.join(SHARE_DIR, rel));
    if (!filePath.startsWith(SHARE_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404); return res.end('Not found');
    }
    const name = path.basename(filePath);
    const stat = fs.statSync(filePath);
    res.writeHead(200, {
      'Content-Type': getMime(name),
      'Content-Disposition': `attachment; filename="${name}"`,
      'Content-Length': stat.size,
    });
    return fs.createReadStream(filePath).pipe(res);
  }

  // Upload files (saved to UPLOAD_DIR)
  if (req.method === 'POST' && pathname === '/upload') {
    const ct = req.headers['content-type'] || '';
    const boundaryMatch = ct.match(/boundary=(.+)/);
    if (!boundaryMatch) { res.writeHead(400); return res.end('Bad request'); }
    const boundary = boundaryMatch[1];
    const chunks = [];
    req.on('data', chunk => chunks.push(chunk));
    req.on('end', () => {
      const body = Buffer.concat(chunks);
      const files = parseMultipart(body, boundary);
      for (const file of files) {
        if (!file.filename) continue;
        fs.writeFileSync(path.join(UPLOAD_DIR, file.filename), file.data);
        console.log(`Uploaded: ${file.filename} (${formatSize(file.data.length)})`);
      }
      res.writeHead(200); res.end('OK');
    });
    return;
  }

  res.writeHead(404); res.end('Not found');
});

function printBanner(port) {
  const ip = getLocalIP();
  console.log('');
  console.log('  Local File Share');
  console.log('  ────────────────────────────────');
  console.log(`  Local:   http://localhost:${port}`);
  console.log(`  Network: http://${ip}:${port}  ← share this`);
  console.log('');
  console.log(`  Sharing: ${SHARE_DIR}`);
  console.log('');
  console.log('  To share a different folder:');
  console.log(`  SHARE_DIR=/path/to/folder node server.js`);
  console.log('');
}

function randomPort() {
  return Math.floor(Math.random() * (9999 - 3000 + 1) + 3000);
}

function startServer(port, attempts) {
  if (attempts > 10) {
    console.error('Could not find a free port after 10 attempts. Exiting.');
    process.exit(1);
  }
  server.listen(port, '0.0.0.0');
  server.once('listening', () => printBanner(port));
  server.once('error', err => {
    if (err.code === 'EADDRINUSE') {
      const next = randomPort();
      console.log(`Port ${port} is in use. Trying port ${next}...`);
      server.removeAllListeners('error');
      server.removeAllListeners('listening');
      startServer(next, attempts + 1);
    } else {
      throw err;
    }
  });
}

startServer(PORT, 0);
