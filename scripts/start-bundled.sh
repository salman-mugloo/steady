#!/bin/bash
set -euo pipefail
runtime_dir="$(cd "$(dirname "$0")" && pwd)"
data_dir="$HOME/Library/Application Support/Steady"
mkdir -p "$data_dir"
export STEADY_DATA_DIR="$data_dir"
export STEADY_FOCUS_FILE="$data_dir/focus-state.json"
export PATH="$runtime_dir/bin:/usr/bin:/bin:/usr/sbin:/sbin"
# Replace only Steady's older service processes, never unrelated listeners.
for port in 4173 4176; do
  for pid in $(/usr/sbin/lsof -t -a -iTCP:$port -sTCP:LISTEN 2>/dev/null || true); do
    command_text="$(/bin/ps -p "$pid" -o command= 2>/dev/null || true)"
    case "$command_text" in
      *"$runtime_dir/server.mjs"*|*"$runtime_dir/focus-service.mjs"*) ;;
      *"/steady/server.mjs"*|*"/steady/focus-service.mjs"*|*"/runtime/server.mjs"*|*"/runtime/focus-service.mjs"*) kill "$pid" || true ;;
    esac
  done
done
if ! curl --max-time 2 -fsS http://127.0.0.1:4173/ >/dev/null 2>&1; then
 nohup "$runtime_dir/bin/node" "$runtime_dir/server.mjs" >"$data_dir/server.log" 2>&1 </dev/null &
fi
if ! curl --max-time 2 -fsS http://127.0.0.1:4176/api/focus >/dev/null 2>&1; then
 nohup "$runtime_dir/bin/node" "$runtime_dir/focus-service.mjs" >"$data_dir/focus.log" 2>&1 </dev/null &
fi
export OLLAMA_MODELS="$data_dir/Models"
export OLLAMA_NO_CLOUD=1 LLAMA_ARG_DEVICE=none LLAMA_ARG_KV_OFFLOAD=0 OLLAMA_HOST=127.0.0.1:11434 OLLAMA_NUM_PARALLEL=1 OLLAMA_MAX_LOADED_MODELS=1
if ! curl --max-time 2 -fsS http://127.0.0.1:11434/api/tags >/dev/null 2>&1; then
 nohup "$runtime_dir/ollama/ollama" serve >"$data_dir/ollama.log" 2>&1 </dev/null &
fi
