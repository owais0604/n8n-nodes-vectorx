declare module  'vecx-db'  {
  export interface VectorXMeta {
    [key: string]: any;
  }

  export interface UpsertVector {
    id: string;
    vector: number[];
    meta?: VectorXMeta;
    filter?: Record<string, any>;
  }

  export interface QueryResult {
    id: string;
    similarity: number;
    meta?: VectorXMeta;
  }

  export interface QueryParams {
    vector: number[];
    topK: number;
    filter?: Record<string, any>;
  }

  export interface VectorXIndex {
    upsert(vectors: UpsertVector[]): Promise<{ success: boolean; count: number }>;
    query(params: QueryParams): Promise<QueryResult[]>;
  }

  export class VectorX {
    constructor(apiKey: string);

    createIndex(params: {
      name: string;
      dimension: number;
      spaceType: "cosine" | "l2" | "ip";
    }): Promise<{ success: boolean; index: string }>;

    getIndex(name: string): Promise<VectorXIndex>;
  }
}
