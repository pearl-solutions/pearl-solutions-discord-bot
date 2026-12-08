#!/bin/bash
set -e

IMAGE_NAME="pearl-solutions-bot"
DATA_VOLUME="pearl-solutions-bot_geocoder_data"

if ! docker image inspect "$IMAGE_NAME" >/dev/null 2>&1; then
  echo "Error: image '$IMAGE_NAME' not found. Run 'docker compose build' first."
  exit 1
fi

echo "Downloading BAN data into volume '$DATA_VOLUME'..."
docker run --rm \
  -v "$DATA_VOLUME:/app/geocoder_data" \
  "$IMAGE_NAME" \
  node download_geocoder_data.js

echo "BAN data downloaded successfully."
