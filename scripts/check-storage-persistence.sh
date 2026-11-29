#!/usr/bin/env bash
# Проверяет только выделенный локальный стек из docker-compose.local.yml.
set -euo pipefail
cd "$(dirname "$0")/.."
compose=(docker compose -f docker-compose.local.yml)
key="$("${compose[@]}" exec -T api node -e 'require("./utils/storage").putFile({buffer:Buffer.from("studyshare-persistence-check")}).then(key=>process.stdout.write(key)).catch(e=>{console.error(e);process.exitCode=1})')"
cleanup() {
  "${compose[@]}" exec -T api node -e 'require("./utils/storage").deleteFileBestEffort(process.argv[1])' "$key" >/dev/null || true
}
trap cleanup EXIT
"${compose[@]}" restart storage
"${compose[@]}" exec -T api node -e '
const storage = require("./utils/storage");
(async () => {
  for (let attempt = 0; attempt < 30; attempt++) {
    try {
      const item = await storage.getFile(process.argv[1]);
      const bytes = await item.Body.transformToByteArray();
      if (Buffer.from(bytes).toString() !== "studyshare-persistence-check") throw new Error("unexpected content");
      console.log("Файл сохранился после перезапуска RustFS");
      return;
    } catch (error) {
      if (attempt === 29) throw error;
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
' "$key"
