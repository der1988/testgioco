import type { Entry } from "./catalog";

const special: Record<string, string> = {
  "AMBER PRESS":
    "Hold A to build pressure, release A to press. Move left/right.",
  GRAVITY: "Move. Hold A to attract, release to push away.",
  SPRING:
    "Steer left/right. Hold A on a platform to compress, release to launch.",
  PENDULUM:
    "Hold A to shorten the rope, hold Down to extend it. Press B to drop.",
  INFLATE: "Move. Hold A to inflate, hold B to vent.",
  FUSE: "Tap Up/Down to select a branch. Hold A to speed up or B to slow down.",
  SLACKLINE: "Steer left/right to balance. Hold A to crouch.",
  "ANT TRAIL": "Move. Hold A to lay pheromones. Press B to clear the trail.",
  "STILL ROOM": "Move with the stick. Release it to let the room advance.",
};

export function controlGuide(entry: Entry) {
  if (entry.classic === "shorebird")
    return "Left stick moves · right stick orbits · hold R1 to rise / R2 to dive. Keyboard arrows, IJKL, Q/E. Touch Move, Camera, Rise/Dive.";
  if (entry.classic === "crossline")
    return "Left stick moves · right stick aims arms · hold R2 to grab, release to let go. Keyboard arrows, IJKL, Space. Touch Move, Arms, Grab.";
  const controls = entry.cart!.controls;
  const written = special[entry.name];
  if (written) {
    const keys = [
      controls.includes("A ") ? "A = key A" : "",
      controls.includes("S ") ? "B = key S" : "",
    ].filter(Boolean);
    return written + (keys.length ? " · " + keys.join(" · ") : "");
  }
  return controls
    .split(/\s{3,}/)
    .map((part) => {
      const action = part.match(/^(HOLD )?(A|S) +(.+)$/);
      if (action) {
        const [, hold, key, description] = action;
        return `${hold ? "Hold" : "Press"} ${key === "A" ? "A" : "B"} (key ${key}) to ${description.toLowerCase()}`;
      }
      const direction = part.match(
        /^(ARROWS|LEFT RIGHT|UP DOWN|DOWN)(?: +(.+))?$/,
      );
      if (direction) {
        const axis = (
          {
            ARROWS: "Stick / arrows",
            "LEFT RIGHT": "Left/right",
            "UP DOWN": "Up/down",
            DOWN: "Down",
          } as Record<string, string>
        )[direction[1]];
        return direction[2] ? `${axis} · ${direction[2].toLowerCase()}` : axis;
      }
      return part.toLowerCase();
    })
    .join(" · ");
}
