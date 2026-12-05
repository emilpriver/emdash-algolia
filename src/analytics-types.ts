export interface SearchDay {
  date: string;
  count: number;
}

export interface IndexStat {
  indexName: string;
  collections: string[];
  records: number | null;
  recordsApproximate: boolean;
  searches: number | null;
  days: SearchDay[];
  error: string | null;
}

export interface AnalyticsStatus {
  configured: boolean;
  message: string | null;
  region: "us" | "de" | null;
  indexes: IndexStat[];
}
