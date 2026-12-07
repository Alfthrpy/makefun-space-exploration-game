# Void Cartographer

A 2D top-down space survey game. Pilot a survey ship across a seeded star sector,
scan six worlds, haul resources back to Helix Station, and chart the whole sector
before the sol timer runs out.

## How to play

- **W / ↑** thrust, **A / D / ← / →** turn, **S / ↓** brake
- **E** (hold) scan a nearby world — a finished scan logs a discovery, pays survey
  points and credits, and loads the world's resource into the cargo hold
- **F** dock at Helix Station (refuel, repair, sell cargo, buy upgrades)
- **M** sector map, **P** pause, **U** mute, **R** fly again

Fuel is the route decision: thrust burns it, the station sells it, and flying close
to the star scoops a little back for free. Asteroid fields, solar flares and the
star's gravity well are the hazards. Reach 100 survey points before the timer ends
to chart the sector.

## Run it

```sh
node serve.ts        # game/ on http://localhost:8080
```

No build step, no network requests, no external assets — every sound is synthesized
with WebAudio. Screenshots are staged scenes of the real game (`?shot=title|play|
discovery|map&seed=7`).

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Built for the make.fun "best space exploration game" bounty. Original game, art,
sounds and names.
