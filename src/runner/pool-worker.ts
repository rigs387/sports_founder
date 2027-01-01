import { performance } from "node:perf_hooks";
import { parentPort, workerData } from "node:worker_threads";
import { type CampaignPlan, playCampaign } from "./campaign";
import { loadWorldFromDisk, withoutReversals, withoutSwings } from "./content-from-disk";
import { summarize } from "./pool";

// One campaign worker (pool.ts): loads the content once, then plays each plan it is sent.

const settings = workerData as {
  contentDir: string;
  rivals?: string[];
  calm?: boolean;
  still?: boolean;
};
const loaded = loadWorldFromDisk(settings.contentDir, settings.rivals);
const calm = settings.calm ? withoutReversals(loaded) : loaded;
const world = settings.still ? withoutSwings(calm) : calm;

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
