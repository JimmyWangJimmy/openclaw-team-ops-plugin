function renderList(items, formatter) {
  if (!items || items.length === 0) {
    return ["- None"];
  }
  return items.map(formatter);
}

export function renderDigestMarkdown(digest) {
  const lines = [
    `# ${digest.title}`,
    "",
    `Audience: ${digest.audience}`,
    `Participants: ${digest.participants.length > 0 ? digest.participants.join(", ") : "Unknown"}`,
    `Messages analyzed: ${digest.messageCount}`,
    ""
  ];

  lines.push("## Summary", "");
  lines.push(...renderList(digest.summary, (item) => `- ${item}`), "");

  lines.push("## Decisions", "");
  lines.push(...renderList(digest.decisions, (item) => `- ${item.summary}`), "");

  lines.push("## Action Items", "");
  lines.push(
    ...renderList(digest.actionItems, (item) => {
      const due = item.due ? ` (due ${item.due})` : "";
      return `- ${item.owner}: ${item.task}${due}`;
    }),
    ""
  );

  lines.push("## Risks", "");
  lines.push(...renderList(digest.risks, (item) => `- ${item.summary}`), "");

  lines.push("## Open Questions", "");
  lines.push(...renderList(digest.openQuestions, (item) => `- ${item.summary}`), "");

  if (digest.timeline && digest.timeline.length > 0) {
    lines.push("## Timeline", "");
    lines.push(
      ...renderList(digest.timeline, (item) => {
        const prefix = [item.timestamp, item.speaker].filter(Boolean).join(" ");
        return `- ${prefix}: ${item.note}`;
      }),
      ""
    );
  }

  lines.push("## Ready-To-Send Update", "", "```text", digest.statusUpdate, "```", "");
  lines.push("## Executive Brief", "", "```text", digest.execBrief, "```");

  return lines.join("\n");
}
