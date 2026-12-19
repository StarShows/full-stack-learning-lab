import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { mkdir, copyFile, rm, readFile, writeFile } from 'node:fs/promises';

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await build({
  entryPoints: ['src/app.jsx'], bundle: true, minify: true,
  outfile: 'dist/app.js', target: 'es2020',
  define: { 'process.env.NODE_ENV': '"production"' }, loader: { '.css': 'css' },
});
await build({
  entryPoints: ['src/runner.js'], bundle: true, minify: true,
  outfile: 'dist/runner.js', target: 'es2020',
  define: { 'process.env.NODE_ENV': '"development"' },
});
await copyFile('src/index.html', 'dist/index.html');
console.log('Built local application and isolated exercise runner.');

for(const name of ['sw.js','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png'])await copyFile('src/'+name,'dist/'+name);

// A content-addressed cache keeps matching HTML, bundles, runner and styles together.
const releaseFiles=['index.html','app.js','app.css','runner.js','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png','sw.js'];
const digest=createHash('sha256');for(const file of releaseFiles)digest.update(await readFile('dist/'+file));
await writeFile('dist/sw.js',(await readFile('dist/sw.js','utf8')).replace('__OFFLINE_VERSION__',digest.digest('hex').slice(0,20)));
