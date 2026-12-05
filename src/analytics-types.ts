export const ANALYTICS_RANGES = [1, 2, 3, 4, 5, 6, 7] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];
export type AnalyticsInterval = "day" | "week" | "month";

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
  rangeDays: AnalyticsRange;
  interval: AnalyticsInterval;
  startDate: string;
  endDate: string;
  indexes: IndexStat[];
}
