export type SyncPhase = "idle" | "running" | "done" | "failed" | "cancelled";

export interface SyncRun {
  id: string;
  status: Exclude<SyncPhase, "idle">;
  collection: string | null;
  indexed: number;
  failed: number;
  message: string | null;
  startedAt: string;
  updatedAt: string;
}

export interface SyncIndex {
  collection: string;
  indexName: string;
}

export interface SyncStatus {
  status: SyncPhase;
  id: string | null;
  collection: string | null;
  indexed: number;
  failed: number;
  message: string | null;
  startedAt: string | null;
  updatedAt: string | null;
  runs: SyncRun[];
  indexes: SyncIndex[];
}
