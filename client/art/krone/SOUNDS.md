# Where the sounds come from

`node client/art/krone/sounds.mjs` calculates every sound of the game. No recording is part of them.

What a bow, a blade or an anvil sounds like was measured on recordings that are free for any use
([CC0](https://creativecommons.org/publicdomain/zero/1.0/)): how loud 26 bands of noise are through time, and which tones
stand out. Those numbers are in `measured.json`, `voice.mjs` turns them back into sound, and `sounds.mjs` mixes the result.

The cheer of the men and the roar of the orcs follow real throats: how loud 32 bands are every 3 ms is in
`shouts.json`, and `shout.mjs` shapes calculated beats of the folds and some air until they do the same.

The other voices, horn, harp, fire and moving air have no model at all: `throat.mjs` calculates how the folds in a throat beat and
what a mouth makes of it, `sounds.mjs` does the same for the instruments.

What keeps it pleasant:

- No tone may come and go within a fifth of a second. Many of those sound like bubbles in water.
- The deep tones of a growl stay even. What is rough about it lies in the middle, and no roar slides into the deep.
- Men who shout together sing at about 300 Hz, each on a note of his own.
- A house has one voice at a time: one call for the attack, one cry over a land it has taken.
- What is heard every turn is a wooden tap with a hint of its meaning, at least 8 dB below the fight.

Looked up on 26 December 2026:

| Measured as | Recording |
| --- | --- |
| bowA, bowB, bowC | [384918](https://freesound.org/s/384918/), [394180](https://freesound.org/s/394180/), [443819](https://freesound.org/s/443819/) |
| bowHit, arrowHit, arrowWood | [536068](https://freesound.org/s/536068/), [536066](https://freesound.org/s/536066/), [534956](https://freesound.org/s/534956/) |
| clashA, clashB, clashC, tap | [471095](https://freesound.org/s/471095/), [326868](https://freesound.org/s/326868/), [364531](https://freesound.org/s/364531/), [844258](https://freesound.org/s/844258/) |
| swing, drawA, drawB | [395263](https://freesound.org/s/395263/), [788532](https://freesound.org/s/788532/), [423935](https://freesound.org/s/423935/) |
| shield, mail, chop | [636103](https://freesound.org/s/636103/), [384890](https://freesound.org/s/384890/), [386223](https://freesound.org/s/386223/) |
| anvilA, anvilB | [386130](https://freesound.org/s/386130/), [270589](https://freesound.org/s/270589/) |
| wood, chess, stoneA, stoneB | [822567](https://freesound.org/s/822567/), [467282](https://freesound.org/s/467282/), [390771](https://freesound.org/s/390771/), [476117](https://freesound.org/s/476117/) |
| boneA, boneB | [269025](https://freesound.org/s/269025/), [269024](https://freesound.org/s/269024/) |
| leaves | [540278](https://freesound.org/s/540278/) |
| cheer | [393402](https://freesound.org/s/393402/) |
| roar, grunt | [418394](https://freesound.org/s/418394/), [868444](https://freesound.org/s/868444/) |
