> Copyright (c) 2026 Pearl Solutions

# Pearl Solutions Bot

Discord bot for the Pearl Solutions community: data generators (emails, phone numbers, names), file utilities, proxy testing, address lookup and stock checks.

## Commands

| Command | Description |
| --- | --- |
| `/help` | List every command with its options |
| `/ping` | Bot latency (WebSocket and API) |
| `/jigg` | Generate variations of a text (insertions, typos, letter repeats) |
| `/phone` | Random phone numbers from a schema (`X` = random digit) |
| `/catchall` | Random email addresses for a catch-all domain |
| `/dottrick` | Gmail dot-trick variations |
| `/plustrick` | `+tag` email variations, from one address or a file |
| `/suffixer` | Numbered sequence after a text (`pepsi-1`, `pepsi-2`, ...) |
| `/generate_name` | Random first/last names exported as CSV |
| `/force_promo_zal` | Prefix promo codes with `FORCE_` |
| `/shuffle` | Shuffle the lines of up to 10 CSV/TXT files (CSV headers kept) |
| `/filter` | Filter the lines of a file with a pattern or regex |
| `/dedupe` | Remove duplicate lines from up to 5 CSV/TXT files (optional Gmail dot/`+tag` normalization) |
| `/split` | Split a CSV/TXT file into several files, by number of parts or lines per file |
| `/proxytest` | Test a list of proxies and export the results as CSV |
| `/proxy_format` | Convert proxies between `ip:port:user:pass`, `user:pass@ip:port`, `http://` and `socks5://` |
| `/password` | Strong random passwords, or `email:password` pairs from a list of emails (private reply) |
| `/geocoder` | Addresses within a radius around a French address |
| `/size_chart` | Convert shoe sizes between EU, US, UK and CM |
| `/leclerc` | Check E.Leclerc stock for a product EAN |
| `/micromania` | Exact per-store stock (and optionally online stock) of a Micromania product |

## Requirements

- Node.js 18 or later (Docker image uses Node 20)
- A Discord application with a bot token, with the **Server Members** and **Message Content** privileged intents enabled

## Setup

```bash
npm install
cp config.example.json config.json
```

Fill in `config.json`:

| Key | Description |
| --- | --- |
| `token` | Discord bot token |
| `logChannelId` | Optional channel ID where every executed command is logged (leave empty to disable) |
| `presence.name` | Activity text shown on the bot's profile (leave empty for none) |
| `presence.type` | Discord activity type (`0` Playing, `2` Listening, `3` Watching, `5` Competing) |
| `presence.status` | `online`, `idle`, `dnd` or `invisible` |

`config.json` holds the bot token: it is git-ignored and must never be committed.

### Geocoder data

`/geocoder` reads the French national address database (BAN) from `geocoder_data/` (about 900 MB, git-ignored). Download it once:

```bash
npm run download-geocoder-data
```

## Running

```bash
npm start      # production
npm run dev    # restarts on file changes
```

Slash commands are registered globally when the bot starts.

## Checks

```bash
npm test       # syntax check + slash command validation
```

GitHub Actions runs on every push to `main` and every pull request (`.github/workflows/ci.yml`):

- **Lint & check commands**: `npm run lint`, `npm run check` and `npm audit` on production dependencies
- **Docker build**: makes sure the image still builds
- **Conventional PR title**: the PR title must follow [Conventional Commits](https://www.conventionalcommits.org/) (see `AGENTS.md`)

## Deployment

The bot runs in Docker on a VPS. See [DEPLOYMENT.md](DEPLOYMENT.md).

## Project structure

```
index.js                  Entry point (loads config.json, starts the bot)
src/bot.js                Discord client, presence and event wiring
src/handlers/             Slash command routing/logging and mention replies
src/commands/             One file per slash command
src/services/             External data sources (BAN geocoder, Leclerc API, Micromania)
src/utils/                Shared helpers (reading uploaded text files)
scripts/check.js          CI check: validates every slash command
download_geocoder_data.js Downloads the BAN address files
```

## License

MIT. See [LICENSE](LICENSE).
