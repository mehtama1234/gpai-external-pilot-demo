// Builds guide/data/manifest.json from the repo's real CI workflows and file tree.
// No dependencies. Run: node guide/build-manifest.mjs  (add --check to fail if stale)
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const WF_DIR = join(ROOT, '.github/workflows');
const KEYS = ['bundle', 'baseline-outputs', 'candidate-outputs', 'trusted-pubkey', 'old-envelope', 'new-envelope', 'release-tag'];

function tarMembers(path) {
  const buf = gunzipSync(readFileSync(join(ROOT, path)));
  const out = [];
  for (let off = 0; off + 512 <= buf.length;) {
    const name = buf.toString('utf8', off, off + 100).replace(/\0.*$/s, '');
    if (!name) break;
    const size = parseInt(buf.toString('utf8', off + 124, off + 136).replace(/\0.*$/s, '').trim() || '0', 8);
    const type = buf.toString('utf8', off + 156, off + 157);
    if (type === '0' || type === '\0' || type === '') out.push({ name: name.replace(/^\.\//, ''), size });
    off += 512 + Math.ceil(size / 512) * 512;
  }
  return out;
}

function parseWorkflow(file) {
  const lines = readFileSync(join(WF_DIR, file), 'utf8').split('\n');
  const steps = [];
  let job = null, step = null, inJobs = false;
  lines.forEach((ln, i) => {
    if (/^jobs:\s*$/.test(ln)) { inJobs = true; return; }
    if (!inJobs) return;
    let m;
    if ((m = ln.match(/^  ([A-Za-z0-9_-]+):\s*$/))) { job = { id: m[1], line: i + 1 }; step = null; return; }
    if ((m = ln.match(/^      - (name|uses):\s*(.+)$/))) { step = { name: m[1] === 'name' ? m[2].trim() : null, line: i + 1, inputs: {}, id: null, continueOnError: false }; return; }
    if (!step || !job) return;
    if ((m = ln.match(/^        id:\s*(\S+)/))) step.id = m[1];
    if (/^        continue-on-error:\s*true/.test(ln)) step.continueOnError = true;
    if ((m = ln.match(/^        uses:\s*(\S+gpai-policy-gate@(\S+))/))) {
      step.action = m[1]; step.tag = m[2]; step.actionLine = i + 1;
      step.job = job.id; step.jobLine = job.line; step.workflow = file;
      steps.push(step);
    }
    if ((m = ln.match(/^          ([a-z-]+):\s*"?([^"\n]*)"?\s*$/)) && KEYS.includes(m[1])) step.inputs[m[1]] = { value: m[2].trim(), line: i + 1 };
  });
  return steps;
}

const files = readdirSync(WF_DIR).filter((f) => /\.ya?ml$/.test(f)).sort();
const gates = files.flatMap(parseWorkflow).map((s, n) => {
  const refs = {};
  for (const [k, v] of Object.entries(s.inputs)) {
    if (k === 'release-tag') continue;
    refs[k] = { path: v.value, line: v.line, exists: existsSync(join(ROOT, v.value)) };
  }
  return {
    n: n + 1,
    id: `${s.job}${s.id ? '.' + s.id : ''}`,
    workflow: `.github/workflows/${s.workflow}`,
    job: s.job, jobLine: s.jobLine, step: s.name, stepLine: s.line,
    tag: s.tag, actionLine: s.actionLine,
    expects: s.continueOnError ? 'block' : 'pass',
    refs,
  };
});

const bundles = readdirSync(join(ROOT, 'incidents')).filter((f) => f.endsWith('.tar.gz')).sort().map((f) => {
  const p = `incidents/${f}`;
  const members = tarMembers(p);
  return { path: p, bytes: statSync(join(ROOT, p)).size, members, signed: members.some((m) => /MANIFEST\.sig$/.test(m.name)) };
});
const listDir = (d, re) => readdirSync(join(ROOT, d)).filter((f) => re.test(f)).sort().map((f) => `${d}/${f}`);

const manifest = {
  schema: 'guide.gpai-external-pilot-demo.manifest.v1',
  generatedFrom: files.map((f) => `.github/workflows/${f}`),
  gates,
  bundles,
  outputs: listDir('outputs', /\.jsonl$/),
  envelopes: listDir('envelopes', /\.json$/),
  pubkeys: listDir('incidents', /\.pem$/),
};
const json = JSON.stringify(manifest, null, 2) + '\n';
const target = join(ROOT, 'guide/data/manifest.json');
if (process.argv.includes('--check')) {
  const cur = existsSync(target) ? readFileSync(target, 'utf8') : '';
  if (cur !== json) { console.error('guide/data/manifest.json is stale: run node guide/build-manifest.mjs'); process.exit(1); }
  console.log('manifest up to date');
} else {
  writeFileSync(target, json);
  console.log(`wrote ${gates.length} gate steps, ${bundles.length} bundles`);
}
