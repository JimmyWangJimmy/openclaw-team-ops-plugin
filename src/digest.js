const STOPWORDS = new Set([
  "a",
  "about",
  "after",
  "all",
  "also",
  "an",
  "and",
  "any",
  "are",
  "as",
  "at",
  "be",
  "been",
  "but",
  "by",
  "can",
  "could",
  "daily",
  "did",
  "do",
  "done",
  "eod",
  "eow",
  "exec",
  "for",
  "friday",
  "from",
  "get",
  "got",
  "had",
  "has",
  "have",
  "he",
  "her",
  "here",
  "him",
  "his",
  "how",
  "i",
  "if",
  "in",
  "into",
  "is",
  "it",
  "its",
  "just",
  "let",
  "lets",
  "monday",
  "me",
  "meeting",
  "more",
  "need",
  "not",
  "of",
  "on",
  "or",
  "our",
  "out",
  "please",
  "ship",
  "should",
  "so",
  "that",
  "thursday",
  "the",
  "their",
  "them",
  "there",
  "they",
  "this",
  "to",
  "too",
  "tomorrow",
  "today",
  "tuesday",
  "up",
  "us",
  "was",
  "we",
  "wednesday",
  "were",
  "what",
  "when",
  "where",
  "which",
  "who",
  "will",
  "with",
  "would",
  "you",
  "your"
]);

