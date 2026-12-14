/** how long the things on the table take, so the HTML cards can wait for them (seconds) */
export const SHUFFLE_TIME = 2.2;
export const FLIGHT_TIME = 0.9;
/** where your own face-down cards lie on screen; the table keeps it up to date */
export const handSpot = { x: 0, y: 0, known: false };
/** until when your newly drawn cards are still on their way (performance.now) */
export const dealing = { until: 0 };
