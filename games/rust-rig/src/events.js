// What happens on the road between the places: a deck of events, a few of them are drawn for every trip.
// Each one is a choice: stop and help, take, fight, or drive on. trader.js, haul.js and drop.js show how such a thing is built.
/** at every start and checkpoint. k: the area the trip starts in, 0 to 3 */
export function resetEvents(k) {}
/** once per frame while the trip is on */
export function stepEvents(d) {}
