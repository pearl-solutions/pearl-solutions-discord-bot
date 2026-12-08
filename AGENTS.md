# AGENTS.md

Instructions for AI coding agents (Claude Code, Codex, Cursor, ...) working on this repository.

## Project

Discord bot built with Node.js (CommonJS) and discord.js v14. See `README.md` for the command list, configuration and project structure, and `DEPLOYMENT.md` for the Docker deployment.

- Entry point: `index.js`. Each slash command is a class in `src/commands/` exposing `name`, `data` (a `SlashCommandBuilder`) and `execute(interaction)`.
- A new command must be registered in `src/handlers/commandHandler.js` (`loadCommands`) **and** listed in `COMMANDS_LIST` in `src/commands/help.js`, and added to the table in `README.md`.
- Secrets live in `config.json`, which is git-ignored. Never commit it, never hardcode tokens, keys or IDs in the code: add a key to `config.json` and document it in `config.example.json` and `README.md`.
- `geocoder_data/` is large downloaded data: never commit it.

## Language

Everything in the repository is written in **English**: code, identifiers, comments, user-facing bot messages, documentation, commit messages and pull requests. (Data such as French first names or BAN column names stays as is.)

## Code style

- Match the existing style: 2-space indentation, double quotes, semicolons, `async`/`await`.
- Every source file starts with the Pearl Solutions copyright header (copy it from an existing file).
- Reply to Discord within 3 seconds: call `interaction.deferReply()` before any slow work.
- Run `npm test` before committing: it syntax-checks every file and validates that each command is registered, has a valid slash command definition and is listed in `/help`. CI (`.github/workflows/ci.yml`) runs the same checks plus a Docker build, so a red CI blocks the merge.

## Commits

All commits, including those written by AI agents, **must** follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):

```
<type>(<optional scope>): <short summary>

<optional body: what changed and why>

<optional footer(s)>
```

- **type**: `feat`, `fix`, `refactor`, `perf`, `docs`, `style`, `test`, `build`, `ci`, `chore` or `revert`.
- **scope**: optional, the area touched, usually the command or module name (e.g. `feat(geocoder): ...`, `fix(proxytest): ...`, `build(docker): ...`).
- **summary**: English, imperative mood ("add", not "added" or "adds"), lowercase first letter, no trailing period, 72 characters max.
- **body**: optional, wrapped at 72 characters, explains *why* rather than *how*.
- **breaking changes**: add `!` after the type/scope (e.g. `feat(catchall)!: rename option`) and a `BREAKING CHANGE:` footer. Renaming or removing a slash command or one of its options is a breaking change.
- Pull request titles follow the same format: CI rejects a PR whose title is not a Conventional Commit.
- One logical change per commit. Do not mix a refactor with a feature.
- Never commit `config.json`, `node_modules/`, `geocoder_data/` or any secret.
- Only commit or push when the user asks for it.

Examples:

```
feat(shuffle): support merging up to 10 files
fix(leclerc): retry on HTTP 429 before failing
docs: document the logChannelId config key
build(deps): bump discord.js to 14.16
```
