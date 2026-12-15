import { createContext } from 'react';

export type BimAccessory = 'crown' | 'glasses' | 'bow';
export const BimAccessoryContext = createContext<BimAccessory | null>(null);
