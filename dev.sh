#!/usr/bin/env bash
# Sobe MySQL (docker), API (Express) e frontend (Vite) juntos.
set -e
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "▶ Subindo MySQL (docker-compose)..."
( cd "$ROOT/api" && docker compose up -d )

echo "▶ Iniciando API (http://localhost:3333) e Frontend (http://localhost:5173)..."
cleanup() { echo; echo "⏹  Encerrando..."; kill 0 2>/dev/null; }
trap cleanup EXIT INT TERM

( cd "$ROOT/api" && npm run dev ) &
( cd "$ROOT/frontend" && npm run dev ) &

wait
