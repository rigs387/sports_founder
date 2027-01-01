import { readFileSync } from "node:fs";
import { isAbsolute, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CONTENT_FILES,
  type ContentIssue,
  type ContentSource,
  type ContentSources,
  ContentValidationError,
  loadWorld,
  type World,
} from "../content";
import { restrictRivals } from "./rival-filter";

/**
 * The world with no reversal ever starting by itself, nor from a personal story (GDD v1.49): the
 * --no-reversals switch.
 */
export function withoutReversals(world: World): World {
  const { reversals, lifeStories, flagship } = world.config;
  const starStories = { ...flagship.starStories, running: 0 };
  const start = { ...reversals.start, chancePerQuietYear: 0 };
  return {
    ...world,
    config: {
      ...world.config,
      reversals: { ...reversals, start },
      lifeStories: { ...lifeStories, running: 0 },
      flagship: { ...flagship, starStories },
    },
  };
}

/** The world with no booms or slumps (GDD v1.57): --no-swings, and half of the drift check. */
export function withoutSwings(world: World): World {
  const swings = { ...world.config.swings, chancePerQuarter: 0 };
  return { ...world, config: { ...world.config, swings } };
}

export const DEFAULT_CONTENT_DIR = fileURLToPath(new URL("../../content", import.meta.url));

function displayPath(fullPath: string): string {
  const rel = relative(process.cwd(), fullPath);
  return rel.startsWith("..") || isAbsolute(rel) ? fullPath : rel;
}

/**
 * Node host: reads the content YAML files from disk and validates them. `rivals`, when given,
 * keeps only those rival sports (the runner's --rivals sweep, rival-filter.ts).
 */
export function loadWorldFromDisk(
  dir: string = DEFAULT_CONTENT_DIR,
  rivals?: readonly string[],
): World {
  const issues: ContentIssue[] = [];
  const read = (file: string): ContentSource => {
    const fullPath = join(dir, file);
    const path = displayPath(fullPath);
    try {
      return { path, text: readFileSync(fullPath, "utf8") };
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      issues.push({ file: path, field: "(file)", message: `could not be read: ${reason}` });
      return { path, text: "" };
    }
  };

  const sources = Object.fromEntries(
    Object.entries(CONTENT_FILES).map(([key, file]) => [key, read(file)]),
  ) as ContentSources;
  if (issues.length > 0) throw new ContentValidationError(issues);
  return loadWorld(rivals ? restrictRivals(sources, rivals) : sources);
}
