import fs from "node:fs";

const inputPath = process.argv[2] ?? "n8n/workflows/local-active-workflows.json";
const outputPath = process.argv[3] ?? "n8n/workflows/local-active-workflows.validation.json";
const workflows = JSON.parse(fs.readFileSync(inputPath, "utf8"));

const U = "{{ $('Validate Input').item.json.body.user_id }}";

for (const workflow of workflows) {
  ensureAuthValidation(workflow);
  patchSql(workflow);
}

fs.writeFileSync(outputPath, JSON.stringify(workflows, null, 2));
console.log(`Patched ${workflows.length} workflows -> ${outputPath}`);

function ensureAuthValidation(workflow) {
  const validate = findNode(workflow, "Validate Input");

  if (validate) {
    let code = validate.parameters?.jsCode ?? "";
    if (!code.includes("function validateInternalAuth")) {
      code = code.replace(
        "const body = $json.body ?? {};",
        `${authHelper()}\nconst auth = validateInternalAuth($json);\nif (!auth.valid) return [auth.result];\nconst body = auth.body;\nconst userId = auth.userId;`,
      );
      code = code.replaceAll("body: {", "body: {\n      user_id: userId,");
      validate.parameters.jsCode = code;
    }
    setValidationErrorCode(workflow);
    return;
  }

  const webhook = mustNode(workflow, "Webhook");
  const oldMain = workflow.connections.Webhook?.main?.[0] ?? [];
  shiftNodes(workflow, 440);
  webhook.position = [0, 0];

  workflow.nodes.push(
    {
      parameters: { jsCode: `${authHelper()}\nconst auth = validateInternalAuth($json);\nif (!auth.valid) return [auth.result];\nreturn [{ json: { valid: true, body: { user_id: auth.userId } } }];` },
      type: "n8n-nodes-base.code",
      typeVersion: 2,
      position: [220, 0],
      id: `validate-${slug(workflow.name)}`,
      name: "Validate Input",
    },
    createIfNode(`if-${slug(workflow.name)}`),
    createRespondNode(`respond-validation-error-${slug(workflow.name)}`),
  );

  workflow.connections.Webhook = { main: [[{ node: "Validate Input", type: "main", index: 0 }]] };
  workflow.connections["Validate Input"] = { main: [[{ node: "Is Valid", type: "main", index: 0 }]] };
  workflow.connections["Is Valid"] = { main: [oldMain, [{ node: "Respond Validation Error", type: "main", index: 0 }]] };
}

