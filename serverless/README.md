# Music Man - Independent Validation API (AWS Lambda + API Gateway)

This folder contains the Prototype 3 independent API. It runs on AWS Lambda
behind API Gateway and is completely separate from the React frontend and
the Supabase database.

## Endpoint

`POST /validate-practice-settings`

Validates Level 3 practice-setting business rules:

- `loopStart >= 0`
- `loopEnd > loopStart`
- `loopEnd <= audioDuration` (when `audioDuration` is provided)
- `metronomeBpm > 0`
- `beatsPerBar > 0`
- `beatUnit > 0`

### Example request

```json
{
  "loopStart": 10,
  "loopEnd": 25,
  "audioDuration": 180,
  "metronomeBpm": 120,
  "beatsPerBar": 4,
  "beatUnit": 4
}
```

### Example success (200)

```json
{ "valid": true, "errors": [] }
```

### Example failure (422)

```json
{ "valid": false, "errors": ["Loop end must be greater than loop start."] }
```

## Local testing

```bash
cd serverless
npm install
node handler.js   # prints sample validation results
```

You can also invoke the handler directly:

```bash
node -e "import('./handler.js').then(m => m.handler({ httpMethod: 'POST', path: '/validate-practice-settings', body: JSON.stringify({ loopStart: 10, loopEnd: 25, metronomeBpm: 120, beatsPerBar: 4, beatUnit: 4 }) })).then(console.log)"
```

## Deployment

Requires the Serverless Framework and AWS credentials configured on your
machine (`aws configure` or `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`
environment variables - never commit them).

```bash
cd serverless
npm install
npx serverless deploy
```

After deploy, `serverless` prints the API Gateway URL, e.g.
`https://xxxx.execute-api.us-east-1.amazonaws.com/validate-practice-settings`.

## Frontend integration

Set the Vite environment variable `VITE_VALIDATE_API_URL` to the base URL
printed by Serverless (without the `/validate-practice-settings` path).
When the variable is set, saving practice settings calls this endpoint
first; when it is unset or unreachable, saving proceeds normally.
