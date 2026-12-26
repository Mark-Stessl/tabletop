# Where the sounds come from

`node client/art/krone/sounds.mjs` calculates every sound of the game. No recording is part of them.

What a bow, a blade or an anvil sounds like was measured on recordings that are free for any use
([CC0](https://creativecommons.org/publicdomain/zero/1.0/)): how loud 26 bands of noise are through time, and which tones
stand out. Those numbers are in `measured.json`, `voice.mjs` turns them back into sound, and `sounds.mjs` mixes the result.
Looked up on 26 December 2026:

| Measured as | Recording |
| --- | --- |
| bowA, bowB, bowC | [384918](https://freesound.org/s/384918/), [394180](https://freesound.org/s/394180/), [443819](https://freesound.org/s/443819/) |
| bowHit, arrowHit, arrowWood | [536068](https://freesound.org/s/536068/), [536066](https://freesound.org/s/536066/), [534956](https://freesound.org/s/534956/) |
| clashA, clashB, clashC, tap | [471095](https://freesound.org/s/471095/), [326868](https://freesound.org/s/326868/), [364531](https://freesound.org/s/364531/), [844258](https://freesound.org/s/844258/) |
| swing, drawA, drawB | [395263](https://freesound.org/s/395263/), [788532](https://freesound.org/s/788532/), [423935](https://freesound.org/s/423935/) |
| shield, mail, chop | [636103](https://freesound.org/s/636103/), [384890](https://freesound.org/s/384890/), [386223](https://freesound.org/s/386223/) |
| anvilA, anvilB | [386130](https://freesound.org/s/386130/), [270589](https://freesound.org/s/270589/) |
| tomA, tomB, horn, harp | [170490](https://freesound.org/s/170490/), [488463](https://freesound.org/s/488463/), [539956](https://freesound.org/s/539956/), [490833](https://freesound.org/s/490833/) |
| growlA, growlB, snarl, breath | [829986](https://freesound.org/s/829986/), [868444](https://freesound.org/s/868444/), [743299](https://freesound.org/s/743299/), [676477](https://freesound.org/s/676477/) |
| boneA, boneB, flap | [269025](https://freesound.org/s/269025/), [269024](https://freesound.org/s/269024/), [330967](https://freesound.org/s/330967/) |
| wood, chess, stoneA, stoneB | [822567](https://freesound.org/s/822567/), [467282](https://freesound.org/s/467282/), [390771](https://freesound.org/s/390771/), [476117](https://freesound.org/s/476117/) |
| fireA, fireB, leaves | [831929](https://freesound.org/s/831929/), [475879](https://freesound.org/s/475879/), [540278](https://freesound.org/s/540278/) |
