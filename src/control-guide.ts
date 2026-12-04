import type { Entry } from "./catalog";

const special: Record<string, string> = {
  "REEF AMBUSH":
    "Left stick moves the base horizontally. Right stick guides the segmented arm, with the original Chain sensitivity; it grows only while steering and stays still when released. Press R1 to fix the reached configuration. Press R2 to strike and return automatically. Keyboard A/D, arrow keys for the arm, E strike, C fix. Touch Base / Arm / Strike / Fix.",
  HAMMER:
    "Press A once to drop. Impacts and rebounds determine the rest of the attempt.",
  CHAIN:
    "Left stick moves base. Right stick guides arm. Press R2 to extend/retract, R1 to fix. Keyboard WASD, arrow keys aim, E extend, C fix. Touch Base / Arm / Extend / Fix.",
  "PARITY OAR":
    "Left stick rows left, right stick rows right. Pull down to move forwards, push up to reverse. Further travel gives stronger strokes; return to centre to recover. Unequal or opposite strokes turn the boat. Keyboard W/S = left oar, ↑/↓ = right oar. Touch: two oar sticks.",
  "AMBER PRESS":
    "Hold A to build pressure, release A to press. Move left/right.",
  "ORBITA DI LUCE":
    "Levetta sinistra / WASD: muovi il nucleo. Premi R2 / E per attirare la lampada, L2 / Q per respingerla. Muovi il nucleo con R2 premuto, poi rilascialo mentre la lampada è in movimento per farla scivolare. La falena segue la luce. Su touch, più in alto premi il comando, più è forte il campo.",
  GRAVITY:
    "Left stick moves. Right stick aims. Squeeze R2 to attract, L2 to repel: trigger pressure controls force. Equal pressure cancels the forces. Release R2 to launch unless L2 is active. Keyboard WASD to move, arrows to aim, E to attract / Q to repel. Touch Move, Aim, Attract and Repel.",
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
    return "Left stick moves · right stick orbits · hold R1 to rise / R2 to dive. Keyboard WASD, arrows, C/E. Touch Move, Camera, Rise/Dive.";
  if (entry.classic === "crossline")
    return "Left stick moves · right stick aims arms · hold R2 to grab, release to let go. Keyboard WASD, arrows, E. Touch Move, Arms, Grab.";
  const controls = entry.cart!.controls;
  const written = special[entry.name];
  if (entry.name === "ORBITA DI LUCE") return written;
  if (written) {
    const keys = [
      controls.includes("A ") ? "A = key H" : "",
      controls.includes("S ") ? "B = key J" : "",
    ].filter(Boolean);
    return written + (keys.length ? " · " + keys.join(" · ") : "");
  }
  return controls
    .split(/\s{3,}/)
    .map((part) => {
      const action = part.match(/^(HOLD )?(A|S) +(.+)$/);
      if (action) {
        const [, hold, key, description] = action;
        return `${hold ? "Hold" : "Press"} ${key === "A" ? "A" : "B"} (key ${key==="A"?"H":"J"}) to ${description.toLowerCase()}`;
      }
      const direction = part.match(
        /^(ARROWS|LEFT RIGHT|UP DOWN|DOWN)(?: +(.+))?$/,
      );
      if (direction) {
        const axis = (
          {
            ARROWS: "Stick / WASD",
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
