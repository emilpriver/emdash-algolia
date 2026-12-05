export interface IndexStat {
  indexName: string;
  collections: string[];
  records: number | null;
  recordsApproximate: boolean;
  searches: number | null;
  error: string | null;
}

export interface AnalyticsStatus {
  configured: boolean;
  message: string | null;
  region: "us" | "de" | null;
  indexes: IndexStat[];
}
