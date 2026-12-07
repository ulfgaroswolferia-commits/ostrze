export interface MeshyCliOptions {
  id: string;
  images: string[];
  localGlb: string;
  clipsDir: string;
  actionsJson: string;
  weapon: string;
  weaponGlb: string;
  poseMode: string;
  aiModel: string;
  targetPolycount: number;
  heightMeters: number;
  skeletonTemplate: string;
  texturePrompt: string;
  tier: string;
  frameSize: number;
  targetHeightPx: number;
  outDir: string;
  previewDir: string;
  fast: boolean;
  dryRun: boolean;
  bakeOnly: boolean;
  skipAnimations: boolean;
  pollIntervalMs: number;
  timeoutMs: number;
}

export function parseDotEnv(content: string): Record<string, string>;
export function parseCliArgs(argv: string[]): MeshyCliOptions;
export function buildModelRequestSpec(
  opts: MeshyCliOptions,
  encodedImages: string[]
): { endpoint: string; payload: Record<string, unknown> };
export function buildRiggingPayload(
  inputTaskId: string,
  opts: MeshyCliOptions
): Record<string, unknown>;
export function extractGlbUrl(taskResult: unknown): string | null;
export function extractTaskId(createResponse: unknown): string | null;
export function buildBlenderImportArgs(
  opts: MeshyCliOptions,
  riggedGlbPath: string,
  clipsDir: string,
  rootDir?: string
): string[];
export function runPipeline(
  argv?: string[],
  rootDir?: string
): Promise<{ dryRun: boolean; modelSpec?: { endpoint: string; payload: Record<string, unknown> } | null; blenderArgs?: string[] }>;
