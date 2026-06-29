// SPDX-FileCopyrightText: Copyright Orangebot, Inc. and Medplum contributors
// SPDX-License-Identifier: Apache-2.0
import { Card, Group, Stack, Text } from '@mantine/core';
import { IconMail, IconPhone, IconBuilding } from '@tabler/icons-react';
import { formatAddress } from '@medplum/core';
import type { Practitioner } from '@medplum/fhirtypes';
import { Document } from '@medplum/react';
import type { JSX } from 'react';
import { useParams } from 'react-router';
import { useResource } from '@medplum/react';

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

export function PractitionerOverview(): JSX.Element {
  const { id } = useParams();
  const practitioner = useResource<Practitioner>({ reference: `Practitioner/${id}` });

  if (!practitioner) {
    return <></>;
  }

  const emails = practitioner.telecom?.filter((t) => t.system === 'email') ?? [];
  const phones = practitioner.telecom?.filter((t) => t.system === 'phone' || t.system === 'sms') ?? [];
  const addresses = practitioner.address ?? [];
  const identifiers = practitioner.identifier ?? [];

  return (
    <Document>
      <Stack gap="lg">
        <Card withBorder radius="md" padding="lg">
          <Text fw={600} size="md" mb="sm">
            Contact Information
          </Text>
          <Stack gap="sm">
            {emails.map((e, i) => (
              <InfoRow key={`e-${i}`} icon={<IconMail size={14} />} label={`Email${emails.length > 1 ? ` ${i + 1}` : ''}`} value={e.value} />
            ))}
            {phones.map((p, i) => (
              <InfoRow key={`p-${i}`} icon={<IconPhone size={14} />} label={`Phone${phones.length > 1 ? ` ${i + 1}` : ''}`} value={p.value} />
            ))}
            {emails.length === 0 && phones.length === 0 ? (
              <Text size="sm" c="dimmed" fs="italic">
                No contact information on file
              </Text>
            ) : null}
          </Stack>
        </Card>

        {addresses.length > 0 ? (
          <Card withBorder radius="md" padding="lg">
            <Text fw={600} size="md" mb="sm">
              Addresses
            </Text>
            <Stack gap="sm">
              {addresses.map((a, i) => (
                <Group key={`a-${i}`} gap="sm" wrap="nowrap" align="flex-start">
                  <Group gap={4} wrap="nowrap" w={140} style={{ flexShrink: 0 }}>
                    <IconBuilding size={14} />
                    <Text size="sm" c="dimmed">
                      Address {addresses.length > 1 ? i + 1 : ''}
                    </Text>
                  </Group>
                  <Text size="sm">{formatAddress(a)}</Text>
                </Group>
              ))}
            </Stack>
          </Card>
        ) : null}

        <Card withBorder radius="md" padding="lg">
          <Text fw={600} size="md" mb="sm">
            Identifiers
          </Text>
          {identifiers.length === 0 ? (
            <Text size="sm" c="dimmed" fs="italic">
              No identifiers on file
            </Text>
          ) : (
            <Stack gap="sm">
              {identifiers.map((id, i) => (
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
          )}
        </Card>
      </Stack>
    </Document>
  );
}