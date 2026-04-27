#!/bin/sh
set -eu

npx prisma db push
node dist/src/main.js
