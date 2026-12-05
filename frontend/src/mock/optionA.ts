// Option A: fundamentals forecasting. All values are synthetic.
import { createRng, round } from './rng';

const rng = createRng(101);

export interface InventoryPoint {
  week: string;
  actual: number;
  forecast: number;
  seasonalRange: [number, number];
}

// Weekly crude inventory (million barrels) with a seasonal shape.
export const inventory: InventoryPoint[] = Array.from({ length: 52 }, (_, i) => {
  const seasonal = 440 + 14 * Math.sin(((i - 8) / 52) * 2 * Math.PI);
  const actual = seasonal + 6 * Math.sin(i / 6) + rng.normal() * 2.5;
  const forecast = actual + rng.normal() * 2;
  const width = 9 + rng.next() * 3;
  return {
    week: `W${i + 1}`,
    actual: round(actual, 1),
    forecast: round(forecast, 1),
    seasonalRange: [round(seasonal - width, 1), round(seasonal + width, 1)],
  };
});

export interface ErrorPoint {
  horizon: string;
  model: number;
  baseline: number;
}

// Mean absolute forecast error (million barrels) by forecast horizon.
export const forecastError: ErrorPoint[] = ['1 wk', '2 wk', '4 wk', '8 wk'].map((horizon, i) => ({
  horizon,
  model: round(1.8 + i * 1.1 + rng.next() * 0.4, 2),
  baseline: round(3.0 + i * 1.6 + rng.next() * 0.5, 2),
}));

export interface Driver {
  name: string;
  description: string;
  importance: number;
}

export const drivers: Driver[] = [
  { name: 'Refinery runs', description: 'Weekly refinery crude inputs', importance: 0.34 },
  { name: 'Imports', description: 'Net crude imports', importance: 0.27 },
  { name: 'Seasonality', description: 'Week-of-year effect', importance: 0.22 },
  { name: 'Rig count', description: 'Active oil rigs, lagged', importance: 0.17 },
];
