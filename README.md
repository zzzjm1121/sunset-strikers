# sunset-strikers

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/zzzjm1121/sunset-strikers/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/zzzjm1121/sunset-strikers/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Sunset Strikers is a complete five-a-side arcade soccer game that plays
offline in a desktop browser: the Amber Foxes against the Teal Herons, one
ninety-second match under the floodlights — one real second is one match
minute, so the clock runs 00:00 to 90:00 and the full-time whistle ends it.

You steer the Fox forward nearest the ball (WASD or arrows to move, Shift
to sprint on a stamina bar, X or click to pass to the best-placed mate,
hold Space to charge a shot that rises off the grass and release to strike).
Your mates make supporting runs, the Herons press, dribble, pass under
pressure and shoot when they smell the goal, and the goalkeeper clears the
ball upfield. Goals bring a banner, confetti, a roaring crowd that jumps in
the stands, and a goal jingle; shots can clang off the post.

Everything is drawn in code and every sound is synthesised with WebAudio:
no art files, no audio files, no network. The pitch has marked areas, the
kits read by colour and number, the ball leaves a trail at speed, and the
scoreboard always shows both teams, the score and the clock.

## Run it

Serve `game/` with any static server and open `game/index.html`, or run
`node serve.ts` and open http://localhost:8080. No build step, no network.

## Screenshots

The four screenshots in `screenshots/` are real renders of the game's own
code, staged with `?shot=start|play|goal|end&seed=7` (see `game/src/shots.js`,
which fast-forwards the real match with a fixed seed and freezes it).