function patchSql(workflow) {
  switch (workflow.name) {
    case "Create Customer":
      setQuery(workflow, "MySQL", `INSERT INTO customers (user_id, name, email, company_name, industry)
VALUES (
  '${U}',
  '{{ $json.body.name }}',
  '{{ $json.body.email }}',
  '{{ $json.body.company_name }}',
  '{{ $json.body.industry }}'
)
ON DUPLICATE KEY UPDATE
  name = IF(user_id = VALUES(user_id), VALUES(name), name),
  company_name = IF(user_id = VALUES(user_id), VALUES(company_name), company_name),
  industry = IF(user_id = VALUES(user_id), VALUES(industry), industry);`);
      setLogQuery(workflow, "MySQL1", "Create Customer", "customer_create");
      break;

    case "Save Brand Profile":
      setQuery(workflow, "Find Existing Brand Profile", `SELECT bp.id
FROM brand_profiles bp
JOIN customers c ON c.id = bp.customer_id AND c.user_id = bp.user_id
WHERE bp.user_id = '${U}'
  AND bp.customer_id = {{ $('Validate Input').item.json.body.customer_id }}
  AND bp.brand_name = '{{ $('Validate Input').item.json.body.brand_name }}'
ORDER BY bp.id DESC
LIMIT 1;`);
      setQuery(workflow, "MySQL", `UPDATE brand_profiles
SET
  brand_name = '{{ $('Validate Input').item.json.body.brand_name }}',
  target_audience = '{{ $('Validate Input').item.json.body.target_audience }}',
  brand_voice = '{{ $('Validate Input').item.json.body.brand_voice }}',
  products_services = '{{ $('Validate Input').item.json.body.products_services }}',
  default_cta = '{{ $('Validate Input').item.json.body.default_cta }}',
  words_to_use = '{{ $('Validate Input').item.json.body.words_to_use }}',
  words_to_avoid = '{{ $('Validate Input').item.json.body.words_to_avoid }}'
WHERE id = {{ $('Find Existing Brand Profile').item.json.id }}
  AND user_id = '${U}';`);
      setQuery(workflow, "Insert Brand Profile", `INSERT INTO brand_profiles (
  user_id, customer_id, brand_name, target_audience, brand_voice,
  products_services, default_cta, words_to_use, words_to_avoid
)
SELECT
  '${U}', c.id,
  '{{ $('Validate Input').item.json.body.brand_name }}',
  '{{ $('Validate Input').item.json.body.target_audience }}',
  '{{ $('Validate Input').item.json.body.brand_voice }}',
  '{{ $('Validate Input').item.json.body.products_services }}',
  '{{ $('Validate Input').item.json.body.default_cta }}',
  '{{ $('Validate Input').item.json.body.words_to_use }}',
  '{{ $('Validate Input').item.json.body.words_to_avoid }}'
FROM customers c
WHERE c.id = {{ $('Validate Input').item.json.body.customer_id }}
  AND c.user_id = '${U}'
LIMIT 1;`);
      setLogQuery(workflow, "MySQL1", "Save Brand Profile", "brand_profile_save");
      break;

    case "Create Post":
      setQuery(workflow, "Find Existing Post", `SELECT p.id
FROM posts p
JOIN customers c ON c.id = p.customer_id AND c.user_id = p.user_id
WHERE p.user_id = '${U}'
  AND p.customer_id = {{ $('Validate Input').item.json.body.customer_id }}
  AND p.platform = '{{ $('Validate Input').item.json.body.platform }}'
  AND p.topic = '{{ $('Validate Input').item.json.body.topic }}'
  AND COALESCE(p.caption, '') = '{{ $('Validate Input').item.json.body.caption }}'
  AND COALESCE(p.hashtags, '') = '{{ $('Validate Input').item.json.body.hashtags }}'
  AND p.status = '{{ $('Validate Input').item.json.body.status }}'
ORDER BY p.id DESC
LIMIT 1;`);
      setQuery(workflow, "MySQL", `UPDATE posts
SET
  caption = '{{ $('Validate Input').item.json.body.caption }}',
  hashtags = '{{ $('Validate Input').item.json.body.hashtags }}',
  status = '{{ $('Validate Input').item.json.body.status }}',
  scheduled_at = NULLIF('{{ $('Validate Input').item.json.body.scheduled_at }}', ''),
  updated_at = CURRENT_TIMESTAMP
WHERE id = {{ $('Find Existing Post').item.json.id }}
  AND user_id = '${U}';`);
      setQuery(workflow, "Insert Post", `INSERT INTO posts (user_id, customer_id, platform, topic, caption, hashtags, status, scheduled_at)
SELECT
  '${U}', c.id,
  '{{ $('Validate Input').item.json.body.platform }}',
  '{{ $('Validate Input').item.json.body.topic }}',
  '{{ $('Validate Input').item.json.body.caption }}',
  '{{ $('Validate Input').item.json.body.hashtags }}',
  '{{ $('Validate Input').item.json.body.status }}',
  NULLIF('{{ $('Validate Input').item.json.body.scheduled_at }}', '')
FROM customers c
WHERE c.id = {{ $('Validate Input').item.json.body.customer_id }}
  AND c.user_id = '${U}'
LIMIT 1;`);
      setLogQuery(workflow, "MySQL1", "Create Post", "post_create");
      break;

    case "List Workflow Logs":
      setQuery(workflow, "MySQL", `SELECT id, workflow_name, event_type, status, input_payload, output_payload, error_message, created_at
FROM workflow_logs
WHERE user_id = '${U}'
ORDER BY id DESC
LIMIT 50;`);
      break;

    case "List Scheduled Posts":
      setQuery(workflow, "MySQL", `SELECT p.id, p.customer_id, c.name AS customer_name, p.platform, p.topic, p.caption,
       p.hashtags, p.status, p.scheduled_at, p.published_at, p.error_message,
       p.created_at, p.updated_at
FROM posts p
LEFT JOIN customers c ON c.id = p.customer_id AND c.user_id = p.user_id
WHERE p.user_id = '${U}'
  AND (p.status = 'scheduled' OR p.scheduled_at IS NOT NULL)
ORDER BY p.scheduled_at IS NULL, p.scheduled_at ASC, p.id DESC
LIMIT 100;`);
      break;

    case "List Posts":
      setQuery(workflow, "MySQL", `SELECT p.id, p.customer_id, c.name AS customer_name, p.platform, p.topic, p.caption,
       p.hashtags, p.status, p.scheduled_at, p.published_at, p.error_message,
       p.created_at, p.updated_at
FROM posts p
LEFT JOIN customers c ON c.id = p.customer_id AND c.user_id = p.user_id
WHERE p.user_id = '${U}'
ORDER BY p.id DESC
LIMIT 100;`);
      break;

    case "Update Post":
      setQuery(workflow, "Find Post By Id", `SELECT id
FROM posts
WHERE id = {{ $('Validate Input').item.json.body.id }}
  AND user_id = '${U}'
LIMIT 1;`);
      appendUserIdToWhere(workflow, "MySQL", "id = {{ $('Validate Input').item.json.body.id }}");
      setLogQuery(workflow, "MySQL1", "Update Post", "post_update");
      break;

    case "List Customers":
      setQuery(workflow, "MySQL", `SELECT c.id, c.name, c.email, c.company_name, c.industry, c.created_at, c.updated_at,
       COUNT(DISTINCT bp.id) AS brand_profile_count,
       COUNT(DISTINCT p.id) AS post_count
FROM customers c
LEFT JOIN brand_profiles bp ON bp.customer_id = c.id AND bp.user_id = c.user_id
LEFT JOIN posts p ON p.customer_id = c.id AND p.user_id = c.user_id
WHERE c.user_id = '${U}'
GROUP BY c.id, c.name, c.email, c.company_name, c.industry, c.created_at, c.updated_at
ORDER BY c.id DESC
LIMIT 100;`);
      break;

    case "Get Customer Detail":
      setQuery(workflow, "Customer", `SELECT id, name, email, company_name, industry, created_at, updated_at
FROM customers
WHERE id = {{ $('Validate Input').item.json.body.customer_id }}
  AND user_id = '${U}'
LIMIT 1;`);
      setQuery(workflow, "Brand Profiles", `SELECT id, customer_id, brand_name, target_audience, brand_voice, products_services,
       default_cta, words_to_use, words_to_avoid, created_at, updated_at
FROM brand_profiles
WHERE customer_id = {{ $('Validate Input').item.json.body.customer_id }}
  AND user_id = '${U}'
ORDER BY id DESC;`);
      setQuery(workflow, "Posts", `SELECT id, customer_id, platform, topic, caption, hashtags, status, scheduled_at,
       published_at, error_message, created_at, updated_at
FROM posts
WHERE customer_id = {{ $('Validate Input').item.json.body.customer_id }}
  AND user_id = '${U}'
ORDER BY id DESC
LIMIT 100;`);
      break;

    case "List Brand Profiles":
      setQuery(workflow, "MySQL", `SELECT bp.id, bp.customer_id, c.name AS customer_name, bp.brand_name,
       bp.target_audience, bp.brand_voice, bp.products_services, bp.default_cta,
       bp.words_to_use, bp.words_to_avoid, bp.created_at, bp.updated_at
FROM brand_profiles bp
LEFT JOIN customers c ON c.id = bp.customer_id AND c.user_id = bp.user_id
WHERE bp.user_id = '${U}'
ORDER BY bp.id DESC
LIMIT 100;`);
      break;

    case "Update Brand Profile":
      setQuery(workflow, "Find Brand Profile By Id", `SELECT id
FROM brand_profiles
WHERE id = {{ $('Validate Input').item.json.body.id }}
  AND user_id = '${U}'
LIMIT 1;`);
      appendUserIdToWhere(workflow, "MySQL", "id = {{ $('Validate Input').item.json.body.id }}");
      setLogQuery(workflow, "MySQL1", "Update Brand Profile", "brand_profile_update");
      break;

    case "Run Schedule Simulation":
      setQuery(workflow, "MySQL", `UPDATE posts
SET status = 'published', published_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
WHERE user_id = '${U}'
  AND status = 'scheduled'
  AND scheduled_at IS NOT NULL
  AND scheduled_at <= CURRENT_TIMESTAMP;`);
      setLogQuery(workflow, "MySQL1", "Run Schedule Simulation", "schedule_simulation");
      break;

    case "Dashboard Summary":
      setQuery(workflow, "MySQL", `SELECT
  (SELECT COUNT(*) FROM customers WHERE user_id = '${U}') AS customer_count,
  (SELECT COUNT(*) FROM brand_profiles WHERE user_id = '${U}') AS brand_profile_count,
  (SELECT COUNT(*) FROM posts WHERE user_id = '${U}') AS post_count,
  (SELECT COUNT(*) FROM posts WHERE user_id = '${U}' AND status = 'scheduled') AS scheduled_post_count,
  (SELECT COUNT(*) FROM posts WHERE user_id = '${U}' AND status = 'published') AS published_post_count,
  (SELECT COUNT(*) FROM posts WHERE user_id = '${U}' AND status = 'failed') AS failed_post_count;`);
      break;

    case "Schedule Post":
      setQuery(workflow, "Find Post", `SELECT id, status
FROM posts
WHERE id = {{ $('Validate Input').item.json.body.id }}
  AND user_id = '${U}'
LIMIT 1;`);
      appendUserIdToWhere(workflow, "Update Schedule", "id = {{ $('Validate Input').item.json.body.id }}");
      setLogQuery(workflow, "Log Schedule", "Schedule Post", "post_schedule");
      break;

    case "Review Post":
      setQuery(workflow, "Find Post", `SELECT id, status
FROM posts
WHERE id = {{ $('Validate Input').item.json.body.id }}
  AND user_id = '${U}'
LIMIT 1;`);
      appendUserIdToWhere(workflow, "Update Review Status", "id = {{ $('Validate Input').item.json.body.id }}");
      setLogQuery(workflow, "Log Review", "Review Post", "post_review");
      break;
  }
}

