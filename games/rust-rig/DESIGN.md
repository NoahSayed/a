# Rust Rig (working name)

Two to four friends on one TV drive a worn-out truck across a desert full of infected people at night.

Tone: grounded and realistic. The truck is a normal machine that runs out of fuel, battery and time.
The infected are sick people, not fantasy monsters.
Split screen comes first: an idea that does not work on a quarter of a TV gets cut.

## What we learned from Machine Party

- It is built in Godot, which is our plan for the real version too.
- Its local mode changes layout per minigame, and one game switches between single and split screen.
  The lesson: split only when players need different views.
- It keeps dialogue and transitions short.
- It supports four players on one PC, with up to one on keyboard and mouse.
- No published numbers were found on how it performs in split screen.

## Split-screen rules

1. **Together means one screen.** With everyone in the truck, there is one big shared view of the cab.
2. **Alone means your own screen.** Leaving the truck tears off a new view for that player.
   Two views are side by side. Three or four use quarters.
3. **Coming back merges the views.** Getting home should feel like relief.
4. **Dead players watch from the truck roof.** They can still warn the others.
5. **Looking at other screens is part of the game.** Infected players' screens lie, and everyone can see it.
6. **Private information uses rumble, not sound.** All players share the same speakers.
7. **Readable in a quarter.** Big silhouettes, almost no interface text, warnings shown in the world.
8. **Easy on controllers.** Wide shotgun, strong aim help, one interact button.

## Keeping it fast

- Test with four views from the first Godot build, not at the end.
- One small, foggy, dark area at a time. Fog hides distance, so less is drawn.
- One shadow-casting light per player (their torch) plus the headlights. Everything else is baked or faked.
- Lower the 3D resolution of each view as more views open, and keep text at full resolution.
- Few mutants at once, reused instead of created again.
- Game rules run once per frame, however many views are open.
- Target: steady 60 frames per second on our own PC with four views. Not measured yet.

## Truck

- Headlights help you see, but drain the battery you need to start the engine.
- The horn and engine are loud and draw the infected.
- Fuel must be carried by hand, and you cannot shoot while carrying it.

## Sickness

- A bitten player sometimes sees someone who is not there. Only their view shows it.
- Real infected make the controller pulse. Hallucinations never do.

## First test (web): `index.html`

One or two players, one petrol station, two fuel cans, runners, a shotgun and the engine start.
All feel settings are in the `T` block at the top of the script, ready to copy into Godot.
Open the page with `#debug` to inspect it from the console.

Simulated runs on the current settings: two players escaped 5 of 6 times, one player 1 of 6.
Frame rate on real phones and PCs, real controllers and sound have not been checked yet.

It passes if:

- the screen splitting when someone leaves the truck feels scary
- both halves are readable from a sofa
- nobody wants to be the one who gets out
