<!-- built by scripts/pages.mjs -->

<p><a href="../../DONE.md">← Done and learned</a></p>

<p><img src="done-cases-top.svg" width="100%" alt="The case files"></p>

> **Stadtgold export took 25 minutes**<br>
> 🔍 primitives were created straight into the big builder meshes<br>
> 🔧 cached templates, now about 10 seconds

> **Buildings squeezed or pressed into each other on narrow and corner lots**<br>
> 🔍 buildings were scaled to the lot instead of cut<br>
> 🔧 cut buildings at the lot border, checked every corner lot from the side

> **Parts floating or sticking into others (Dom tiles, Varieté lights, police flag, cranes, roof gear)**<br>
> 🔍 details placed in absolute positions that didn't follow the building<br>
> 🔧 placed relative to their own building and lot, preview renders before shipping

> **Windows invisible**<br>
> 🔍 glass sat inside the wall<br>
> 🔧 glass in front of the wall (`y -0.0015`)

> **Rotated gable roofs wrong**<br>
> 🔍 width and depth not swapped<br>
> 🔧 swap them when rotating

> **Lettering unreadable**<br>
> 🔍 text on the facade between windows<br>
> 🔧 big letters on their own sign board

> **Handelskai river flickered**<br>
> 🔍 two surfaces at the same height (z-fighting)<br>
> 🔧 river raised and kept on its lot

> **Figures sank into the board / walked through seal and rope**<br>
> 🔍 path height and flat props not matched<br>
> 🔧 walk height raised, seal and rope laid flat

> **Buildings faded when the camera came near**<br>
> 🔍 a fade meant for clear sight was too eager<br>
> 🔧 buildings stay solid

> **Camera zoomed out while following a figure; phone could zoom outside the house**<br>
> 🔍 no guard while tracking; zoom limits only for desktop<br>
> 🔧 `tracking` guard in `SgCamera.tsx`, phone zoom limited to the room

> **"Du bist dran" while the bot's piece was still moving; bot dice overlapped**<br>
> 🔍 the turn started when the state changed, not when the animation ended<br>
> 🔧 turns and bots wait for the animations to finish

> **Shared dice tray vanished before everyone saw the throw**<br>
> 🔍 the tray closed on a timer<br>
> 🔧 it stays until every throw was seen (`eventsSeq` / `seenSeq`)

> **GOALS.md still said Tailwind was open long after it was done**<br>
> 🔍 goals were only updated by hand, when someone thought of it<br>
> 🔧 `patchlog.mjs` prints the open goals after every patch note

> **Stadtgold hand header rebuilt although only the top banner should go**<br>
> 🔍 changed more than asked<br>
> 🔧 change only what was asked

> **New button and scrollbar looks only on some screens**<br>
> 🔍 the change was made where it was noticed<br>
> 🔧 change every instance of an element

> **Hoppelstumpf turn plate covered rabbits; far rabbits slow and floaty**<br>
> 🔍 camera and hop timing were not checked for the far side<br>
> 🔧 camera view offset, flat leaps and a burrow for far seats

> **Orakel: the first bidder couldn't bid 0**<br>
> 🔍 the old "may not add up" rule disabled one bid<br>
> 🔧 replaced by Mark's rule: only the last bidder has a minimum, everyone else may bid 0 (tested)

> **Hoppelstumpf leaf crown showed as a tiny bush in the corner**<br>
> 🔍 `.leave-btn svg` fixes every icon at 18px and beat the utilities<br>
> 🔧 `!` on the crown's size; check for element selectors before adding an svg to a button

> **"Von oben" turned white on hover**<br>
> 🔍 the red hover ground was deleted together with the armed one<br>
> 🔧 hover rules restored

> **Orakel phone strip showed the wrong numbers**<br>
> 🔍 a `:first-of-type` selector hit the wrong span<br>
> 🔧 own classes `.or-score__bid` / `.or-score__of`

> **A docs edit failed halfway**<br>
> 🔍 the file had CRLF line endings, the edit assumed LF<br>
> 🔧 edit scripts normalise line endings and write them back the same way

<p><a href="../../DONE.md">← Done and learned</a></p>
