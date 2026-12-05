#!/bin/bash
set -e
project_dir="$(cd "$(dirname "$0")/.." && pwd)"
workspace_dir="$(cd "$project_dir/.." && pwd)"
mkdir -p "$workspace_dir/work"
if ! curl --max-time 2 -fsS http://127.0.0.1:4173/ >/dev/null 2>&1; then
  nohup node "$project_dir/server.mjs" >"$workspace_dir/work/steady-server.log" 2>&1 </dev/null &
fi
if ! curl --max-time 2 -fsS http://127.0.0.1:4176/api/focus >/dev/null 2>&1; then
  nohup node "$project_dir/focus-service.mjs" >"$workspace_dir/work/focus-service.log" 2>&1 </dev/null &
fi
ollama_bin="$workspace_dir/work/ollama-runtime/Ollama.app/Contents/Resources/ollama"
if [ ! -x "$ollama_bin" ]; then
  ollama_bin="$(command -v ollama || true)"
fi
if [ -z "$ollama_bin" ]; then
  echo 'Install Ollama from https://ollama.com/download/mac, then run this script again.'
  exit 0
fi
mkdir -p "$workspace_dir/work/ollama-models"
export OLLAMA_MODELS="$workspace_dir/work/ollama-models"
export OLLAMA_NO_CLOUD=1
export LLAMA_ARG_DEVICE=none
export LLAMA_ARG_KV_OFFLOAD=0
export OLLAMA_HOST=127.0.0.1:11434
export OLLAMA_NUM_PARALLEL=1
export OLLAMA_MAX_LOADED_MODELS=1
if ! curl --max-time 2 -fsS http://127.0.0.1:11434/api/tags >/dev/null 2>&1; then
  nohup "$ollama_bin" serve >"$workspace_dir/work/ollama-server.log" 2>&1 </dev/null &
  for attempt in {1..30}; do
    if curl --max-time 2 -fsS http://127.0.0.1:11434/api/tags >/dev/null 2>&1; then break; fi
    sleep 1
  done
fi
if ! "$ollama_bin" list | awk '{print $1}' | grep -qx 'qwen3:4b-instruct-2507-q4_K_M'; then
  echo 'Downloading Qwen3 4B. This can take a while; completed layers are reused.'
  curl -fsS http://127.0.0.1:11434/api/pull -H 'Content-Type: application/json' -d '{"model":"qwen3:4b-instruct-2507-q4_K_M"}' >"$workspace_dir/work/ollama-instruct-pull.log" &
fi
echo 'Steady local services are ready. No terminal window is required.'
