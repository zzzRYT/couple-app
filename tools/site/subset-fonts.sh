#!/bin/sh
# Subsets the app display fonts to the headings of the site home pages. Rerun after changing heading copy.
# Needs fonttools and brotli: python3 -m pip install fonttools brotli
set -eu
root=$(cd "$(dirname "$0")/../.." && pwd)
fonts="$root/apps/mobile/assets/fonts"
headings() { python3 -c 'import re,sys; print("".join(re.sub(r"<[^>]+>","",h) for f in sys.argv[1:] for h in re.findall(r"<h[1-3][^>]*>(.*?)</h[1-3]>",open(f,encoding="utf-8").read(),re.S)))' "$@"; }
subset() { text=$(mktemp); headings "$@" > "$text"; pyftsubset "$font" --text-file="$text" --unicodes=U+0020-007E --flavor=woff2 --output-file="$out"; rm "$text"; }
font="$fonts/Gaegu_700Bold.ttf" out="$root/site/fonts/gaegu-700.woff2" subset "$root/site/index.html" "$root/site/en/index.html"
font="$fonts/Yomogi_400Regular.ttf" out="$root/site/fonts/yomogi-400.woff2" subset "$root/site/ja/index.html"
