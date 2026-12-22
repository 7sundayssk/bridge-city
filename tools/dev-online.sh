#!/bin/sh
# Runs the real lobby server on this Mac only: http://127.0.0.1:8799
cd "$(dirname "$0")/../online" && WRANGLER_SEND_METRICS=false exec "${WRANGLER:-wrangler}" dev --local --ip 127.0.0.1 --port 8799 --show-interactive-dev-session=false