function appendUserIdToWhere(workflow, nodeName, idPredicate) {
  const node = mustNode(workflow, nodeName);
  const query = node.parameters.query;
  if (query.includes(`user_id = '${U}'`)) return;

  const exact = query.replace(`${idPredicate};`, `${idPredicate}\n  AND user_id = '${U}';`);
  if (exact !== query) {
    node.parameters.query = exact;
    return;
  }

  node.parameters.query = query.replace(/WHERE id = ([\s\S]*?);/, `WHERE id = $1\n  AND user_id = '${U}';`);
}

function setLogQuery(workflow, nodeName, workflowName, eventType) {
  if (!findNode(workflow, nodeName)) return;
  setQuery(workflow, nodeName, `INSERT INTO workflow_logs (user_id, workflow_name, event_type, status, input_payload, output_payload)
VALUES (
  '${U}',
  '${workflowName}',
  '${eventType}',
  'success',
  JSON_OBJECT('user_id', '${U}'),
  JSON_OBJECT('success', true)
);`);
}

function authHelper() {
  return `function validateInternalAuth(input) {
  const headers = input.headers ?? {};
  const expectedSecret = String($env.N8N_INTERNAL_API_SECRET ?? "");
  const providedSecret = String(headers["x-internal-auth"] ?? headers["X-Internal-Auth"] ?? "");
  const rawBody = input.body ?? {};
  const userId = String(rawBody.user_id ?? "").trim().replace(/'/g, "''");

  if (!expectedSecret || providedSecret !== expectedSecret) {
    return { valid: false, result: { json: { valid: false, statusCode: 401, response: { success: false, message: "Unauthorized", error: "Invalid internal auth" } } } };
  }

  if (!userId) {
    return { valid: false, result: { json: { valid: false, statusCode: 400, response: { success: false, message: "Validation failed", error: "user_id is required" } } } };
  }

  return { valid: true, body: rawBody, userId };
}`;
}

