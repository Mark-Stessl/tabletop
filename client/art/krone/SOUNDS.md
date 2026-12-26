# Where the sounds come from

`node client/art/krone/sounds.mjs` calculates every sound of the game. No recording is part of it, only measurements.

What a bow, a blade or an anvil sounds like was measured on recordings that are free for any use
([CC0](https://creativecommons.org/publicdomain/zero/1.0/)): how loud 26 bands of noise are through time, and which tones
stand out. Those numbers are in `measured.json`, `voice.mjs` turns them back into sound, and `sounds.mjs` mixes the result.

The voices of the men, the dwarves, the orcs and the dragon, its fire and wings and the bow of the elves are too alive for that. For them
about 240 narrow bands were measured every 4 or 8 ms: that is the loudness of the recording in fine detail, without its waves.
The numbers are in `shouts.json`, and `echo.mjs` searches for a wave that is this loud in all those places. The result is
a close likeness of those recordings, made slower or faster, cut and mixed in `sounds.mjs`. The hum of the place where a
shout was recorded is measured, too, and left out.

The other voices, horn, harp and moving air have no model at all: `throat.mjs` calculates how the folds in a throat beat and
what a mouth makes of it, `sounds.mjs` does the same for the instruments.

What keeps it pleasant:

- No tone may come and go within a fifth of a second. Many of those sound like bubbles in water.
- The deep tones of a growl stay even. What is rough about it lies in the middle.
- A voice swells and fades. If it starts or stops at once, one hears that it was put in.
- The dragon growls at about 60 beats a second and opens into a hoarse roar without a tone. A shriek hurts the ears.
- Whoever falls has one last cry of his own that breaks and sinks, and then his body is heard on the ground.
- A heavy blow has its weight in the first tenth of a second, between 70 and 250 Hz. After that only splinters fall.
- Nothing happens in silence: dice that count are set down one by one, the others are swept aside, a weapon is heard when it is raised.
- A house has one voice at a time: one call for the attack, one cry over a land it has taken.
- What is heard every turn is a wooden tap with a hint of its meaning, at least 8 dB below the fight.

Looked up on 26 December 2026:

| Measured as | Recording |
| --- | --- |
| twang, loose, hiss, pull | [394185](https://freesound.org/s/394185/), [511490](https://freesound.org/s/511490/), [394181](https://freesound.org/s/394181/), [490556](https://freesound.org/s/490556/) |
| bowHit, arrowHit | [536068](https://freesound.org/s/536068/), [536066](https://freesound.org/s/536066/) |
| clashA, clashB, clashC, tap | [471095](https://freesound.org/s/471095/), [326868](https://freesound.org/s/326868/), [364531](https://freesound.org/s/364531/), [844258](https://freesound.org/s/844258/) |
| swing, drawA, drawB | [395263](https://freesound.org/s/395263/), [788532](https://freesound.org/s/788532/), [423935](https://freesound.org/s/423935/) |
| shield, mail, chop | [636103](https://freesound.org/s/636103/), [384890](https://freesound.org/s/384890/), [386223](https://freesound.org/s/386223/) |
| anvilA, anvilB | [386130](https://freesound.org/s/386130/), [270589](https://freesound.org/s/270589/) |
| wood, stoneA, stoneB | [822567](https://freesound.org/s/822567/), [390771](https://freesound.org/s/390771/), [476117](https://freesound.org/s/476117/) |
| boneA, boneB | [269025](https://freesound.org/s/269025/), [269024](https://freesound.org/s/269024/) |
| leaves | [540278](https://freesound.org/s/540278/) |
| war, yell | [521831](https://freesound.org/s/521831/), [521830](https://freesound.org/s/521830/) |
| orcA, orcB | [487513](https://freesound.org/s/487513/), [354182](https://freesound.org/s/354182/) |
| heave, bellow | [47891](https://freesound.org/s/47891/), [528839](https://freesound.org/s/528839/) |
| dragonC, dragonD | [203105](https://freesound.org/s/203105/), [145729](https://freesound.org/s/145729/) |
| blaze, blazeB, inhale | [157616](https://freesound.org/s/157616/), [323496](https://freesound.org/s/323496/), [132865](https://freesound.org/s/132865/) |
| dieA, dieB, dieC, dieD, dieE | [533840](https://freesound.org/s/533840/), [173126](https://freesound.org/s/173126/), [163442](https://freesound.org/s/163442/), [345456](https://freesound.org/s/345456/), [559975](https://freesound.org/s/559975/) |
| beastA, beastB | [568000](https://freesound.org/s/568000/), [734841](https://freesound.org/s/734841/) |
| crash, sledge | [457531](https://freesound.org/s/457531/), [706979](https://freesound.org/s/706979/) |
| wing, wingB, heavy | [596541](https://freesound.org/s/596541/), [596541](https://freesound.org/s/596541/), [877977](https://freesound.org/s/877977/) |
