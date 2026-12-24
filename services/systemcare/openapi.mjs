export const openApiDocument = {
  openapi: '3.1.0',
  info: {
    title: 'TIKORA SystemCare Diagnostics Gateway',
    version: '1.0.0',
    description: 'HTTP contract for the SystemCare gateway. Diagnostic execution is POST-only. Both the signed-in Tikora access token and Supabase public API key are required.',
  },
  servers: [{ url: 'https://tikora-systemcare.onrender.com' }],
  tags: [{ name: 'Diagnostics' }, { name: 'Health' }],
  paths: {
    '/openapi.json': {
      get: { summary: 'Retrieve this OpenAPI 3.1 specification', responses: { '200': { description: 'OpenAPI document.', content: { 'application/json': { schema: { type: 'object' } } } } } },
    },
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Read SystemCare gateway configuration health',
        responses: {
          '200': { description: 'Gateway is configured.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Health' } } } },
          '503': { description: 'Required Supabase URL configuration is unavailable.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Health' } } } },
        },
      },
    },
    '/ready': {
      get: {
        tags: ['Health'],
        summary: 'Read SystemCare readiness (same configuration gate as /health)',
        responses: {
          '200': { description: 'Gateway is configured.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Health' } } } },
          '503': { description: 'Required Supabase URL configuration is unavailable.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Health' } } } },
        },
      },
    },
    '/api/diagnostics': {
      post: {
        tags: ['Diagnostics'],
        summary: 'Run diagnostics or retrieve the authenticated user’s incidents',
        description: 'The gateway forwards the caller’s Authorization and apikey headers to the system-diagnostics Edge Function. The upstream JSON body and HTTP status are passed through. The run action may require super-admin authorization at the Edge Function; incidents are scoped to the authenticated user according to Edge Function policy.',
        security: [{ BearerAuth: [], SupabaseApiKey: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/DiagnosticRequest' },
              examples: {
                run: { summary: 'Run diagnostics', value: { action: 'run' } },
                incidents: { summary: 'Retrieve incidents', value: { action: 'incidents' } },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Successful JSON response from the diagnostics Edge Function.', content: { 'application/json': { schema: { type: 'object', additionalProperties: true } } } },
          '400': { description: 'Invalid JSON body or unsupported action.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          '401': { description: 'Authentication headers are missing or malformed. Missing/malformed Bearer session returns “A signed-in Tikora session is required.” Missing or oversized apikey returns “The public Supabase API key is required.”', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          '403': { description: 'Request origin is not allowed by the configured CORS allowlist.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          '405': { description: 'GET is not supported for this endpoint; use POST.', headers: { Allow: { schema: { type: 'string', example: 'POST, OPTIONS' } } }, content: { 'application/json': { schema: { $ref: '#/components/schemas/MethodNotAllowed' } } } },
          '413': { description: 'Request body exceeds the gateway limit (16 KiB).', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          '502': { description: 'Diagnostics provider unavailable, timed out, or returned an invalid/oversized response.', content: { 'application/json': { schema: { $ref: '#/components/schemas/UpstreamError' } } } },
          '503': { description: 'SystemCare is not configured because SUPABASE_URL is unavailable.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          'default': { description: 'Other HTTP status and JSON response passed through from the diagnostics Edge Function, or an unexpected gateway error.', content: { 'application/json': { schema: { type: 'object', additionalProperties: true } } } },
        },
      },
    },
  },
  components: {
    securitySchemes: {
      BearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Signed-in Tikora access token. Supply as Authorization: Bearer <token>.' },
      SupabaseApiKey: { type: 'apiKey', in: 'header', name: 'apikey', description: 'Supabase project public API key. Do not use a service-role secret in browser clients.' },
    },
    schemas: {
      DiagnosticRequest: {
        type: 'object',
        additionalProperties: false,
        required: ['action'],
        properties: { action: { type: 'string', enum: ['run', 'incidents'], description: 'The only accepted diagnostic actions.' } },
      },
      Error: { type: 'object', required: ['error'], properties: { error: { type: 'string' } }, additionalProperties: true },
      UpstreamError: { type: 'object', required: ['error'], properties: { error: { type: 'string' }, code: { type: 'string', enum: ['UPSTREAM_TIMEOUT', 'UPSTREAM_UNAVAILABLE'] } }, additionalProperties: true },
      MethodNotAllowed: { type: 'object', required: ['error', 'method', 'path', 'requiredHeaders', 'allowedActions'], properties: { error: { type: 'string' }, method: { const: 'POST' }, path: { const: '/api/diagnostics' }, requiredHeaders: { type: 'array', items: { type: 'string' } }, allowedActions: { type: 'array', items: { type: 'string', enum: ['run', 'incidents'] } }, example: { $ref: '#/components/schemas/DiagnosticRequest' }, documentation: { type: 'string', example: '/' } }, additionalProperties: true },
      Health: { type: 'object', required: ['service', 'status', 'checks'], properties: { service: { const: 'tikora-systemcare' }, status: { enum: ['ready', 'configuration_required'] }, checks: { type: 'object', properties: { supabaseUrlConfigured: { type: 'boolean' } }, required: ['supabaseUrlConfigured'] } }, additionalProperties: true },
    },
  },
};
