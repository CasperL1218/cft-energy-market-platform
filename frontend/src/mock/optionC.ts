// Option C: data platform / dashboard. All values are synthetic.
import { createRng, round } from './rng';

const rng = createRng(303);

export interface CurvePoint {
  month: string;
  backwardation: number;
  contango: number;
}

// Futures price ($/bbl) by months to expiry, for two illustrative curve shapes.
export const futuresCurve: CurvePoint[] = Array.from({ length: 12 }, (_, i) => ({
  month: `M${i + 1}`,
  backwardation: round(82 - 6 * (1 - Math.exp(-i / 4)) + rng.normal() * 0.15, 2),
  contango: round(68 + 5 * (1 - Math.exp(-i / 5)) + rng.normal() * 0.15, 2),
}));

export interface CrackPoint {
  week: string;
  crack: number;
}

// Weekly 3-2-1 style crack spread ($/bbl).
export const crackSpread: CrackPoint[] = (() => {
  let c = 24;
  return Array.from({ length: 78 }, (_, i) => {
    c += rng.normal() * 1.1 + 0.25 * Math.sin(i / 8);
    c = Math.min(Math.max(c, 12), 40);
    return { week: `W${i + 1}`, crack: round(c, 2) };
  });
})();

export interface PositioningPoint {
  week: string;
  netLong: number;
}

// Managed-money net position (thousand contracts), CFTC-style.
export const positioning: PositioningPoint[] = (() => {
  let p = 180;
  return Array.from({ length: 52 }, (_, i) => {
    p += rng.normal() * 18;
    return { week: `W${i + 1}`, netLong: Math.round(p) };
  });
})();

export type PipelineStatus = 'ok' | 'delayed' | 'failed';

export interface Pipeline {
  name: string;
  source: string;
  frequency: string;
  lastUpdated: string;
  status: PipelineStatus;
}

export const pipelines: Pipeline[] = [
  { name: 'Weekly inventories', source: 'EIA Weekly Petroleum Status Report', frequency: 'Weekly', lastUpdated: '2 days ago', status: 'ok' },
  { name: 'Positioning', source: 'CFTC Commitments of Traders', frequency: 'Weekly', lastUpdated: '4 days ago', status: 'ok' },
  { name: 'Futures curve', source: 'Crude futures settlements', frequency: 'Daily', lastUpdated: '3 hours ago', status: 'ok' },
  { name: 'Product prices', source: 'Gasoline / distillate futures', frequency: 'Daily', lastUpdated: '1 day ago', status: 'delayed' },
  { name: 'Rig count', source: 'Weekly rig count', frequency: 'Weekly', lastUpdated: '9 days ago', status: 'failed' },
];

export interface Alert {
  severity: 'info' | 'warning';
  text: string;
}

export const alerts: Alert[] = [
  { severity: 'warning', text: 'Crude inventory build exceeded consensus by more than 2 standard deviations.' },
  { severity: 'info', text: 'Front spread (M1-M2) flipped from backwardation to contango.' },
  { severity: 'warning', text: 'Managed-money net long fell to a 52-week low.' },
  { severity: 'info', text: 'Crack spread moved more than $3/bbl week over week.' },
];
