#!/bin/bash
# Pull required Ollama models for QAForge
set -euo pipefail

MODELS=("llama3" "qwen2.5-coder" "deepseek-coder")

for model in "${MODELS[@]}"; do
  echo "Pulling model: $model"
  docker exec qaforge-ollama ollama pull "$model"
done

echo "All models pulled successfully."
