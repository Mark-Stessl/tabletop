// Which Flutwacht map is on the table. Set by whoever draws it, before anything reads positions.
let harbour = false;
export const setMnHarbour = (on: boolean) => {
  harbour = on;
};
export const mnHarbour = () => harbour;
