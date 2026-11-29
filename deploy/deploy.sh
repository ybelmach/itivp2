#!/usr/bin/env sh
# Обновление до проверенного коммита, вызванное GitHub Actions по SSH.
set -eu
BRANCH="${1:-main}"
RELEASE="${2:-$(git rev-parse HEAD)}"

cd "$(dirname "$0")/.."

# Не уничтожать локальные изменения на сервере и не приписывать сборке
# другой SHA, если ветка продвинулась во время выполнения workflow.
if [ -n "$(git status --porcelain --untracked-files=normal)" ]; then
  echo "Рабочая копия содержит изменения; деплой остановлен" >&2
  exit 1
fi
git fetch --prune origin
git rev-parse --verify "$RELEASE^{commit}" > /dev/null
git merge-base --is-ancestor "$RELEASE" "origin/$BRANCH" || {
  echo "Коммит не принадлежит удалённой ветке" >&2
  exit 1
}
git checkout -q "$BRANCH"
git merge --ff-only "$RELEASE"
[ "$(git rev-parse HEAD)" = "$(git rev-parse "$RELEASE^{commit}")" ] || {
  echo "Версия рабочей копии не совпадает с запрошенной" >&2
  exit 1
}

cd deploy
APP_RELEASE="$RELEASE" docker compose up -d --build --remove-orphans

for i in $(seq 1 30); do
  if docker compose exec -T api wget -qO- http://127.0.0.1:3000/health > /dev/null 2>&1; then
    echo "Deployed $RELEASE"
    exit 0
  fi
  sleep 2
done
echo "API не прошёл health-check" >&2
docker compose logs --tail=50 api >&2
exit 1