function createIfNode(id) {
  return {
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: "", typeValidation: "strict", version: 2 },
        conditions: [{ id, leftValue: "={{ $json.valid }}", rightValue: true, operator: { type: "boolean", operation: "true", singleValue: true } }],
        combinator: "and",
      },
      options: {},
    },
    type: "n8n-nodes-base.if",
    typeVersion: 2.2,
    position: [440, 0],
    id,
    name: "Is Valid",
  };
}

function createRespondNode(id) {
  return {
    parameters: { respondWith: "json", responseBody: "={{ $json.response }}", options: { responseCode: "={{ $json.statusCode || 400 }}" } },
    type: "n8n-nodes-base.respondToWebhook",
    typeVersion: 1.2,
    position: [660, 220],
    id,
    name: "Respond Validation Error",
  };
}

function setValidationErrorCode(workflow) {
  const node = findNode(workflow, "Respond Validation Error");
  if (node) node.parameters.options = { ...(node.parameters.options ?? {}), responseCode: "={{ $json.statusCode || 400 }}" };
}

function setQuery(workflow, nodeName, query) {
  mustNode(workflow, nodeName).parameters.query = query;
}

function findNode(workflow, nodeName) {
  return workflow.nodes.find((node) => node.name === nodeName);
}

function mustNode(workflow, nodeName) {
  const node = findNode(workflow, nodeName);
  if (!node) throw new Error(`Missing node ${nodeName} in workflow ${workflow.name}`);
  return node;
}

function shiftNodes(workflow, deltaX) {
  for (const node of workflow.nodes) {
    if (node.name !== "Webhook") node.position = [node.position[0] + deltaX, node.position[1]];
  }
}

function slug(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}