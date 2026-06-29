// SPDX-FileCopyrightText: Copyright Orangebot, Inc. and Medplum contributors
// SPDX-License-Identifier: Apache-2.0
import { Badge, Card, Group, Stack, Text } from '@mantine/core';
import { IconStethoscope, IconSchool } from '@tabler/icons-react';
import type { Practitioner, PractitionerQualification } from '@medplum/fhirtypes';
import { Document } from '@medplum/react';
import type { JSX } from 'react';
import { useParams } from 'react-router';
import { useResource } from '@medplum/react';

function formatDate(iso?: string): string | undefined {
  if (!iso) return undefined;
  try {
    return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return iso;
  }
}

function QualificationCard({ qualification }: { qualification: PractitionerQualification }): JSX.Element {
  const coding = qualification.code?.coding?.[0];
  const display = coding?.display ?? qualification.code?.text ?? 'Unspecified qualification';
  const issuer = qualification.issuer?.display;
  const periodStart = formatDate(qualification.period?.start);
  const periodEnd = formatDate(qualification.period?.end);

  return (
    <Card withBorder radius="md" padding="lg">
      <Group justify="space-between" align="flex-start" wrap="nowrap" mb="xs">
        <Group gap="sm" wrap="nowrap">
          <IconStethoscope size={20} color="var(--mantine-color-blue-6)" />
          <Text fw={600} size="md">
            {display}
          </Text>
        </Group>
        {qualification.code?.coding?.[0]?.code ? (
          <Badge variant="light" color="blue" size="sm">
            {qualification.code.coding[0].code}
          </Badge>
        ) : null}
      </Group>
      <Stack gap={6}>
        {issuer ? (
          <Group gap={6} wrap="nowrap">
            <IconSchool size={14} color="var(--mantine-color-dimmed)" />
            <Text size="sm" c="dimmed">
              {issuer}
            </Text>
          </Group>
        ) : null}
        {periodStart || periodEnd ? (
          <Text size="xs" c="dimmed">
            {periodStart ?? '—'} → {periodEnd ?? 'Present'}
          </Text>
        ) : null}
        {!issuer && !periodStart && !periodEnd ? (
          <Text size="sm" c="dimmed" fs="italic">
            No additional details
          </Text>
        ) : null}
      </Stack>
    </Card>
  );
}

export function PractitionerQualifications(): JSX.Element {
  const { id } = useParams();
  const practitioner = useResource<Practitioner>({ reference: `Practitioner/${id}` });

  if (!practitioner) {
    return <></>;
  }

  const qualifications = practitioner.qualification ?? [];

  return (
    <Document>
      <Stack gap="md">
        {qualifications.length === 0 ? (
          <Card withBorder radius="md" padding="xl">
            <Text size="sm" c="dimmed" ta="center" fs="italic">
              No qualifications recorded
            </Text>
          </Card>
        ) : (
          qualifications.map((q, i) => <QualificationCard key={i} qualification={q} />)
        )}
      </Stack>
    </Document>
  );
}