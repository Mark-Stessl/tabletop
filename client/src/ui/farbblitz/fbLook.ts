/**
 * Farbblitz classic: the host badge looks like the other buttons (felt in a wooden rim), with a
 * breathing gold glow around it and a gold crown coin, so it reads as the important one.
 */
export const HOST_LOOK =
  '[&_.host-badge]:![border:3px_solid_#5a3a22] [&_.host-badge]:![box-shadow:0_0_0_1.5px_#ffd23a,_0_0_12px_2px_rgb(255_210_58_/_0.55),_0_4px_0_#3c2716] [&_.host-badge]:animate-host-glow [&_.host-badge]:motion-reduce:animate-none ' +
  '[&_.host-coin]:![background:radial-gradient(circle_at_35%_30%,_#fff3b0,_#ffd23a_55%,_#f0a500)] [&_.host-coin]:![box-shadow:0_0_0_2px_#fff3b0,_0_0_12px_3px_rgb(255_210_58_/_0.8)] [&_.host-coin>svg]:animate-host-crown [&_.host-coin>svg]:motion-reduce:animate-none';
