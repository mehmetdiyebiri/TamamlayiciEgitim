import type { GKTest } from './genelKulturTests';

let cachedTests: GKTest[] | null = null;
let loadingPromise: Promise<GKTest[]> | null = null;

export async function loadGenelKulturTests(): Promise<GKTest[]> {
  if (cachedTests) return cachedTests;
  if (!loadingPromise) {
    loadingPromise = import('./genelKulturTests').then((mod) => {
      cachedTests = mod.genelKulturTests;
      return cachedTests;
    });
  }
  return loadingPromise;
}

export async function loadGenelKulturTestsByLevel(classLevel: string): Promise<GKTest[]> {
  const all = await loadGenelKulturTests();
  return all.filter((t) => t.classLevel === classLevel);
}

export async function findGenelKulturTestById(testId: string): Promise<GKTest | undefined> {
  const all = await loadGenelKulturTests();
  return all.find((t) => t.id === testId);
}

export type { GKTest };
