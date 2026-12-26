# Rust Rig: build plan and module contracts

PC first. 1 to 4 players on one screen, controllers or keyboard. Web build now, Godot later.
Source is in `src/`. `npm i && npm run build` bundles everything into one offline `index.html`.

## The trip (about 1 km, s = metres driven = -z)

| Part | s | Problem | Main monsters |
|---|---|---|---|
| Desert, dust, broken road | 0 to 345 | Nearly out of fuel: search the petrol station (s 150) | Runners, crawler |
| Forest, rain, lightning, mud | 345 to 668 | Tree across the road (s 482). The winch needs a fuse from the cabin: walk the lantern trail | Watcher, crawlers |
| Snow, blizzard, ice hill | 668 to 1010 | Ice hill (738 to 782): winch up. Border gate (905): start the generator, then escape | Brute, runners |

## Systems

- Truck: real suspension, grip per surface, parts that break (4 wheels, engine, doors, lamps, bonnet, glass), fire, fuel, battery, dents, winch.
- Seats: driver, passenger (search light, horn), two in the bed who can shoot. People can be dragged out.
- Radiation meter: held in the left hand and on the dashboard. Real infected and hot spots move it. Hallucinations never do.
- Scares: each has its own escape (mash, press the shown button, wiggle, stay still) and a cooldown so they stay scary.
- Bodies: 17 points drive a skinned mesh, so animation and ragdoll share the same data.

## Conventions

- Units are metres. y up. Forward for yaw is (-sin yaw, -cos yaw); right is (cos yaw, -sin yaw).
- `ground(x,z)` is the exact terrain height. Colliders: `circ`, `rect`, `near(z0,z1,cb)`, `collide(o,r)` in `world.js`. A collider may have `.brk` (breakable: smash it) or `.log`.
- Never add or remove lights during play and never toggle `castShadow` (shaders would recompile). Set intensity to 0.
- No per-frame allocations in hot loops. `rnd` for gameplay randomness.

## Contract: `src/body.js`

`makeBody(kind, {tint})`, kind = `human | runner | crawler | watcher | brute`, tint 0 to 3 for human jackets. Returns:

- `mesh`: SkinnedMesh already added to `scene`, `frustumCulled=false`, `castShadow`. `show(bool)`, `layer(n)` (layers.set).
- `p`: 17 `Vector3` world points: 0 pelvis, 1 chest, 2 head centre, 3 shoulderL, 4 elbowL, 5 wristL, 6 shoulderR, 7 elbowR, 8 wristR, 9 hipL, 10 kneeL, 11 ankleL, 12 hipR, 13 kneeR, 14 ankleR, 15 toeL, 16 toeR.
- `anim(o)`: o = `{x,y,z,yaw, ph (gait phase, radians), spd (m/s), lean, twist, crouch 0..1, headYaw, headPitch, headRoll, jaw 0..1, handL, handR (Vector3 world targets or null), reach 0..1 (arms forward), sit (bool), crawl (bool), mat (Matrix4 or null: pose in that local space, for truck seats)}`. Everything optional except x,y,z,yaw. Uses two-bone IK for arms and legs, feet on `ground()` when `mat` is null.
- `flinch(dx,dz,f)`: springy jerk on top of the animation.
- `ragStart(vx,vy,vz, hit?)`: ragdoll from the current pose and velocity; hit = `{i (point), x,y,z}` extra impulse.
- `ragStep(d, push)`: verlet with bone lengths, joint limits, ground, colliders; `push(point, r)` lets the truck push points. `pin(i, v3|null)` pins a point (dragging).
- `riseStart()`: over about .7 s blend from the ragdoll into whatever `anim` gives.
- `flush()`: writes the bone matrices; called by `anim` and `ragStep`.
- `height`, `eye` (rest head height), `tris`.

Also `fpHand(side, tint)`: a Group with a closed fist and jacket sleeve for first person. Fist centre at the origin, forearm towards +z and slightly down, gripping a vertical handle; side -1 left, 1 right.

## Contract: `src/truck.js`

`export const TR` with: `g` (Group in scene whose local space is MODEL space: ground at y 0, nose towards -z, cab from z -1.3 to 1.25, bed from 1.35 to 5.3), `p,q,v,w` rigid body, `spd` signed forward speed, `yaw`, inputs `gas` (-1..1), `steer` (-1 left..1 right), `hand` (bool), state `on, fuel (0..100), batt (0..100), lights, fire (0..1), mudded (0..1)`, `parts` = `{engine, fl, fr, rl, rr, doorL, doorR, lampL, lampR, bonnet, glass}` each 0..100, `door` = `[open0..1 target, same]`, `search` = `{on,yaw,pitch}` roof light, `loose` = wheels lying on the ground `{i,p:Vector3,g,by}`, `geiger` (0..1 for the dash needle), `x0,x1,z0,z1` model footprint.

- `SEATS`: 0 driver, 1 passenger, 2 bed left, 3 bed right: `{x,y,z (pelvis), eye:[x,y,z], out:[x,z], stand (bool), side}` in model space.
- `toWorld(v,out)`, `toLocal(v,out)`, `stepTruck(d)` (substeps itself), `drawTruck(n,d)`, `resetTruck(s,{fuel})` puts it on the road at s with everything repaired.
- `hurt(part,n,worldPoint?)`, `fix(part)`, `shove(worldPoint, x,y,z)` impulse, `dent(worldPoint, depth)`.
- `pushOut(o,r)`: moves a walker `{x,z}` (at ground level) out of the truck, returns the truck's surface velocity if touched, else null. `pushPoint(v3,r)` for ragdoll points.
- `partNear(x,z)`: nearest serviceable thing to someone standing there: `{part, need:'tighten'|'wheel'|'scrap'|'fire'|'fuel'|'winch'|'fuse', p}` list.
- Winch: `W={fuse, st:'stow'|'carried'|'fixed', by, end:Vector3, anchor, len}`, `winchTake(p)`, `winchFix(anchor)`, `winchStow()`, `reel(d, dir)`. Anchor = an `ANCH` entry or `{log:true, o}`. Stores the rope mesh.
- The fallen tree `log` from `world.js`: `stepLog(d)`, a 2D rod with mass, friction, rope and truck contact. It has to be possible to clear the road by hooking one end and reversing or reeling.
- `ev`: callbacks the game sets: `crash(speed, worldPoint)`, `broke(part)`, `hitBreakable(brk, vx, vz, speed)`, `sound(name, k)`.
- `spots`: the shadow-casting SpotLights it created (2 or fewer: headlights as one, search light).
