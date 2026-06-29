// SPDX-FileCopyrightText: Copyright Orangebot, Inc. and Medplum contributors
// SPDX-License-Identifier: Apache-2.0
import { Avatar, Badge, Card, Group, Stack, Text } from '@mantine/core';
import { IconUser } from '@tabler/icons-react';
import type { Encounter, EncounterParticipant } from '@medplum/fhirtypes';
import { Document } from '@medplum/react';
import type { JSX } from 'react';
import { useEncounterContext } from '../contexts/EncounterContext';

function getInitials(display: string): string {
  const parts = display.split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase() || '?';
}

function getRole(p: EncounterParticipant): string {
  const coding = p.type?.[0]?.coding?.[0];
  return coding?.display ?? p.type?.[0]?.text ?? 'Participant';
}

function getDisplay(p: EncounterParticipant): string {
  return p.individual?.display ?? p.individual?.reference ?? 'Unknown participant';
}

function getPeriod(p: EncounterParticipant): string {
  if (!p.period?.start && !p.period?.end) return '';
  const fmt = (iso?: string): string => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
    } catch {
      return iso;
    }
  };
  return `${fmt(p.period?.start)} → ${fmt(p.period?.end)}`;
}

function ParticipantCard({ participant }: { participant: EncounterParticipant }): JSX.Element {
  const display = getDisplay(participant);
  const role = getRole(participant);
  const period = getPeriod(participant);

  return (
    <Card withBorder radius="md" padding="lg">
      <Group gap="md" wrap="nowrap" align="flex-start">
        <Avatar color="blue" radius="xl" size="lg">
          {getInitials(display)}
        </Avatar>
        <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
          <Group gap="sm" justify="space-between" wrap="wrap">
            <Text fw={600} size="md" lineClamp={1} title={display}>
              {display}
            </Text>
            <Badge variant="light" color="blue" size="sm">
              {role}
            </Badge>
          </Group>
          {participant.individual?.reference ? (
            <Text size="xs" c="dimmed" lineClamp={1}>
              {participant.individual.reference}
            </Text>
          ) : null}
          {period ? (
            <Text size="xs" c="dimmed">
              {period}
            </Text>
          ) : null}
        </Stack>
      </Group>
    </Card>
  );
}

export function EncounterParticipants(): JSX.Element {
  const { encounter } = useEncounterContext();
  
  if (!encounter) {
    return <></>;
  }

  const participants = encounter.participant ?? [];

  return (
    <Document>
      <Stack gap="md">
        {participants.length === 0 ? (
          <Card withBorder radius="md" padding="xl">
            <Group gap="xs" justify="center">
              <IconUser size={16} color="var(--mantine-color-dimmed)" />
              <Text size="sm" c="dimmed" fs="italic">
                No participants recorded
              </Text>
            </Group>
          </Card>
        ) : (
          participants.map((p, i) => <ParticipantCard key={i} participant={p} />)
        )}
      </Stack>
    </Document>
  );
}