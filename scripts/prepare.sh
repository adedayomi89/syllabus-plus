#!/usr/bin/env bash
# Usage: bash scripts/prepare.sh desktop|mobile
set -euo pipefail
TARGET="$1"; VERSION="${GITHUB_REF_NAME#v}"
[ -n "${WEB_BUILD_CMD:-}" ] && bash -c "$WEB_BUILD_CMD"
rm -rf "$TARGET/www"; mkdir -p "$TARGET/www"
if [ "${WEB_DIR:-.}" = "." ]; then
  [ -n "${WEB_ITEMS:-}" ] || { echo "WEB_ITEMS must list the site files when WEB_DIR is '.'"; exit 1; }
  for i in $WEB_ITEMS; do cp -r "$i" "$TARGET/www/"; done
else
  cp -r "$WEB_DIR"/. "$TARGET/www/"
fi
[ -f "$TARGET/www/index.html" ] || { echo "No index.html in $TARGET/www. Check WEB_DIR / WEB_ITEMS."; exit 1; }
printf 'window.APP_CONFIG={version:"%s",repo:"%s"};\n' "$VERSION" "$GITHUB_REPOSITORY" > "$TARGET/www/app-config.js"
cp native/native-update.js "$TARGET/www/native-update.js"
cp native/native-shell.js "$TARGET/www/native-shell.js"
sed -i 's|</head>|<script src="/app-config.js"></script><script src="/native-shell.js"></script><script src="/native-update.js"></script></head>|' "$TARGET/www/index.html"
grep -q "native-update.js" "$TARGET/www/index.html" || { echo "Could not inject scripts: index.html has no </head> tag"; exit 1; }
echo "Prepared $TARGET/www for version $VERSION"
