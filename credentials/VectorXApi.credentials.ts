import {
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class VectorXApi implements ICredentialType {
	name = 'vectorXApi';
	displayName = 'VectorX API';
	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			placeholder: 'vx_xxxxxxxx',
			required: true,
		},
		{
			displayName: 'Index Name',
			name: 'indexName',
			type: 'string',
			default: '',
			placeholder: 'my_vectors',
			required: true,
		},
	];
}
