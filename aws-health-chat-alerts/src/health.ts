// src/health.ts
import type { EventBridgeEvent } from 'aws-lambda';

export interface HealthDetail {
  eventArn: string;
  service: string;
  eventTypeCode: string;
  eventTypeCategory: 'issue' | 'accountNotification' | 'scheduledChange' | 'investigation';
  eventScopeCode: 'ACCOUNT_SPECIFIC' | 'PUBLIC';
  communicationId: string;
  startTime: string;
  endTime?: string;
  statusCode: 'open' | 'closed' | 'upcoming';
  eventRegion: string;
  eventDescription: { language: string; latestDescription: string }[];
  affectedEntities?: { entityValue: string; status?: string }[];
  affectedAccount: string;
  actionability?: 'ACTION_REQUIRED' | 'ACTION_MAY_BE_REQUIRED' | 'INFORMATIONAL';
  page?: string;
  totalPages?: string;
}

export type HealthEvent = EventBridgeEvent<'AWS Health Event', HealthDetail>;

export type Priority = 'urgent' | 'plan' | 'info';

// Which messages deserve attention right away?
export function priorityOf(d: HealthDetail): Priority {
  if (d.eventTypeCategory === 'issue' && d.statusCode === 'open') return 'urgent';
  if (d.actionability === 'ACTION_REQUIRED' || d.eventTypeCategory === 'scheduledChange') return 'plan';
  return 'info';
}

// Account plus communication ID identifies a message, including its page
export function dedupeKey(e: HealthEvent): string {
  return `${e.detail.affectedAccount}#${e.detail.communicationId}`;
}

const ICON: Record<Priority, string> = { urgent: ':rotating_light:', plan: ':calendar:', info: ':information_source:' };
const LABEL: Record<Priority, string> = { urgent: 'Disruption', plan: 'Action planned', info: 'Info' };

export function toChatText(e: HealthEvent, maxEntities = 5): string {
  const d = e.detail;
  const p = priorityOf(d);
  const description = (d.eventDescription?.[0]?.latestDescription ?? '').trim();
  const shortDescription = description.length > 1200 ? `${description.slice(0, 1200)} …` : description;
  const entities = (d.affectedEntities ?? []).map((x) => x.entityValue);
  const lines = [
    `${ICON[p]} *${LABEL[p]}: ${d.service}* (${d.eventTypeCode})`,
    `Account ${d.affectedAccount} · Region ${d.eventRegion} · Status ${d.statusCode} · Start ${d.startTime}`,
  ];
  if (d.actionability) lines.push(`Actionability: ${d.actionability}`);
  if (entities.length > 0) {
    const shown = entities.slice(0, maxEntities).join(', ');
    const more = entities.length > maxEntities ? ` and ${entities.length - maxEntities} more` : '';
    lines.push(`Affected: ${shown}${more}`);
  }
  if (d.totalPages && d.totalPages !== '1') lines.push(`Page ${d.page} of ${d.totalPages}`);
  if (shortDescription) lines.push('', shortDescription);
  return lines.join('\n');
}
