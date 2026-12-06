import Papa from 'papaparse';
import { useEffect, useState } from 'react';
import type { Meta } from './types';

export interface LoadState<T> {
  /** File name relative to public/data/, used in error messages. */
  file: string;
  data: T | null;
  loading: boolean;
  error: string | null;
}

/** Relative to Vite's base ('./'), so it works from any subpath with HashRouter. Never use '/data/...'. */
export const dataUrl = (file: string) => `${import.meta.env.BASE_URL}data/${file}`;

async function fetchText(file: string): Promise<string> {
  let res: Response;
  try {
    res = await fetch(dataUrl(file));
  } catch (e) {
    throw new Error(`Could not fetch data/${file}: ${e instanceof Error ? e.message : String(e)}`);
  }
  if (!res.ok) throw new Error(`data/${file} could not be loaded (HTTP ${res.status}).`);
  const text = await res.text();
  // The Vite dev server (and many static hosts) answer a missing file with index.html and a 200.
  const type = res.headers.get('content-type') ?? '';
  if (type.includes('text/html') || /^\s*<!doctype html/i.test(text)) {
    throw new Error(`data/${file} is missing (the server returned a web page instead of the file).`);
  }
  return text;
}

function parseCsv<T>(text: string, file: string, requiredColumns: readonly string[]): T[] {
  const result = Papa.parse<T>(text, { header: true, dynamicTyping: true, skipEmptyLines: true });
  const fields = result.meta.fields ?? [];
  const missing = requiredColumns.filter((c) => !fields.includes(c));
  if (missing.length) throw new Error(`data/${file} is missing column(s): ${missing.join(', ')}.`);
  if (result.data.length === 0) throw new Error(`data/${file} has no rows.`);
  if (result.errors.length) {
    console.warn(`data/${file}: ${result.errors.length} parse issue(s); first: ${result.errors[0].message}`);
  }
  return result.data;
}

// One request per file per page load, shared by every component that asks for it.
const cache = new Map<string, Promise<unknown>>();

function load<T>(key: string, loader: () => Promise<T>): Promise<T> {
  let p = cache.get(key) as Promise<T> | undefined;
  if (!p) {
    p = loader();
    cache.set(key, p);
    p.catch(() => cache.delete(key)); // let a later visit retry
  }
  return p;
}

function useLoad<T>(file: string, loader: () => Promise<T>): LoadState<T> {
  const [state, setState] = useState<LoadState<T>>({ file, data: null, loading: true, error: null });
  useEffect(() => {
    let cancelled = false;
    setState({ file, data: null, loading: true, error: null });
    load(file, loader).then(
      (data) => !cancelled && setState({ file, data, loading: false, error: null }),
      (e: unknown) =>
        !cancelled && setState({ file, data: null, loading: false, error: e instanceof Error ? e.message : String(e) }),
    );
    return () => {
      cancelled = true;
    };
    // loader is recreated each render; the file name is the identity.
  }, [file]);
  return state;
}

/**
 * Load and parse public/data/<file>. Pass the expected columns to get a clear error when a file
 * does not match the data contract.
 */
export function useCsv<T>(file: string, requiredColumns: readonly string[] = []): LoadState<T[]> {
  return useLoad(file, async () => parseCsv<T>(await fetchText(file), file, requiredColumns));
}

/** public/data/meta.json. A missing or malformed file leaves data null (the badge stays hidden). */
export function useMeta(): LoadState<Meta> {
  return useLoad('meta.json', async () => {
    const meta = JSON.parse(await fetchText('meta.json')) as Meta;
    if (typeof meta.synthetic !== 'boolean') throw new Error('data/meta.json has no boolean "synthetic" field.');
    return meta;
  });
}
