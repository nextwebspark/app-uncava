# Uncava Public API

JSON access to a workspace's positions, their companies and their executives, for an ATS, a BI tool or a script:
reading all of them, and changing where an executive or a company stands (see **Changing data**).

- **Interactive docs (Swagger UI):** `https://beta.uncava.com/api/v1/public/docs`
- **OpenAPI 3.1 document:** `https://beta.uncava.com/api/v1/public/openapi.json`. The same file is committed at
  [`docs/public-api/openapi.json`](public-api/openapi.json) and can be fed to any OpenAPI client generator.

Everything below is also in the document's own description, which Swagger UI shows first.

## 1. Make a key

In Uncava, open **Settings → API keys → Create key**.

1. **Name it** after the tool that will use it, such as "Power BI dashboard". Whoever revokes it later can
   then tell what stops working.
2. **Choose what it can read** (its scopes; see below). Tick only what the tool needs.
3. **Choose when it expires:** 30, 90, 180 or 365 days.
4. **Copy the key** from the dialog. It is shown **once**: Uncava keeps only a fingerprint of it. If you lose
   it, revoke it and make another.

| Kind | Prefix | Who makes it | What it reads |
|---|---|---|---|
| Personal | `uncava_pat_` | Any staff member | Only the positions you can open in Uncava, checked on every request. It stops working if you leave the workspace or lose access. |
| Workspace | `uncava_svc_` | Admins only | Every position in the workspace. It keeps working when the person who made it leaves, and what it changes is attributed to its own service account. |

A key is the prefix followed by 49 letters and digits. Keep it out of source control, as you would a
password. Make one key per tool, so you can revoke one without breaking the others.

## 2. Call the API

Send the key on every request:

```bash
export UNCAVA_API_KEY=uncava_pat_...   # the key you copied
BASE=https://beta.uncava.com/api/v1/public

curl -s $BASE/me -H "Authorization: Bearer $UNCAVA_API_KEY"
```

`/me` needs no scope. It describes the key (its workspace, scopes and expiry), so call it first to check
the key works.

```bash
# Positions you can read, newest first
curl -s "$BASE/projects?size=25" -H "Authorization: Bearer $UNCAVA_API_KEY"

# One position
curl -s "$BASE/projects/$PROJECT_ID" -H "Authorization: Bearer $UNCAVA_API_KEY"

# Where it stands: companies by stage, executives by status, its dates
curl -s "$BASE/projects/$PROJECT_ID/summary" -H "Authorization: Bearer $UNCAVA_API_KEY"

# Its shortlisted companies, a page at a time
curl -s "$BASE/projects/$PROJECT_ID/companies?stage=shortlisted&page=0&size=100" \
  -H "Authorization: Bearer $UNCAVA_API_KEY"

# Its executives at one status, or at one company
curl -s "$BASE/projects/$PROJECT_ID/candidates?status=contacted" -H "Authorization: Bearer $UNCAVA_API_KEY"
curl -s "$BASE/projects/$PROJECT_ID/candidates?companyId=$COMPANY_ID" -H "Authorization: Bearer $UNCAVA_API_KEY"

# Its executives whose name, title or employer mentions "CFO", at shortlisted companies only
curl -s "$BASE/projects/$PROJECT_ID/candidates?q=CFO&stage=shortlisted" -H "Authorization: Bearer $UNCAVA_API_KEY"

# One executive, and one company with its executives
curl -s "$BASE/projects/$PROJECT_ID/candidates/$CANDIDATE_ID" -H "Authorization: Bearer $UNCAVA_API_KEY"
curl -s "$BASE/projects/$PROJECT_ID/companies/$COMPANY_ID" -H "Authorization: Bearer $UNCAVA_API_KEY"

# A whole stage in one call: every company with its executives nested
curl -s "$BASE/projects/$PROJECT_ID/universe?stage=inUniverse" -H "Authorization: Bearer $UNCAVA_API_KEY"
```

## Endpoints

