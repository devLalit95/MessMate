#!/usr/bin/env bash
# Run from the frontend/ folder:  bash scripts/find-hardcoded-colors.sh
# Lists every place in existing modules that bypasses the theme tokens.
grep -rnE "(bg|text|border|ring|from|to|via|fill|stroke|divide|outline)-(white|black|gray|slate|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)(-[0-9]{2,3})?|#[0-9a-fA-F]{3,8}\b|rgba?\(" \
  src --include=*.jsx --include=*.js --include=*.css \
  --exclude-dir=node_modules --exclude=theme.css --exclude=theme.v3.css --exclude=components.css \
  | sed 's/^/  /'
echo; echo "Fix each line using the mapping table in README.md section 5."
