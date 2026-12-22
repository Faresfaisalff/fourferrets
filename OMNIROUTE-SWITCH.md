# Turn OmniRoute switching on or off

These commands edit Claude Code's user settings only. They do not delete the gateway, its configuration, accounts, or keys. **Restart Claude Code after either command** for the change to take effect.

Run a command in PowerShell from any folder:

## Turn switching ON

```powershell
& "$env:USERPROFILE\omniroute-on.cmd"
```

Claude Code will use the local Headroom → OmniRoute route, which can fall back from Claude to Codex and then Gemini, as configured on this computer.

## Turn switching OFF

```powershell
& "$env:USERPROFILE\claude-direct.cmd"
```

Claude Code will use its normal Claude subscription login. The command removes the OmniRoute routing and model overrides from Claude Code's settings; it does not delete any keys or gateway files.

## This computer's current state

OmniRoute is **OFF**. Claude Code's settings have no `ANTHROPIC_BASE_URL` or OmniRoute model overrides. Restart Claude Code to use the normal Claude subscription login.

> Keep this file secret-free. Do not paste API keys, tokens, or passwords into it.
