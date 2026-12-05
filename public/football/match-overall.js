/** Scouting numbers only: never fed back into a player's six engine ratings. */
const rating=(value)=>Number.isFinite(value)?Math.min(100,Math.max(0,value)):0;
function total(row) {
  return Array.from({length:6},(_,i)=>rating(row?.[i])).reduce((sum,value)=>sum+value,0);
}
export function playerOverall(player) {
  return Math.round(total(player?.ratings)/6);
}
export function teamOverall(players) {
  return players.length?Math.round(players.reduce((sum,player)=>sum+total(player?.ratings),0)/(players.length*6)):0;
}
