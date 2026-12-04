import { performance } from "node:perf_hooks";
import { parentPort, workerData } from "node:worker_threads";
import { type CampaignPlan, playCampaign } from "./campaign";
import { loadWorldFromDisk } from "./content-from-disk";
import { summarize } from "./pool";

// One campaign worker (pool.ts): loads the content once, then plays each plan it is sent.

const settings = workerData as { contentDir: string; rivals?: string[] };
const world = loadWorldFromDisk(settings.contentDir, settings.rivals);

parentPort?.on("message", ({ index, plan }: { index: number; plan: CampaignPlan }) => {
  try {
    const started = performance.now();
    const played = summarize(playCampaign(world, plan));
    parentPort?.postMessage({ index, played, ms: performance.now() - started });
  } catch (error) {
    const message = error instanceof Error ? (error.stack ?? error.message) : String(error);
    parentPort?.postMessage({ index, error: message });
  }
});
