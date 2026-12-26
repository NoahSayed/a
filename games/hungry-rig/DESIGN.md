# Hungry Rig (working name)

Two to four friends on one TV drive a living, hungry truck across a mutant desert at night.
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
4. **Dead players become the truck's eyes.** Their view shows what the truck sees.
5. **Looking at other screens is part of the game.** Infected players' screens lie, and everyone can see it.
6. **Private information uses rumble, not sound.** All players share the same speakers.
7. **Readable in a quarter.** Big silhouettes, almost no interface text, hunger shown on the truck itself.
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

- Metal parts are safe but rare. Flesh parts are strong and heal, but add hunger.
- Feed it mutants, meat or dead crew.
- When starving it locks doors, cuts the lights or steers by itself.

## First test (web)

Two players, split screen, controllers or one shared keyboard. One truck, one petrol station, Runners,
a shotgun, a hunger bar and three tantrums.

It passes if:

- the screen splitting when someone leaves the truck feels scary
- both halves are readable from a sofa
- players start talking to the truck
