#!/bin/sh
node --test test/*.test.mjs 2>&1 | grep -E "^not ok|rror:|expected:|actual:|^# (pass|fail)|test.mjs:"
