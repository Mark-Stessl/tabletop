import { createContext, useContext } from 'react';

/** true while the curtain is up: nothing behind it has to fade in, and heavy things can be built at once */
export const Veiled = createContext(false);
export const useVeiled = () => useContext(Veiled);
