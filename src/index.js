import fs from "node:fs/promises";
import { digestTranscript, resolveConfig } from "./digest.js";
import { renderDigestMarkdown } from "./markdown.js";

const DIGEST_PARAMETERS = {
  type: "object",
  additionalProperties: false,
  properties: {
    transcript: {
      type: "string",
      description: "Raw chat log, meeting notes, or multi-speaker transcript."
    },
    audience: {
      type: "string",
      enum: ["team", "exec", "pm"],
      description: "Who the digest should be optimized for."
    },
    max_items: {
      type: "integer",
      minimum: 3,
      maximum: 12,
      description: "Max items to keep in each major section."
    },
    include_timeline: {
      type: "boolean",
      description: "Whether to include a short important-events timeline."
    },
    output_format: {
      type: "string",
      enum: ["markdown", "json"],
      description: "Return a readable markdown digest or raw JSON."
    }
  },
  required: ["transcript"]
};

function asObject(value) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value;
  }
  return {};
}

function toolResponse(digest, outputFormat) {
  if (outputFormat === "json") {
    return {
      content: [{ type: "text", text: JSON.stringify(digest, null, 2) }],
      details: digest
    };
  }

  return {
    content: [{ type: "text", text: renderDigestMarkdown(digest) }],
    details: digest
  };
}

async function runDigestFromFile(filePath, options = {}) {
  const transcript = await fs.readFile(filePath, "utf8");
  return digestTranscript(
    {
      transcript,
      audience: options.audience,
      max_items: options.maxItems,
      include_timeline: options.includeTimeline
    },
    options.config
  );
}

const plugin = {
  id: "team-ops",
  name: "Team Ops",
  description: "Digest team chatter into decisions, action items, blockers, and brief-ready updates.",
  register(api) {
    const config = resolveConfig(api.pluginConfig);
    if (!config.enabled) {
      api.logger.info("[team-ops] Plugin disabled in config.");
      return;
    }

    api.registerTool(
      {
        name: "team_ops_digest",
        label: "Team Ops Digest",
        description: "Turn a transcript into a structured summary with decisions, actions, blockers, and a ready-to-send update.",
        parameters: DIGEST_PARAMETERS,
        async execute(_toolCallId, params) {
          const args = asObject(params);
          const digest = digestTranscript(args, config);
          const outputFormat = args.output_format === "json" ? "json" : "markdown";
          return toolResponse(digest, outputFormat);
        }
      },
      { optional: true }
    );

    api.registerCli(
      async ({ program, logger }) => {
        program
          .command("team-ops-digest")
          .description("Create a Team Ops digest from a transcript file.")
          .requiredOption("--file <path>", "Path to a text transcript file")
          .option("--audience <team|exec|pm>", "Digest audience", config.defaultAudience)
          .option("--max-items <number>", "Max section items", String(config.defaultMaxItems))
          .option("--no-timeline", "Skip the timeline section")
          .option("--json", "Emit JSON instead of markdown")
          .action(async (options) => {
            const digest = await runDigestFromFile(options.file, {
              audience: options.audience,
              maxItems: Number.parseInt(options.maxItems, 10),
              includeTimeline: options.timeline,
              config
            });
            const output = options.json ? JSON.stringify(digest, null, 2) : renderDigestMarkdown(digest);
            logger.info(output);
          });
      },
      { commands: ["team-ops-digest"] }
    );

    api.logger.info("[team-ops] Registered optional tool: team_ops_digest");
  }
};

export { digestTranscript, renderDigestMarkdown };
export default plugin;
