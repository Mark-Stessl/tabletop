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

# Where the sounds in Orakel come from

`node scripts/sounds/orakel.ts` calculates them in the same way; the measured numbers are in `orakel.json`. Cards, stones,
wind and drums are calculated from nothing. All recordings that were measured are CC0:

| Measured as | Recording |
| --- | --- |
| fire | [637533](https://freesound.org/s/637533/), [726563](https://freesound.org/s/726563/), [567759](https://freesound.org/s/567759/) |
| match | [370362](https://freesound.org/s/370362/), [398448](https://freesound.org/s/398448/) |
| water | [398032](https://freesound.org/s/398032/), [398039](https://freesound.org/s/398039/), [335749](https://freesound.org/s/335749/), [737233](https://freesound.org/s/737233/) |
| leaves and wood | [327894](https://freesound.org/s/327894/), [190639](https://freesound.org/s/190639/), [676988](https://freesound.org/s/676988/), [538152](https://freesound.org/s/538152/) |
