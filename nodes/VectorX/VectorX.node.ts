import {
	IExecuteFunctions,
	INodeExecutionData,
	NodeConnectionType,
	INodeType,
	INodeTypeDescription,
  NodeApiError, 
  NodeOperationError 
} from 'n8n-workflow';

import { VectorX as VectorXClient, QueryParams, UpsertVector } from 'vecx-db';

export class VectorX implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'VectorX',
		name: 'vectorX',
    icon: 'file:vectorx.svg',
		group: ['transform'],
		version: 1,
		description: 'Work with VectorX: upsert and similarity search',
		defaults: { name: 'VectorX' },
		inputs: [NodeConnectionType.Main],
		outputs: [NodeConnectionType.Main],
		credentials: [{ name: 'vectorXApi', required: true }],
		properties: [
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Create or Update',
						value: 'upsert',
						description: 'Create a new record, or update the current one if it already exists (upsert)',
						action: 'Insert or update a vector',
					},
					{
						name: 'Similarity Search',
						value: 'similaritySearch',
						description: 'Find similar vectors',
						action: 'Find similar vectors',
					},
				],
				default: 'upsert',
			},
			{
				displayName: 'Vector ID',
				name: 'id',
				type: 'string',
				default: '',
				displayOptions: { show: { operation: ['upsert'] } },
			},
			{
				displayName: 'Embedding',
				name: 'embedding',
				type: 'string',
				default: '',
				placeholder: '[0.1,0.2,0.3]',
				displayOptions: { show: { operation: ['upsert'] } },
			},
			{
				displayName: 'Metadata (JSON)',
				name: 'meta',
				type: 'string',
				default: '{}',
				placeholder: '{"text":"Example document"}',
				displayOptions: { show: { operation: ['upsert'] } },
			},
			{
				displayName: 'Filter (JSON)',
				name: 'filter',
				type: 'string',
				default: '{}',
				placeholder: '{"category": "reference"}',
				displayOptions: { show: { operation: ['upsert'] } },
			},
			{
				displayName: 'Query Embedding',
				name: 'queryEmbedding',
				type: 'string',
				default: '',
				placeholder: '[0.1,0.2,0.3]',
				displayOptions: { show: { operation: ['similaritySearch'] } },
			},
			{
				displayName: 'Top K',
				name: 'topK',
				type: 'number',
				default: 5,
				typeOptions: { minValue: 1, maxValue: 100 },
				displayOptions: { show: { operation: ['similaritySearch'] } },
			},
			{
				displayName: 'Query Filter (JSON)',
				name: 'queryFilter',
				type: 'string',
				default: '[]',
				placeholder: '[{"category": {"$eq": "reference"}}]',
				displayOptions: { show: { operation: ['similaritySearch'] } },
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		// pull creds from n8n
		const creds = await this.getCredentials('vectorXApi');
		const apiKey = creds.apiKey as string;
		const indexName = creds.indexName as string;

		// init client
		const vx = new VectorXClient(apiKey);
		const index = await vx.getIndex(indexName);

		const operation = this.getNodeParameter('operation', 0) as string;

		for (let i = 0; i < items.length; i++) {
      if (operation === 'upsert') {
        const id = this.getNodeParameter('id', i) as string;

        // Vector (required)
        let vector = this.getNodeParameter('embedding', i) as unknown;
        if (typeof vector === 'string') {
					try {
						  vector = JSON.parse(vector);
					} catch (e) {
						  throw new NodeOperationError(this.getNode(), `Invalid JSON in "embedding": ${vector}`);
					}
        }

        // Meta (optional)
        let meta: Record<string, any> | undefined;
        const metaParam = this.getNodeParameter('meta', i, '') as string;
        if (metaParam) {
          try {
            meta = JSON.parse(metaParam);
          } catch {
            throw new NodeOperationError(this.getNode(), `Invalid JSON in "meta": ${metaParam}`);
          }
        }

        // Filter (optional)
        let filter: Record<string, any> | undefined;
        const filterParam = this.getNodeParameter('filter', i, '') as string;
        if (filterParam) {
          try {
            filter = JSON.parse(filterParam);
          } catch {
            throw new NodeOperationError(this.getNode(), `Invalid JSON in "filter": ${filterParam}`);
          }
        }

        // Build payload safely
        const payload: UpsertVector = {
          id,
          vector: vector as number[],
          ...(meta ? { meta } : {}),
          ...(filter ? { filter } : {}),
        };

				try {
					const response = await index.upsert([payload]);
					returnData.push({ json: response });
				} catch (error) {
					throw new NodeApiError(this.getNode(), error);
				}
      }

      if (operation === 'similaritySearch') {
        const topK = this.getNodeParameter('topK', i) as number;

        // Query vector
        let queryVector = this.getNodeParameter('queryEmbedding', i) as unknown;
        if (typeof queryVector === 'string') {
					try {
						queryVector = JSON.parse(queryVector);
					} catch {
						throw new NodeOperationError(this.getNode(), `Invalid JSON in "queryEmbedding": ${queryVector}`);
					}
        }

        // Query filter (optional)
        let queryFilter: Record<string, any> | undefined;
        const queryFilterParam = this.getNodeParameter('queryFilter', i, '') as string;
        if (queryFilterParam) {
          try {
            queryFilter = JSON.parse(queryFilterParam);
          } catch {
            throw new NodeOperationError(this.getNode(), `Invalid JSON in "queryFilter": ${queryFilterParam}`);
          }
        }

        // Build params safely
        const params: QueryParams = {
          vector: queryVector as number[],
          topK,
          ...(queryFilter ? { filter: queryFilter } : {}),
        };

				try {
					const results = await index.query(params);
					for (const r of results) {
						returnData.push({
							json: { id: r.id, similarity: r.similarity, meta: r.meta },
						});
					}
				} catch (error) {
					throw new NodeApiError(this.getNode(), error);
				}
      }
		}

		return [returnData];
	}
}