| Route | Scope | Returns |
|---|---|---|
| `GET /me` | none | The calling key |
| `GET /projects?title=&page=&size=` | `projects:read` | Positions, paged; `title` filters by a case-insensitive substring |
| `GET /projects/{projectId}` | `projects:read` | One position |
| `GET /projects/{projectId}/summary` | `projects:read` | `{ position, companies: { inUniverse, shortlisted, declined }, executives: { <status>: n }, mappedCompanies, timeline }` |
| `GET /projects/{projectId}/brief` | `projects:read` (`compensation` needs `candidates.compensation:read`) | What the position is for: the role, its level, place, reporting line and responsibilities, the criteria and the competencies executives are assessed on. The position's team only, never a client seat |
| `GET /projects/{projectId}/exclusions` | `companies:read` | The companies to leave out: `{ offLimits, declined, declinedTotal }`, the declined in name order and at most 500. For more, page the companies route at stage `declined` and keep the rows whose own `stage` is `declined`. The position's team only, never a client seat |
| `GET /projects/{projectId}/companies?stage=&page=&size=` | `companies:read` | One stage's companies, paged |
| `GET /projects/{projectId}/companies/{companyId}?page=&size=` | `companies:read` (executives need `candidates:read`) | `{ company, executives }`, the executives paged and `null` without `candidates:read` |
| `GET /projects/{projectId}/candidates?status=&companyId=&q=&stage=&page=&size=` | `candidates:read` | Executives, paged, first mapped first |
| `GET /projects/{projectId}/candidates/{candidateId}` | `candidates:read` | One executive |
| `GET /projects/{projectId}/universe?stage=` | `companies:read` **and** `candidates:read` | The whole stage: `{ stage, companies: [{ company, executives }], unassigned }` |
| `GET /projects/{projectId}/links?action=&candidateId=&companyId=` | `projects:read` | `{ action, label, url }`: the screen in Uncava for what the API does not do ([Links into Uncava](#links-into-uncava)) |

- `stage` is `inUniverse` (the default), `shortlisted` or `declined`.
- `status` is `identified`, `contacted`, `engaged`, `interested`, `notInterested`, `offLimits` or `outOfScope`.
- An executive's `companyId` is the `id` of a company from the companies route, or null when their employer is not in
  the position's universe.
- Every executive holds a stage of their own: their company's when mapped, then wherever they were moved on their own.
  A stage lists its own companies, and a company of another stage that has an executive listed here, under that
  executive alone.
- In the universe read, executives of the stage whose employer is not in the universe come back in `unassigned`.
- On the candidates route, `q` matches a name, a title or an employer, ignoring case. `stage` keeps the executives
  listed at that stage.
- The summary's `executives` names every status, zero included, and `mappedCompanies` counts the universe and
  shortlisted companies with at least one executive mapped.
- A company or executive id from another position answers `404 NOT_FOUND`, as an unknown position does.

## Scopes

| Scope | Allows |
|---|---|
| `projects:read` | Positions: title, brief, client, stage, type, dates and counts |
| `companies:read` | Each position's companies, and those to leave out |
| `candidates:read` | Each position's executives: profile, company and status |
| `candidates.contacts:read` | Fills an executive's `contacts` (emails and phones). Personal data |
| `candidates.compensation:read` | Fills an executive's `compensation` (the package, personal data), and a brief's (the pay the position offers) |
| `candidates.demographics:read` | Fills an executive's `localNational`, `nationality` (citizenship, an ISO 3166-1 alpha-2 code) and `gender`, as the team recorded them. Personal data; nationality can reveal ethnic origin (#922, #1468) |
| `projects:write` | Opens positions and sets their target date. Brings `projects:read` |
| `candidates:write` | Changes an executive's status and stage, and removes them from a position. Brings `candidates:read` |
| `companies:write` | Adds market companies to a position and changes a company's stage. Brings `companies:read` |
| `tasks:read` | The tasks on a position's executives: title, kind, due time, status, assignee. Never the note one came from |
| `tasks:write` | Plans tasks, changes or cancels them, and marks them done or open. Brings `tasks:read` |
| `documents:read` | The documents on a position's executives and their files: CVs, so personal data, never implied by `candidates:read` |
| `documents:write` | Files documents on executives. Brings `documents:read` |
| `notes:read` | The notes the team keeps on a position's companies and executives. Personal data, never implied by another scope; read beside `companies:read` or `candidates:read` |
| `notes:write` | Adds, rewrites and pins notes on companies and executives. Brings `notes:read` |
| `people:read` | The workspace's tags for its talent pool |
| `people:write` | Tags and untags the talent pool's people, gives them an owner, marks them do not contact, and (with `candidates:write`) puts them on a position. Brings `people:read` |
| `meetings:read` | An executive's meetings on the team's calendars, and the free times on your own calendar |
| `meetings:write` | Books, moves and cancels calls from your own connected calendar; the executive receives the invite. Brings `meetings:read` |

- **Personal data:** without its scope, `contacts`, `compensation`, `localNational`, `gender` or `nationality` is `null`. It is never left out of the
  response, so a client can tell "not allowed" from "a field that does not exist".
- **AI guesses:** an executive's `seniority` and `yearsExperience` are `null` while they are only a model's guess
  that nobody has confirmed; no model writes background, and a gender or nationality still flagged as one is `null`.
- **Notes only under `notes:read`.** Until November 2026 no key could read a note. A note now leaves only for a key
  that holds `notes:read`, which nobody is given by another scope; a key made before keeps sending none.
- **Never sent:** AI assessments, who added a row, custom columns, a brief's internal notes, and the names in its org
  chart (its seats are sent by title alone).

## Changing data

A key can change where an executive or a company stands on a position, as the screens do. Three things must all
say yes:

1. **The key holds the write scope.** `candidates:write` or `companies:write`. Ticking a write gives the key its read
   too.
2. **The workspace allows it.** An admin turns on changes through API keys, apart from changes through AI apps
   (`PUT /api/v1/workspace/external-writes`, `{"publicApi": true, "mcp": false}`). Both are off until then.
3. **Whoever the key acts as could make the change.** A personal key acts as its owner, who must be able to work the
   position, re-checked on every request, exactly as the screens check it. A workspace key acts as its own **service
   account**, named after the key ("ATS sync (workspace key)"), and may change any position in the workspace.

**Acting for a member.** A workspace key that syncs a change someone made elsewhere can name them with
`Uncava-On-Behalf-Of: <their user id>`. The change is then theirs in the executive's history, and it is checked
against their own access to the position, so the header can only narrow what the key may do. It must name an active
staff member, and a personal key may not send it (`400 API_KEY_ON_BEHALF_OF_INVALID`). It applies to writes; reads
ignore it.

**A position's own columns are written, never read.** A key the position does not define is
`400 VALIDATION_FAILED` rather than dropped, and so is a value its column's type refuses. The reads still send no
custom column values.

**The talent pool is the workspace's.** Its tags need someone who may manage the pool, so a workspace key names the
member it acts for with `Uncava-On-Behalf-Of`, reading the tags included.

**A call is booked from a person's calendar.** The meetings routes use the connected mailbox of whoever the key acts
as, so a workspace key names the member with `Uncava-On-Behalf-Of` to find free times or book, move or cancel a call;
listing an executive's meetings needs no one. A booked call sends the executive an invite at once, as Book a call does:
the time must be free on that calendar, the address on file for the executive, and nobody marked do not contact. Only
the person whose calendar holds a call booked in Uncava may move or cancel it (`403 MEETING_NOT_YOURS`). After
`502 MEETING_BOOK_UNCONFIRMED` the invite may have gone: list the meetings before booking again.

**A note is a person's words.** A workspace key reads notes, but adds one only as the member it names with
`Uncava-On-Behalf-Of` (`400 API_KEY_ON_BEHALF_OF_REQUIRED` without). A mention written as the composer writes it,
`@[Name](user:<id>)`, tells that teammate, as on screen. A logged email is the mailbox's to file, so `kind: "email"`
is refused.

| Route | Scope | Does |
|---|---|---|
| `POST /projects` | `projects:write` | `{ "title", "clientId"? \| "newClientName"?, "type"?, "targetDate"? }`: opens a position; its opener leads it. A workspace key names the member who will, with `Uncava-On-Behalf-Of`. Send `Idempotency-Key` |
| `PUT /projects/{projectId}/target-date` | `projects:write` | `{ "targetDate" }`, or null to clear it, by someone who may edit the position |
| `POST /projects/{projectId}/candidates` | `candidates:write` | `{ "fullName", "title"?, "companyId"?, "status"?, "linkedinUrl"?, "country"?, "city"? }`: adds an executive as the Add form does. Send `Idempotency-Key` |
| `PUT /projects/{projectId}/candidates/{candidateId}/status` | `candidates:write` | `{ "status", "reasonId"?, "note"? }`: the executive's new status, with a reason and note where that status asks for them |
| `PUT /projects/{projectId}/candidates/{candidateId}/stage` | `candidates:write` | `{ "stage" }`: moves this executive alone to `inUniverse`, `shortlisted` or `declined` |
| `DELETE /projects/{projectId}/candidates/{candidateId}` | `candidates:write` | Removes the position's research on the person. Needs `If-Match` |
| `GET /projects/{projectId}/market/companies?q=&limit=` | `companies:read` | The market's companies whose name matches, best first, each with the `positionStage` this position holds it at, or null |
| `POST /projects/{projectId}/companies` | `companies:write` | `{ "apolloAccountIds": [...], "stage"? }`: files up to 100 market companies at one stage, as Strategy does. Already held, gone from the market or off-limits: skipped and counted. Send `Idempotency-Key` |
| `GET /projects/{projectId}/candidates/{candidateId}/tasks` | `tasks:read` | The executive's tasks: open ones soonest due first, then the latest done |
| `POST /projects/{projectId}/candidates/{candidateId}/tasks` | `tasks:write` | `{ "title", "kind", "assigneeUserId", "dueAt", "detail"? }`: plans a task for someone on the position's team. Send `Idempotency-Key` |
| `PUT /projects/{projectId}/tasks/{taskId}/status` | `tasks:write` | `{ "status": "done" \| "open" }`, by the task's own people or whoever manages the team. A workspace key sends `Uncava-On-Behalf-Of` |
| `PUT /projects/{projectId}/tasks/{taskId}` | `tasks:write` | `{ "title"?, "kind"?, "assigneeUserId"?, "dueAt"?, "detail"? }`: changes each field sent and keeps the rest; an empty `detail` clears it, and at least one field is required. A done or cancelled task is refused (`409 TASK_CLOSED`); mark a done one open first. The same people, and the same header |
| `DELETE /projects/{projectId}/tasks/{taskId}` | `tasks:write` | Cancels the task; it stays in the executive's history and leaves the list. Twice changes nothing. The same people, and the same header |
| `GET /projects/{projectId}/candidates/{candidateId}/documents` | `documents:read` | The executive's documents, each with its files |
| `GET /projects/{projectId}/candidates/{candidateId}/documents/{documentId}/versions/{versionId}/content` | `documents:read` | One file, always as an attachment; each download is audited |
| `POST /projects/{projectId}/candidates/{candidateId}/documents` | `documents:write` | Multipart `file` (and `category`?), under the drawer's size and type rules; a file named like one already filed becomes its next version. Send `Idempotency-Key` |
| `PUT /projects/{projectId}/companies/{companyId}/stage` | `companies:write` | `{ "stage" }`: moves the company, with its executives still at its old stage |
| `GET /projects/{projectId}/companies/{companyId}/notes` | `notes:read` and `companies:read` | The company's notes, pinned first, then newest first |
| `POST /projects/{projectId}/companies/{companyId}/notes` | `notes:write` | `{ "body", "kind"? }`: adds a note; `kind` is `general` (the default), `call`, `meeting`, `linkedin` or `whatsapp`. Send `Idempotency-Key` |
| `PUT /projects/{projectId}/companies/{companyId}/notes/{noteId}` | `notes:write` | `{ "body", "kind"? }`: replaces the note's text, as plain text; the kind is kept unless named. Its author, or whoever may change anyone's notes |
| `PUT /projects/{projectId}/companies/{companyId}/notes/{noteId}/pin` | `notes:write` | `{ "pinned": true \| false }` |
| `GET /projects/{projectId}/candidates/{candidateId}/notes` | `notes:read` and `candidates:read` | The executive's notes about this position and about them on every position |
| `PUT /projects/{projectId}/candidates/{candidateId}/notes/{noteId}` | `notes:write` | The same as a company note's; when it happened and the meeting it records are kept |
| `PUT /projects/{projectId}/candidates/{candidateId}/notes/{noteId}/pin` | `notes:write` | `{ "pinned": true \| false }` |
| `GET /projects/{projectId}/columns` | `projects:read` | The position's own columns: each one's `key`, `label`, `target` (`company` or `candidate`) and `type` |
| `PUT /projects/{projectId}/candidates/{candidateId}/fields` | `candidates:write` | `{ "values": { "<key>": "<value>" } }`: sets the named columns, keeps every other, and clears one sent empty or null. Answers the keys set and cleared, never the values |
| `PUT /projects/{projectId}/companies/{companyId}/fields` | `companies:write` | The same, for a company |
| `GET /people/tags` | `people:read` | The workspace's tags, retired ones marked |
| `PUT /people/{personId}/tags/{tagId}` | `people:write` | Tags a person, an executive's `personId`; twice leaves one tag |
| `DELETE /people/{personId}/tags/{tagId}` | `people:write` | Takes the tag off |
| `PUT /people/{personId}/owner` | `people:write` | `{ "ownerUserId" }`: a staff member, or `null` for nobody. Answers the person's owner, mark and tags |
| `PUT /people/{personId}/do-not-contact` | `people:write` | `{ "reason"? }`: marks them do not contact on every position. Where the workspace has data protection on, it records their objection, as the screen does, and `reason` is the fixed one. The API never clears the mark: clearing it reopens contact, so it is done on screen |
| `POST /projects/{projectId}/candidates/from-people` | `people:write` and `candidates:write` | `{ "personIds": [...] }`: puts up to 100 talent-pool people on the position, as the Candidates page does. Answers how many were `added`, `alreadyIn`, `suppressed` and `restricted`; again adds nobody. Needs both the pool and the position's work, so a workspace key sends `Uncava-On-Behalf-Of` |
| `POST /projects/{projectId}/candidates/{candidateId}/notes` | `notes:write` | `{ "body", "kind"?, "forAllPositions"? }`: adds a note about this position, or about them on every position. Send `Idempotency-Key` |
| `GET /projects/{projectId}/candidates/{candidateId}/meetings` | `meetings:read` | The executive's meetings: `upcoming` soonest first, then the latest 20 `past`; never the attendees' addresses |
| `GET /projects/{projectId}/candidates/{candidateId}/meetings/slots?from=&days=` | `meetings:read` | The `free` stretches inside your working hours on your own calendar, over 1 to 7 days (7 by default). A workspace key sends `Uncava-On-Behalf-Of` |
| `POST /projects/{projectId}/candidates/{candidateId}/meetings` | `meetings:write` | `{ "startsAt", "minutes", "video", "title", "inviteAddress"? }`: books the call from your own calendar, as Book a call does. `video` is `google_meet`, `microsoft_teams`, `zoom` or `none`; the invite goes to `inviteAddress`, which must be on file, or the first address on file. Send `Idempotency-Key`. A workspace key sends `Uncava-On-Behalf-Of` |
| `PUT /projects/{projectId}/candidates/{candidateId}/meetings/{meetingId}` | `meetings:write` | `{ "startsAt", "minutes" }`: moves a call booked in Uncava on your own calendar |
| `DELETE /projects/{projectId}/candidates/{candidateId}/meetings/{meetingId}` | `meetings:write` | Cancels a call booked in Uncava on your own calendar; the executive is told |

```bash
# Mark an executive contacted
curl -s -X PUT "$BASE/projects/$PROJECT_ID/candidates/$CANDIDATE_ID/status" \
  -H "Authorization: Bearer $UNCAVA_API_KEY" -H "Content-Type: application/json" \
  -d '{"status":"contacted"}'

# Remove one, naming the version you read
ETAG=$(curl -sI "$BASE/projects/$PROJECT_ID/candidates/$CANDIDATE_ID" -H "Authorization: Bearer $UNCAVA_API_KEY" \
  | awk -F': ' 'tolower($1)=="etag"{print $2}' | tr -d '\r')
curl -s -X DELETE "$BASE/projects/$PROJECT_ID/candidates/$CANDIDATE_ID" \
  -H "Authorization: Bearer $UNCAVA_API_KEY" -H "If-Match: $ETAG"
```

- **A write answers the record as it now stands.** An executive's answer, and every read of one, carries an `ETag`:
  their version on the position.
- **A removal names the version it read.** Without `If-Match` it is `428 PRECONDITION_REQUIRED`. With a version the
  executive has moved past, or a weak or wildcard tag, it is `412 PRECONDITION_FAILED`: read them again and decide
  again.
- **A body takes its fields and no others.** A field the route does not take is `400 VALIDATION_FAILED`, never
  silently ignored.
- **A `PUT` can be retried.** Sending the same status or stage twice leaves the same result.
- **An add can be retried safely with `Idempotency-Key`.** Send a key you make (1 to 255 printable characters, such
  as a UUID) with each add, and the same key again if you retry it.
  - The same key and body within 24 hours answer the first add's result, its `201` included, with
    `Idempotent-Replayed: true`. Nobody is added twice.
  - The same key with a different body is `422 IDEMPOTENCY_KEY_REUSED`.
  - A retry while the first is still running is `409 IDEMPOTENCY_IN_PROGRESS`.
  - An add that failed gives its key back, so the corrected retry runs.
  - Keys belong to the key that sent them.
- **An add keeps the Add form's rules.** Someone already on the position is `409 CANDIDATE_ALREADY_MAPPED`, a
  `companyId` from another position is `404 NOT_FOUND`, and a person the workspace must not contact is refused.
  Contacts and the package are added on screen; a note through its own route, under `notes:write`.
- **Every change is audited** with the key that made it, and lands in the executive's history as a change by the
  key's owner, the workspace key's service account, or the member it acted for.

## Links into Uncava

Some things the API does not do: sending an email, finding an email or phone, enrolling executives in
a sequence, and an import that enriches profiles. For each, `GET /projects/{projectId}/links` answers the address of the
screen where a person does it, so an integration or an agent can hand the person straight to it.

```bash
curl "https://beta.uncava.com/api/v1/public/projects/$POSITION/links?action=send_email&candidateId=$EXECUTIVE" \
  -H "Authorization: Bearer $UNCAVA_KEY"
# {"action":"send_email","label":"Email the executive from Uncava",
#  "url":"https://beta.uncava.com/projects/…/pipeline?candidate=…&section=outreach"}
```

| `action` | Names | Opens |
|---|---|---|
| `open_position` | | The position |
| `open_executive` | `candidateId` | The executive's drawer |
| `open_company` | `companyId` | The company, at its stage |
| `send_email` | `candidateId` | The executive's Outreach, to write and send from |
| `book_meeting` | `candidateId` | The executive's meetings, to book a call |
| `find_contact` | `candidateId` | The executive's contact details, to look up an email or phone |
| `remove_executive` | `candidateId` | The executive's drawer, which removes them |
| `enrol_in_sequence` | | The position's outreach sequences |
| `import_spreadsheet` | | The import, on the position's universe |

- **A link carries no token.** Whoever opens it signs in as themselves, and the screen's own permissions apply: a
  link opens nothing its reader could not open already.
- **Only for a record of the position.** An executive or company of another position is `404 NOT_FOUND`, an action
  missing the id it names is `400 VALIDATION_FAILED`, and so is an action not in the list.

## Paging

List routes take `page` (from 0) and `size` (default 25, at most 100). They answer:

```json
{ "data": [ ... ], "page": 0, "size": 25, "totalCount": 142 }
```

Read until `(page + 1) * size >= totalCount`. The universe route is not paged. If a stage holds more than
5,000 companies or 10,000 executives, the universe route refuses it with `400 PUBLIC_API_UNIVERSE_TOO_LARGE`
rather than cutting it short. Use the paged routes for a stage that large.

## Rate limits

Each key may make 60 requests a minute, and each IP address 300. Past either limit, the answer is
`429 RATE_LIMITED` with a `Retry-After` header in seconds: wait that long, then retry. The limits are counted
on each server separately, so the real ceiling is somewhat higher, but build to the stated one.
The per-IP budget counts every request, refused ones included, so callers behind one shared egress address
(a corporate NAT, a cloud function pool) share its 300.

## Errors

Every error is an [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457) problem document
(`application/problem+json`):

```json
{
  "type": "https://lightmove.app/errors/api-key-scope-missing",
  "title": "Forbidden",
  "status": 403,
  "detail": "This API key does not carry the scope this request needs",
  "instance": "/api/v1/public/projects/…/companies",
  "code": "API_KEY_SCOPE_MISSING",
  "requiredScope": "companies:read",
  "timestamp": "2026-10-05T12:00:00Z",
  "correlationId": "…"
}
```

Switch on `code`, never on `detail`. Quote `correlationId` when asking for support.

| Status | Code | When |
|---|---|---|
| 400 | `VALIDATION_FAILED` | A parameter is out of range or not one of its values |
| 400 | `PUBLIC_API_UNIVERSE_TOO_LARGE` | A universe too large for one call; page instead |
| 400 | `API_KEY_ON_BEHALF_OF_REQUIRED` | A workspace key opening a position or changing a task without `Uncava-On-Behalf-Of`: those are a person's to do |
| 400 | `API_KEY_ON_BEHALF_OF_INVALID` | `Uncava-On-Behalf-Of` from a personal key, or naming no active staff member |
| 401 | `API_KEY_INVALID` | The key is missing, malformed, unknown, revoked or expired, or its owner lost access |
| 403 | `API_KEY_SCOPE_MISSING` | The key lacks the scope the route needs (`requiredScope` names it) |
| 403 | `FORBIDDEN` | A personal key's owner is not on that position, or may not change it |
| 403 | `EXTERNAL_WRITES_DISABLED` | A write in a workspace whose admin has not allowed changes through API keys |
| 409 | `IDEMPOTENCY_IN_PROGRESS` | A request with this `Idempotency-Key` is still running |
| 422 | `IDEMPOTENCY_KEY_REUSED` | This `Idempotency-Key` was already used for a different request |
| 400 | `IDEMPOTENCY_KEY_INVALID` | An `Idempotency-Key` that is blank, over 255 characters or not printable |
| 412 | `PRECONDITION_FAILED` | `If-Match` names a version the record has moved past |
| 428 | `PRECONDITION_REQUIRED` | A removal sent without `If-Match` |

A personal key reads a position as its owner's seat: an owner seated only as the client reads no one hidden from the
client — staff's switch, a restriction, or a declined or withdrawn share (#1488). A workspace key reads as staff.
| 404 | `NOT_FOUND` | No such position in the key's workspace |
| 429 | `RATE_LIMITED` | Too many requests; wait for `Retry-After` |

## Generating a client

The OpenAPI document is complete enough to generate a client. For example:

```bash
npx @openapitools/openapi-generator-cli generate \
  -i https://beta.uncava.com/api/v1/public/openapi.json -g typescript-fetch -o uncava-client
```

## For Uncava maintainers

- **The contract is a snapshot.** `PublicApiContractTest` regenerates the spec and fails on any difference from
  `docs/public-api/openapi.json`. After a deliberate change, run
  `UPDATE_OPENAPI_SNAPSHOT=true ./mvnw test -Dtest=PublicApiContractTest` in `apps/api` and commit the file with
  the change, so the PR shows what integrations will see. The variable fails the test where `CI` is set, so a
  pipeline can never rewrite the file it checks.
- **Kill switch:** the repository variable `PUBLIC_API_ENABLED=false` (`deploy.yml`) makes every public route
  answer 404, its docs included. Existing keys are kept and work again once it is turned back on.
- **Writes switch:** `PUBLIC_API_WRITES_ENABLED` (`deploy.yml`, default `false`) — off, every write route answers 404
  whatever a workspace allows. The test profile turns it on.
- **Capabilities are a snapshot too.** Every read and write is a `@Capability` method (`publicapi/capability`) behind
  `CapabilityGate` (`core/capability`), which checks the switch, the scope, the workspace's own switch and the owner's
  project action in that order. `CapabilityCatalogContractTest` diffs the catalog against
  `docs/public-api/capabilities.json`; after a deliberate change run
  `UPDATE_CAPABILITIES_SNAPSHOT=true ./mvnw test -Dtest=CapabilityCatalogContractTest`. The design and what comes next:
  `docs/architecture/api-mcp-write-access-plan.md`.
- **Limits:** set by `lightmove.public-api.*`: the default and maximum key lifetime, the per-user key ceiling,
  and the two per-minute budgets.
- **Secret scanning:** register a GitHub secret-scanning custom pattern for the key format, so a committed key
  is flagged. Use the pattern `uncava_(pat|svc)_[0-9A-Za-z]{49}`, under *Settings → Code security → Secret
  scanning → Custom patterns*.
