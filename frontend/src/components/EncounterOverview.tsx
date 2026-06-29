// SPDX-FileCopyrightText: Copyright Orangebot, Inc. and Medplum contributors
// SPDX-License-Identifier: Apache-2.0
import { Card, Group, Stack, Text } from '@mantine/core';
import { IconCalendar, IconClipboardList, IconStethoscope, IconUser } from '@tabler/icons-react';
import { Document } from '@medplum/react';
import type { JSX } from 'react';
import { useEncounterContext } from '../contexts/EncounterContext';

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

function InfoRow({ icon, label, value }: { icon: JSX.Element; label: string; value?: string | null }): JSX.Element | null {
  if (!value) return null;
  return (
    <Group gap="sm" wrap="nowrap" align="flex-start">
      <Group gap={4} wrap="nowrap" w={140} style={{ flexShrink: 0 }}>
        {icon}
        <Text size="sm" c="dimmed">
          {label}
        </Text>
      </Group>
      <Text size="sm" style={{ wordBreak: 'break-word' }}>
        {value}
      </Text>
    </Group>
  );
}

export function EncounterOverview(): JSX.Element {
  const { encounter } = useEncounterContext();

  console.log("encounter from overview: ",encounter);

  if (!encounter) {
    return <></>;
  }

  const status = encounter.status ?? 'unknown';
  const cls = encounter.class?.display ?? encounter.class?.code ?? '—';
  const typeCoding = encounter.type?.[0]?.coding?.[0];
  const type = typeCoding?.display ?? encounter.type?.[0]?.text ?? null;
  const reason = encounter.reasonCode?.[0]?.text ?? encounter.reasonCode?.[0]?.coding?.[0]?.display ?? null;
  const subjectRef = encounter.subject?.reference;
  const subjectDisplay = encounter.subject?.display ?? subjectRef ?? null;

  return (
    <Document>
      <Stack gap="lg">
        <Card withBorder radius="md" padding="lg">
          <Text fw={600} size="md" mb="sm">
            Encounter Details
          </Text>
          <Stack gap="sm">
            <InfoRow icon={<IconClipboardList size={14} />} label="Status" value={status} />
            <InfoRow icon={<IconStethoscope size={14} />} label="Class" value={cls} />
            <InfoRow icon={<IconStethoscope size={14} />} label="Type" value={type} />
            <InfoRow icon={<IconUser size={14} />} label="Patient" value={subjectDisplay} />
            <InfoRow
              icon={<IconClipboardList size={14} />}
              label="Reason"
              value={reason}
            />
          </Stack>
        </Card>

        <Card withBorder radius="md" padding="lg">
          <Text fw={600} size="md" mb="sm">
            Period
          </Text>
          <Stack gap="sm">
            <InfoRow icon={<IconCalendar size={14} />} label="Start" value={formatDate(encounter.period?.start)} />
            <InfoRow icon={<IconCalendar size={14} />} label="End" value={formatDate(encounter.period?.end)} />
            {!encounter.period?.start && !encounter.period?.end ? (
              <Text size="sm" c="dimmed" fs="italic">
                No period recorded
              </Text>
            ) : null}
          </Stack>
        </Card>

        <Card withBorder radius="md" padding="lg">
          <Text fw={600} size="md" mb="sm">
            Identifiers
          </Text>
          {encounter.identifier && encounter.identifier.length > 0 ? (
            <Stack gap="sm">
              {encounter.identifier.map((id, i) => (
                <Group key={`id-${i}`} gap="sm" wrap="nowrap" align="flex-start">
                  <Group gap={4} wrap="nowrap" w={140} style={{ flexShrink: 0 }}>
                    <Text size="sm" c="dimmed">
                      {id.system?.split('/').pop()?.toUpperCase() ?? 'Identifier'}
                    </Text>
                  </Group>
                  <Text size="sm" style={{ wordBreak: 'break-word' }}>
                    {id.value ?? '—'}
                  </Text>
                </Group>
              ))}
            </Stack>
          ) : (
            <Text size="sm" c="dimmed" fs="italic">
              No identifiers on file
            </Text>
          )}
        </Card>
      </Stack>
    </Document>
  );
}