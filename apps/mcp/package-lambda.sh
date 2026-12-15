#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
mkdir -p .build/lambda
bun build apps/mcp/lambda.js --target=node --outfile=.build/lambda/index.mjs
cd .build/lambda
zip -q -X - index.mjs > ../mindvault-lambda.zip
