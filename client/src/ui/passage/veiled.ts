import { createContext, useContext } from 'react';

/** true while the menu still covers the room (ui/passage): nothing under it has to fade in, and heavy things can be built at once */
export const Veiled = createContext(false);
export const useVeiled = () => useContext(Veiled);
