> Copyright (c) 2026 Pearl Solutions. All Rights Reserved - proprietary software. See `LICENSE`. Unauthorized copying, distribution, or use is strictly prohibited.

# Deployment

The bot runs in Docker on a VPS. The code is copied into the image at build time (`COPY . .` in the `Dockerfile`), so **restarting the container never picks up new code: the image must be rebuilt**. The command that does everything is:

```bash
docker compose up -d --build
```

## First install

1. Get the code on the VPS:

   ```bash
   git clone <repository-url> pearl-solutions-bot
   cd pearl-solutions-bot
   ```

2. Create the config and fill in the token (see the README for every key):

   ```bash
   cp config.example.json config.json
   nano config.json
   ```

3. Build the image:

   ```bash
   docker compose build
   ```

4. Download the BAN address data into the Docker volume (once):

   ```bash
   chmod +x download_ban.sh
   ./download_ban.sh
   ```

5. Start the bot:

   ```bash
   docker compose up -d
   ```

## Updating

```bash
git pull
docker compose up -d --build
```

This rebuilds the `pearl-solutions-bot` image with the new code and recreates the container from it.

> Common mistake: running `docker compose up -d` without `--build` after pulling. The container restarts on the **old image** and the code does not change.

## Changing the config

`config.json` is mounted read-only into the container. Edit it on the VPS, then restart (no rebuild needed when only the config changed):

```bash
docker compose restart
```

## Useful commands

```bash
docker logs -f pearl-solutions-bot   # follow the logs
docker compose down                  # stop the bot
docker image prune -f                # remove old images after rebuilds
```
