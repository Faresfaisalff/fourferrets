// PreToolUse guard: refuses any shell command or search that touches the secret or client-data files.
// The settings' deny rules stop Read on these files; this also covers Bash, PowerShell, Grep and Glob,
// so a command like `cat backend/.env` or a search inside backend/secrets can never run.
//   .env files (not .env.example), backend/secrets/ (data.key, vapid.json), backend/data-import/,
//   key files (*.pem, *.key, *.p12, *.pfx).
let raw = '';
process.stdin.on('data', (c) => (raw += c));
process.stdin.on('end', () => {
  let input = {};
  try { input = JSON.parse(raw).tool_input || {}; } catch (e) { return; } // not our business: let it run
  const text = [input.command, input.path, input.pattern, input.glob, input.file_path].filter(Boolean).join('\n').replace(/\\/g, '/');
  const RULES = [
    [/(^|[\s'"`/=(:])\.env(\.(local|production|development|test))?(?![\w.-])/, 'a .env settings file'],
    [/backend\/secrets(\/|\b)|(^|[\s'"`/])secrets\/(data\.key|vapid\.json)/, 'backend/secrets (the encryption key)'],
    [/\bdata\.key\b|\bvapid\.json\b/, 'the encryption or notification keys'],
    [/data-import(\/|\b)/, 'backend/data-import (real client spreadsheets)'],
    // (*.key is left to the Read deny rule: in commands "item.key" is ordinary code)
    [/(^|[\s'"`/=*])[\w*-]+\.(pem|p12|pfx)(?![\w.])/, 'a key file']
  ];
  const hit = RULES.find(([rx]) => rx.test(text));
  if (!hit) return;
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: `Blocked by the project's secret guard: this touches ${hit[1]}. Those files hold secrets or real client data and must never be read, printed, copied or searched. Work without them, or ask the owner.`
    }
  }));
});