const DECISION_PATTERN = /\b(decided|decision|agreed|approved|ship(?:ping)?|go with|going with|lock(?:ed|ing)? in|final(?:ly)? use|we will use)\b/i;
const RISK_PATTERN = /\b(blocked|blocker|risk|issue|incident|failing|cannot|can't|stuck|waiting on|dependency|delay(?:ed)?|broken)\b/i;
const ACTION_PATTERN = /\b(todo|to do|follow up|follow-up|action item|next step|need(?:s)? to|please|can you|could you|i'll|i will|we should|assign|owner)\b/i;
const QUESTION_PATTERN = /\?|\b(question|unclear|need to know|who owns|when can|what is)\b/i;
const DUE_PATTERN = /\b(?:by|before|on)\s+([A-Za-z]{3,9}\s+\d{1,2}|\d{4}-\d{2}-\d{2}|today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|eod|eow)\b/i;
const EXPLICIT_OWNER_PATTERN = /(?:^|[\s,])@?([A-Z][A-Za-z0-9._-]{1,31})\s+(?:to|will|should|needs to|owns?)\s+/;
const REQUEST_OWNER_PATTERN = /\b(?:can|could|please)\s+@?([A-Z][A-Za-z0-9._-]{1,31})\b/i;

export function resolveConfig(rawConfig = {}) {
  const cfg = rawConfig && typeof rawConfig === "object" && !Array.isArray(rawConfig) ? rawConfig : {};
  return {
    enabled: typeof cfg.enabled === "boolean" ? cfg.enabled : true,
    defaultAudience: typeof cfg.defaultAudience === "string" ? cfg.defaultAudience : "team",
    defaultMaxItems: Number.isInteger(cfg.defaultMaxItems) ? cfg.defaultMaxItems : 6,
    defaultTimezone: typeof cfg.defaultTimezone === "string" ? cfg.defaultTimezone : "UTC"
  };
}

export function parseTranscript(transcript) {
  const lines = String(transcript || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const messages = [];

  for (const line of lines) {
    const parsed = parseLine(line);
    if (parsed) {
      messages.push(parsed);
    }
  }

  return messages;
}

function parseLine(line) {
  const patterns = [
    /^(?<timestamp>\[?\d{1,2}:\d{2}(?::\d{2})?\]?)\s+(?<speaker>[^:]+):\s+(?<text>.+)$/,
    /^(?<timestamp>\d{4}-\d{2}-\d{2}[ T]\d{1,2}:\d{2}(?::\d{2})?)\s+(?<speaker>[^:-]+)\s*[-:]\s*(?<text>.+)$/,
    /^(?:[-*]\s*)?(?<speaker>[A-Z][A-Za-z0-9._ -]{0,40}):\s+(?<text>.+)$/
  ];

  for (const pattern of patterns) {
    const match = line.match(pattern);
    if (match?.groups) {
      return {
        raw: line,
        timestamp: cleanToken(match.groups.timestamp || ""),
        speaker: cleanSpeaker(match.groups.speaker || "Unknown"),
        text: cleanToken(match.groups.text || "")
      };
    }
  }

  return {
    raw: line,
    timestamp: "",
    speaker: "Unknown",
    text: line
  };
}

function cleanToken(value) {
  return String(value || "").trim().replace(/^\[|\]$/g, "");
}

function cleanSpeaker(value) {
  return cleanToken(value).replace(/\s+/g, " ");
}

export function digestTranscript(input = {}, rawConfig = {}) {
  const config = resolveConfig(rawConfig);
  const transcript = String(input.transcript || "");
  const audience = normalizeAudience(input.audience || config.defaultAudience);
  const maxItems = clampInt(input.max_items, config.defaultMaxItems, 3, 12);
  const includeTimeline = input.include_timeline !== false;
  const messages = parseTranscript(transcript);
  const messageCount = messages.length;
  const participants = [...new Set(messages.map((message) => message.speaker).filter((speaker) => speaker && speaker !== "Unknown"))];
  const topics = extractTopics(messages);
  const actions = dedupeEntries(
    messages
      .filter((message) => ACTION_PATTERN.test(message.text))
      .map((message) => buildAction(message))
      .filter(Boolean),
    (item) => `${item.owner}|${item.task}`
  ).slice(0, maxItems);
  const decisions = dedupeEntries(
    messages
      .filter((message) => DECISION_PATTERN.test(message.text))
      .map((message) => buildSimpleEntry(message, "decision")),
    (item) => item.summary
  ).slice(0, maxItems);
  const risks = dedupeEntries(
    messages
      .filter((message) => RISK_PATTERN.test(message.text))
      .map((message) => buildSimpleEntry(message, "risk")),
    (item) => item.summary
  ).slice(0, maxItems);
  const openQuestions = dedupeEntries(
    messages
      .filter((message) => QUESTION_PATTERN.test(message.text))
      .map((message) => buildSimpleEntry(message, "question")),
    (item) => item.summary
  ).slice(0, maxItems);
  const timeline = includeTimeline ? buildTimeline(messages, maxItems) : [];
  const summary = buildSummary({
    audience,
    topics,
    actions,
    decisions,
    risks,
    openQuestions,
    messageCount,
    participants
  });
  const title = topics.length > 0 ? `Team Ops Digest: ${topics.slice(0, 3).join(", ")}` : "Team Ops Digest";

  return {
    title,
    audience,
    timezone: config.defaultTimezone,
    participants,
    messageCount,
    topics,
    summary,
    decisions,
    actionItems: actions,
    risks,
    openQuestions,
    timeline,
    statusUpdate: buildStatusUpdate(summary, actions, risks),
    execBrief: buildExecBrief(summary, decisions, risks)
  };
}

function normalizeAudience(audience) {
  return ["team", "exec", "pm"].includes(String(audience)) ? String(audience) : "team";
}

function clampInt(value, fallback, min, max) {
  const number = Number(value);
  if (Number.isInteger(number)) {
    return Math.max(min, Math.min(max, number));
  }
  return fallback;
}

function dedupeEntries(items, keyFn) {
  const seen = new Set();
  const result = [];
  for (const item of items) {
    const key = keyFn(item);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(item);
  }
  return result;
}

function buildSimpleEntry(message, type) {
  return {
    type,
    owner: message.speaker,
    timestamp: message.timestamp,
    summary: normalizeSentence(message.text),
    source: message.raw
  };
}

function buildAction(message) {
  const dueMatch = message.text.match(DUE_PATTERN);
  const explicitOwner = message.text.match(EXPLICIT_OWNER_PATTERN)?.[1];
  const requestOwner = message.text.match(REQUEST_OWNER_PATTERN)?.[1];
  const owner = explicitOwner || requestOwner || inferOwnerFromSpeaker(message);
  let task = normalizeSentence(message.text);

  if (explicitOwner) {
    task = task.replace(new RegExp(`^@?${escapeRegex(explicitOwner)}\\s+(?:to|will|should|needs to|owns?)\\s+`, "i"), "");
  } else if (requestOwner) {
    task = task.replace(new RegExp(`\\b(?:can|could|please)\\s+@?${escapeRegex(requestOwner)}\\b\\s*`, "i"), "");
  } else if (/^i(?:'ll| will)\b/i.test(task)) {
    task = task.replace(/^i(?:'ll| will)\s+/i, "");
  }

  task = task.replace(/^(todo|to do|action item|next step)\s*[:\-]?\s*/i, "");
  task = task.replace(/^yes,\s*/i, "");
  task = task.replace(/^i(?:'ll| will)\s+/i, "");

  return {
    owner,
    task: normalizeSentence(task),
    due: dueMatch ? dueMatch[1] : "",
    timestamp: message.timestamp,
    source: message.raw
  };
}

function inferOwnerFromSpeaker(message) {
  if (/^i(?:'ll| will)\b/i.test(message.text)) {
    return message.speaker;
  }
  return message.speaker || "Unassigned";
}

function buildTimeline(messages, maxItems) {
  const scored = messages
    .map((message) => ({
      ...message,
      score: scoreMessage(message)
    }))
    .filter((message) => message.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, maxItems)
    .sort((left, right) => {
      const leftIndex = messages.findIndex((message) => message.raw === left.raw);
      const rightIndex = messages.findIndex((message) => message.raw === right.raw);
      return leftIndex - rightIndex;
    });

  return scored.map((message) => ({
    timestamp: message.timestamp,
    speaker: message.speaker,
    note: normalizeSentence(message.text)
  }));
}

function scoreMessage(message) {
  let score = 0;
  if (DECISION_PATTERN.test(message.text)) {
    score += 3;
  }
  if (ACTION_PATTERN.test(message.text)) {
    score += 2;
  }
  if (RISK_PATTERN.test(message.text)) {
    score += 2;
  }
  if (QUESTION_PATTERN.test(message.text)) {
    score += 1;
  }
  return score;
}

function extractTopics(messages) {
  const counts = new Map();
  for (const message of messages) {
    const words = message.text
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, " ")
      .split(/\s+/)
      .filter((word) => word.length >= 4 && !STOPWORDS.has(word));
    for (const word of words) {
      counts.set(word, (counts.get(word) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .slice(0, 5)
    .map(([word]) => word);
}

function buildSummary({
  audience,
  topics,
  actions,
  decisions,
  risks,
  openQuestions,
  messageCount,
  participants
}) {
  const bullets = [];
  const participantNote = participants.length > 0 ? `${participants.length} people` : "the team";
  bullets.push(`Reviewed ${messageCount} messages from ${participantNote}${topics.length ? ` around ${topics.slice(0, 3).join(", ")}` : ""}.`);

  if (decisions.length > 0) {
    bullets.push(audience === "exec" ? `Decision momentum is clear: ${decisions[0].summary}` : `Top decision: ${decisions[0].summary}`);
  }
  if (risks.length > 0) {
    bullets.push(`Main blocker: ${risks[0].summary}`);
  }
  if (actions.length > 0) {
    const owners = [...new Set(actions.map((action) => action.owner).filter(Boolean))].slice(0, 3).join(", ");
    bullets.push(`Captured ${actions.length} follow-ups${owners ? ` owned by ${owners}` : ""}.`);
  }
  if (openQuestions.length > 0 && bullets.length < 4) {
    bullets.push(`Open question to resolve next: ${openQuestions[0].summary}`);
  }

  return bullets.slice(0, 4);
}

function buildStatusUpdate(summary, actions, risks) {
  const lines = ["Status update", "", ...summary.map((item) => `- ${item}`)];
  if (actions.length > 0) {
    lines.push("", "Action owners");
    for (const action of actions.slice(0, 5)) {
      lines.push(`- ${action.owner}: ${action.task}${action.due ? ` (due ${action.due})` : ""}`);
    }
  }
  if (risks.length > 0) {
    lines.push("", `Watchout: ${risks[0].summary}`);
  }
  return lines.join("\n");
}

function buildExecBrief(summary, decisions, risks) {
  const lines = [
    "Executive brief",
    "",
    ...summary.slice(0, 3).map((item) => `- ${item}`)
  ];
  if (decisions.length > 0) {
    lines.push(`- Locked decision: ${decisions[0].summary}`);
  }
  if (risks.length > 0) {
    lines.push(`- Escalation point: ${risks[0].summary}`);
  }
  return lines.join("\n");
}

function normalizeSentence(value) {
  const trimmed = String(value || "").trim().replace(/\s+/g, " ");
  if (!trimmed) {
    return "";
  }
  const normalized = trimmed.replace(/^[*-]\s*/, "");
  return normalized.endsWith(".") || normalized.endsWith("?") || normalized.endsWith("!") ? normalized : `${normalized}.`;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
