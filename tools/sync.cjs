// Run from a checkout of Launcher next to the eight app repositories.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const canonical = path.resolve(__dirname, '../shared');
const apps = ['Launcher','beurer','coupang','report','folder','ad','qna','balju','margin'];
const args = process.argv.slice(2);
const write = args.includes('--write');
const selected = args.filter(a => a !== '--write');
const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const hash = text => createHash('sha256').update(text).digest('hex');
const changes = [];
for (const app of selected.length ? selected : apps) {
  if (!apps.includes(app)) throw Error('Unknown app ' + app);
  const cwd = path.join(root, app);
  const src = path.join(cwd, 'src');
  const dest = path.join(src, 'shared');
  const lock = path.join(dest, 'lock.json');
  const old = fs.existsSync(lock) ? JSON.parse(read(lock)) : {};
  const names = new Set();
  for (const [,file] of read(path.join(src,'index.html')).matchAll(/\{\{desk:([^}]+)\}\}/g)) {
    if (!/^(css|js)\/[\w.-]+$/.test(file)) continue;
    for (const [,name] of read(path.join(src,file)).matchAll(/\{\{shared:([\w-]+\.(?:js|css))\}\}/g)) names.add(name);
  }
  const pins = {};
  for (const name of [...names].sort()) {
    const file = path.join(dest,name);
    const text = read(path.join(canonical,name));
    const current = fs.existsSync(file) ? read(file) : null;
    if (current !== null && current !== text && hash(current) !== old[name]) throw Error('Local changes in ' + file);
    pins[name] = hash(text);
    if (current !== text) changes.push({file,text});
  }
  for (const name of Object.keys(old)) {
    if (!names.has(name)) throw Error('Review unused pin and copy before removing: ' + app + '/' + name);
  }
  const text = JSON.stringify(pins,null,2)+'\n';
  if (!fs.existsSync(lock) || read(lock) !== text) changes.push({file:lock,text});
}
if (changes.length && !write) throw Error('Pending sync: '+changes.map(c=>path.relative(root,c.file)).join(', '));
for (const {file,text} of changes) {
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,text);
  console.log(path.relative(root,file));
}
for (const app of selected.length ? selected : apps) {
  const cwd = path.join(root,app);
  execFileSync(process.execPath,['build.cjs',...(write ? [] : ['--check'])],{cwd,stdio:'inherit'});
}
