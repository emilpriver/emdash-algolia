export interface SearchQuery {
  collection: string;
  query: string;
  page?: number;
  hitsPerPage?: number;
}

export interface SearchHit {
  objectID: string;
  title: string;
  slug: string;
  url: string | null;
  locale: string | null;
  updatedAt: string | null;
  collection: string;
  excerpt: string;
  cover_url?: string;
}

export interface SearchResult {
  hits: SearchHit[];
  nbHits: number;
  page: number;
  hitsPerPage: number;
  nbPages: number;
}
