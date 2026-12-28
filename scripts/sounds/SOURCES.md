# Where the sounds for the profile come from

`node scripts/sounds/bake.ts` calculates every sound for unlocking avatars, colours and dice and for the welcome present.
No recording is part of it. Stone, drums and wood are calculated from nothing.

Paint, coins, cardboard and ribbon were measured on recordings that are free for any use
([CC0](https://creativecommons.org/publicdomain/zero/1.0/)): how loud each narrow band is from moment to moment, without
the waves. The numbers are in `measured.json`, and `client/art/krone/echo.mjs` searches for a wave that is this loud in
all those places. The result is a close likeness, made slower or faster, cut and mixed in `present.ts`.

Looked up on 28 December 2026:

| Measured as | Recording |
| --- | --- |
| paint | [445117](https://freesound.org/s/445117/), [445118](https://freesound.org/s/445118/), [55234](https://freesound.org/s/55234/) |
| bag of coins, breath of air | [729088](https://freesound.org/s/729088/), [427823](https://freesound.org/s/427823/) |
| box shaken, box set down | [685968](https://freesound.org/s/685968/), [364932](https://freesound.org/s/364932/) |
| ribbon, lid | [841508](https://freesound.org/s/841508/), [135014](https://freesound.org/s/135014/) |
