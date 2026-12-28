// The stagehand leaves the sound desk at 18:45. Zhu needs two minutes
// with him. Count settled hands, never elapsed reading or animation time.
export function departureMinute(hands:number){
 return hands===0?33:34+2*hands;
}
export function canCallAhead(hands:number){
 return departureMinute(hands)+2<=45;
}
export function lastCall(hands:number){
 return canCallAhead(hands)&&!canCallAhead(hands+1);
}
