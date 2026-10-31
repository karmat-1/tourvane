import type { Tour } from '@tourvane/core';
import { createContext } from 'react';

export const TourContext = createContext<Tour | null>(null);
TourContext.displayName = 'TourvaneContext';
