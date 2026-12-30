#!/bin/sh
# Makes dist/: a folder with the game, the engine and the editor that any web server can serve. Needs only node.
#
#   ./build.sh [<out folder>]
set -e
cd "$(dirname "$0")"
if [ ! -f engine/tools/pack-game.sh ]; then
    echo "The engine is not here yet. Run: git submodule update --init" >&2
    exit 1
fi
# the editor's ready situations: one for every chapter of the story
node tools/make-situations.js data/story.json data/situations.json
sh engine/tools/pack-game.sh . "${1:-dist}"
