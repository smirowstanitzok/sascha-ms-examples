// src/channel-rules.ts
// Rules for channel names: pure functions, testable without Slack access

export interface ChannelInfo {
  name: string;
  purpose: string;
  numMembers: number;
  createdAt: Date;
}

export interface Finding {
  channel: string;
  rule: "prefix" | "purpose" | "members" | "length";
  message: string;
}

// Allowed prefixes from your channel convention
export const ALLOWED_PREFIXES = [
  "team",
  "proj",
  "help",
  "info",
  "alert",
  "inc",
  "ext",
  "social",
] as const;

// <prefix>-<topic> with an optional detail, lowercase letters, digits and hyphens only
const NAME_PATTERN = new RegExp(
  `^(${ALLOWED_PREFIXES.join("|")})-[a-z0-9]+(-[a-z0-9]+)*$`,
);

const MAX_NAME_LENGTH = 40; // your own team rule, Slack itself allows 80 characters

export function checkChannel(channel: ChannelInfo, now: Date): Finding[] {
  const findings: Finding[] = [];
  const ageInDays = (now.getTime() - channel.createdAt.getTime()) / 86_400_000;

  if (!NAME_PATTERN.test(channel.name)) {
    findings.push({
      channel: channel.name,
      rule: "prefix",
      message: `Name does not follow the pattern <prefix>-<topic> (allowed: ${ALLOWED_PREFIXES.join(", ")})`,
    });
  }

  if (channel.name.length > MAX_NAME_LENGTH) {
    findings.push({
      channel: channel.name,
      rule: "length",
      message: `Name is ${channel.name.length} characters long (team rule: at most ${MAX_NAME_LENGTH})`,
    });
  }

  if (channel.purpose.trim() === "") {
    findings.push({
      channel: channel.name,
      rule: "purpose",
      message: "No purpose set, so nobody knows what the channel is for",
    });
  }

  // Channels with at most one member after 30 days are usually abandoned
  if (channel.numMembers <= 1 && ageInDays > 30) {
    findings.push({
      channel: channel.name,
      rule: "members",
      message: `Only ${channel.numMembers} member(s) after ${Math.floor(ageInDays)} days, candidate for archiving`,
    });
  }

  return findings;
}
