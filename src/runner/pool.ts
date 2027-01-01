import { availableParallelism } from "node:os";
import { performance } from "node:perf_hooks";
import { Worker } from "node:worker_threads";
import type { World } from "../sim";
import { type CampaignPlan, type PlayedCampaign, playCampaign } from "./campaign";

// Campaigns in parallel (GDD v1.45 topic 7, tech plan 2.36 step 1). Every experiment knows its
// campaigns up front and none depends on another's result, so the runner plays them all first,
// on worker threads, and the experiments then read each campaign back by its plan. Campaigns are
// seeded and independent and each worker loads the same content, so the results are identical to
// playing them one after another in this thread; only the time changes. Nothing here touches the
// simulation.

/** What the runner keeps of a played campaign (the final state stays in the worker). */
export type PlayedSummary = Omit<PlayedCampaign, "finalState">;

/** Hands back the campaign a plan describes. */
export type Play = (plan: CampaignPlan) => PlayedSummary;

export interface PoolSettings {
  /** Content directory each worker loads. */
  contentDir: string;
  /** The --rivals sweep's kept rivals, if any (rival-filter.ts). */
  rivals?: readonly string[];
  /** No reversal starts by itself (--no-reversals). */
  calm?: boolean;
  /** No rival booms or slumps (--no-swings). */
  still?: boolean;
  /** Worker threads; 1 plays every campaign in this thread. */
  workers: number;
}

/** One thread for the runner itself, the rest for campaigns. */
export function defaultWorkers(): number {
  return Math.max(1, availableParallelism() - 1);
}

/** A plan's identity: two plans with the same fields are the same campaign. */
export function planKey(plan: CampaignPlan): string {
  return JSON.stringify(plan);
}

export function summarize(played: PlayedCampaign): PlayedSummary {
  return { result: played.result, turnRows: played.turnRows, countryRows: played.countryRows };
}

/** The distinct plans, in first-seen order. */
export function distinctPlans(plans: readonly CampaignPlan[]): CampaignPlan[] {
  const seen = new Map<string, CampaignPlan>();
  for (const plan of plans) if (!seen.has(planKey(plan))) seen.set(planKey(plan), plan);
  return [...seen.values()];
}

/** Reads played campaigns back by plan; a plan nobody played is a bug in the caller's planning. */
function lookup(played: Map<string, PlayedSummary>): Play {
  return (plan) => {
    const found = played.get(planKey(plan));
    if (!found) throw new Error(`campaign was not planned: ${planKey(plan)}`);
    return found;
  };
}

type WorkerReply =
  | { index: number; played: PlayedSummary; ms: number }
  | { index: number; error: string };

/**
 * Plays every distinct plan once, calling `onPlayed` as each finishes (the run budget, which may
 * throw to stop the run), and returns the lookup the experiments read their campaigns from.
 */
export async function playAll(
  world: World,
  plans: readonly CampaignPlan[],
  settings: PoolSettings,
  onPlayed: (played: PlayedSummary, ms: number) => void,
): Promise<Play> {
  const distinct = distinctPlans(plans);
  const played = new Map<string, PlayedSummary>();
  const workers = Math.min(settings.workers, distinct.length);
  if (workers <= 1) {
    for (const plan of distinct) {
      const started = performance.now();
      const summary = summarize(playCampaign(world, plan));
      played.set(planKey(plan), summary);
      onPlayed(summary, performance.now() - started);
    }
    return lookup(played);
  }

  const pool: Worker[] = [];
  try {
    await new Promise<void>((resolve, reject) => {
      let next = 0;
      let done = 0;
      let failed = false;
      const fail = (error: unknown) => {
        if (failed) return;
        failed = true;
        reject(error);
      };
      const dispatch = (worker: Worker) => {
        if (next >= distinct.length) return;
        const index = next;
        next += 1;
        worker.postMessage({ index, plan: distinct[index] });
      };
      for (let i = 0; i < workers; i += 1) {
        const worker = new Worker(new URL("./pool-worker.ts", import.meta.url), {
          workerData: {
            contentDir: settings.contentDir,
            rivals: settings.rivals,
            calm: settings.calm ?? false,
            still: settings.still ?? false,
          },
          // The worker is TypeScript: load it through tsx whether the runner or a test started us.
          execArgv: ["--import", "tsx"],
        });
        pool.push(worker);
        worker.on("error", fail);
        worker.on("message", (reply: WorkerReply) => {
          if (failed) return;
          if ("error" in reply) {
            fail(
              new Error(
                `campaign ${planKey(distinct[reply.index] as CampaignPlan)}: ${reply.error}`,
              ),
            );
            return;
          }
          const plan = distinct[reply.index] as CampaignPlan;
          played.set(planKey(plan), reply.played);
          try {
            onPlayed(reply.played, reply.ms);
          } catch (error) {
            fail(error);
            return;
          }
          done += 1;
          if (done === distinct.length) resolve();
          else dispatch(worker);
        });
        dispatch(worker);
      }
    });
  } finally {
    await Promise.all(pool.map((worker) => worker.terminate()));
  }
  return lookup(played);
}
