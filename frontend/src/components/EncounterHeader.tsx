// SPDX-FileCopyrightText: Copyright Orangebot, Inc. and Medplum contributors
// SPDX-License-Identifier: Apache-2.0
import { Avatar, Badge, Group, Stack, Text } from '@mantine/core';
import { IconCalendar, IconStethoscope } from '@tabler/icons-react';
import type { Encounter } from '@medplum/fhirtypes';
import type { JSX } from 'react';

function getStatusColor(status: string): string {
  switch (status) {
    case 'in-progress':
      return 'blue';
    case 'finished':
      return 'green';
    case 'cancelled':
      return 'red';
    case 'planned':
      return 'yellow';
    case 'arrived':
      return 'cyan';
    case 'triaged':
      return 'teal';
    default:
      return 'gray';
  }
}

function getInitials(e: Encounter): string {
  const cls = e.class?.code ?? e.class?.display ?? 'EN';
  return cls.slice(0, 2).toUpperCase();
}

function formatDate(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function EncounterHeader({ encounter }: { encounter: Encounter }): JSX.Element {
  const status = encounter.status ?? 'unknown';
  const cls = encounter.class?.display ?? encounter.class?.code ?? 'Encounter';
  const typeCoding = encounter.type?.[0]?.coding?.[0];
  const type = typeCoding?.display ?? encounter.type?.[0]?.text ?? '—';

  return (
    <Group p="md" gap="md" wrap="nowrap" align="center">
      <Avatar color="teal" radius="xl" size={64}>
        {getInitials(encounter)}
      </Avatar>
      <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
        <Group gap="sm" wrap="wrap" align="center">
          <Text fw={600} size="xl" lineClamp={1}>
            {cls} Encounter
          </Text>
          <Badge color={getStatusColor(status)} variant="light" size="sm">
            {status}
          </Badge>
        </Group>
        <Group gap="md" wrap="wrap">
          <Group gap={4} wrap="nowrap">
            <IconStethoscope size={14} color="var(--mantine-color-dimmed)" />
            <Text size="sm" c="dimmed" lineClamp={1}>
              {type}
            </Text>
          </Group>
          <Group gap={4} wrap="nowrap">
            <IconCalendar size={14} color="var(--mantine-color-dimmed)" />
            <Text size="sm" c="dimmed">
              {formatDate(encounter.period?.start)}
              {encounter.period?.end ? ` → ${formatDate(encounter.period.end)}` : ''}
            </Text>
          </Group>
        </Group>
      </Stack>
    </Group>
  );
}