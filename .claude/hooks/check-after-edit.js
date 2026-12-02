// PostToolUse check after every Edit/Write of a JavaScript file in backend/, frontend/js/ or frontend/staff/js/:
// 1) the file must still be valid JavaScript (node --check), 2) the quick server tests must pass
// (npm test in backend/: money sums, chatbot privacy, login limits, English/Arabic texts; < 2 s).
// A failure is sent back to Claude to fix before going on. Other files are ignored.
const { execFileSync } = require('child_process');
const path = require('path');

let raw = '';
process.stdin.on('data', (c) => (raw += c));
process.stdin.on('end', () => {
  let file = '';
  try { const j = JSON.parse(raw); file = (j.tool_input && j.tool_input.file_path) || (j.tool_response && j.tool_response.filePath) || ''; } catch (e) { return; }
  const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const rel = path.relative(root, path.resolve(root, file)).replace(/\\/g, '/');
  if (!/\.(c|m)?js$/.test(rel) || !/^(backend\/(?!node_modules\/)|frontend\/js\/|frontend\/staff\/js\/)/.test(rel) || /\.min\.js$/.test(rel)) return;

  const fail = (what, out) => process.stdout.write(JSON.stringify({
    decision: 'block',
    reason: `${what} after editing ${rel}:\n${String(out || '').trim().split('\n').slice(-25).join('\n')}\nFix this before continuing.`
  }));
  try {
    execFileSync(process.execPath, ['--check', path.join(root, rel)], { stdio: 'pipe' });
  } catch (e) { return fail('JavaScript syntax error', (e.stderr || e.stdout || e.message).toString()); }
  try {
    execFileSync(process.execPath, ['--test', 'test/'], { cwd: path.join(root, 'backend'), stdio: 'pipe', timeout: 50000 });
  } catch (e) { return fail('Server tests failed', ((e.stdout || '') + (e.stderr || '')).toString() || e.message); }
});
