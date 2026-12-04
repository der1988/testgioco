// Physical keys mirror the two sticks, four shoulders and face-button diamond.
export const keyboard = Object.freeze({
  left:"KeyA",right:"KeyD",up:"KeyW",down:"KeyS",
  aimLeft:"ArrowLeft",aimRight:"ArrowRight",aimUp:"ArrowUp",aimDown:"ArrowDown",
  l2:"KeyQ",r2:"KeyE",l1:"KeyZ",r1:"KeyC",
  square:"KeyG",triangle:"KeyY",cross:"KeyH",circle:"KeyJ",
});
export const navigation = Object.freeze({
  [keyboard.left]:"left",[keyboard.right]:"right",[keyboard.up]:"up",[keyboard.down]:"down",
});
export const movement = Object.keys(navigation);
export function directions(held) {
  return {
    x:+held(keyboard.right)-+held(keyboard.left), y:+held(keyboard.down)-+held(keyboard.up),
  };
}
