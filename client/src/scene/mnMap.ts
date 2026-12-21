// Which Flutwacht map is on the table. Set by whoever draws it, before anything reads positions.
let classic = false;
export const setMnClassic = (on: boolean) => {
  classic = on;
};
export const mnClassic = () => classic;
