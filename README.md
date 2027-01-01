# An Unexpected Guest

*Niespodziewany gość*. A first-person story for the browser, in Polish.

**[▶ Play the game](https://entropyhunter.github.io/an-unexpected-guest/)** · [open it in the editor](https://entropyhunter.github.io/an-unexpected-guest/editor.html)

![A housing estate on Christmas Eve](docs/pictures/menu.png)

Christmas Eve 1990, on a Polish housing estate of concrete blocks. Tomek is ten and afraid of the dark. He is sent out
for poppy seed and plum compote while the family waits for his father, stuck at the border. It is the first Christmas
Eve without his grandfather, and there are things Tomek has not told anyone. At the table an extra place is laid for an
unexpected guest, and nobody asks who it is for.

| | |
|---|---|
| ![The cellar corridor](docs/pictures/basement.png) | ![The grocery shop](docs/pictures/shop.png) |
| ![The stairwell](docs/pictures/stairwell.png) | ![The church](docs/pictures/church.png) |

- One evening, a night and a morning, from the first errand to an ending that depends on what you did.
- A whole estate to walk: stairwells, cellars, a shop, a church, a school, a cinema, garages, a railway station, a hill
  for sledging.
- Grandpa's notebook with his unfinished matters, and many smaller stories behind other people's doors.
- Snowball fights, bottle cap races, hide-and-seek, a sleigh ride, and a video game on a cartridge.
- A quiet kind of fear. In the dark you may see things that are not there. Light and other people help.
- Recorded voices, music and sounds. Tomek's own lines are text.

The game speaks **Polish only**. The whole story is retold in English in [STORY.md](STORY.md); it gives away everything.

## Play it

The game runs [in the browser](https://entropyhunter.github.io/an-unexpected-guest/), with nothing to
install. To build your own copy you need [node](https://nodejs.org) and any web server.

```sh
git clone --recurse-submodules https://github.com/EntropyHunter/an-unexpected-guest.git
cd an-unexpected-guest
./build.sh
python3 -m http.server 8000 --directory dist
```

Open <http://localhost:8000>. The first visit fetches about 115 MB in the background; after that the game works without
a network. It needs a browser with WebGL 2, a keyboard and a mouse, and it is best with headphones.

| Key | |
|---|---|
| W A S D, Shift | walk, run |
| mouse | look around |
| E | use, talk |
| right button | throw a snowball |
| F | torch |
| Q, M, O | goals, map, pictures |
| C | hold your breath |
| Esc | pause |

## Change it

The game runs on [BleedEngine](https://github.com/EntropyHunter/BleedEngine), a small engine with its own editor. The
editor is built beside the game: open <http://localhost:8000/editor.html>, change a scene, a movement, a talk or a
script, and press F5 to play from there. **File → Save files to a folder…** writes the changes back into this
repository. See [the guide to the editor](https://github.com/EntropyHunter/BleedEngine/blob/main/docs/EDITOR.md).

| Folder | Contents |
|---|---|
| `data/` | scenes with everything that stands and shines in them, talks, texts, the story, movements, sound cues and cut scenes, as JSON |
| `scripts/` | what cannot be said by data, in the Bleed language |
| `packs/` | recordings, music and textures in containers; `sh engine/tools/pack-game.sh . --unpack <folder>` takes them out |
| `page/` | the page: menu, dialogue, styles, fonts |
| `engine/` | BleedEngine, as a git submodule |
| `tools/` | ready situations for the editor, and a check that the game needs no network |

Texts are in Polish. Names, comments and commit messages are in English.

`node tools/check-offline.js dist` plays through ten scenes with the network cut off. It needs playwright.

## Licence

The code, the scenes, the texts and the textures are under the [Apache License 2.0](LICENSE). The **voices, music and
sounds are not**: they may travel with this game only, see [RECORDINGS.md](RECORDINGS.md). The fonts have their own
licence, the SIL Open Font License 1.1, in `page/fonts/`. BleedEngine is under the MIT licence.
