// SPDX-FileCopyrightText: Copyright Orangebot, Inc. and Medplum contributors
// SPDX-License-Identifier: Apache-2.0
import { Avatar, Badge, Group, Stack, Text } from '@mantine/core';
import { IconStethoscope } from '@tabler/icons-react';
import type { Practitioner } from '@medplum/fhirtypes';
import type { JSX } from 'react';

function getFullName(p: Practitioner): string {
  const name = p.name?.[0];
  if (!name) return 'Unknown Practitioner';
  const given = name.given?.join(' ') ?? '';
  const family = name.family ?? '';
  return [given, family].filter(Boolean).join(' ') || 'Unknown Practitioner';
}

function getInitials(p: Practitioner): string {
  const name = p.name?.[0];
  if (!name) return '?';
  const given = name.given?.[0]?.[0] ?? '';
  const family = name.family?.[0] ?? '';
  return (given + family).toUpperCase() || '?';
}

function getNpi(p: Practitioner): string | undefined {
  return p.identifier?.find((i) => i.system === 'http://hl7.org/fhir/sid/us-npi')?.value;
}

function getSpecialty(p: Practitioner): string | undefined {
  const qual = p.qualification?.[0];
  if (!qual?.code) return undefined;
  const coding = qual.code.coding?.[0];
  if (coding?.display) return coding.display;
  return qual.code.text;
}

export function PractitionerHeader({ practitioner }: { practitioner: Practitioner }): JSX.Element {
  const fullName = getFullName(practitioner);
  const initials = getInitials(practitioner);
  const npi = getNpi(practitioner);
  const specialty = getSpecialty(practitioner);
  const isActive = practitioner.active ?? true;

  return (
    <Group p="md" gap="md" wrap="nowrap" align="center">
      <Avatar color="blue" radius="xl" size={64}>
        {initials}
      </Avatar>
      <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
        <Group gap="sm" wrap="wrap" align="center">
          <Text fw={600} size="xl" lineClamp={1}>
            {fullName}
          </Text>
          <Badge color={isActive ? 'green' : 'gray'} variant="light" size="sm">
            {isActive ? 'Active' : 'Inactive'}
          </Badge>
        </Group>
        <Group gap="md" wrap="wrap">
          {specialty ? (
            <Group gap={4} wrap="nowrap">
              <IconStethoscope size={14} color="var(--mantine-color-dimmed)" />
              <Text size="sm" c="dimmed">
                {specialty}
              </Text>
            </Group>
          ) : null}
          {npi ? (
            <Text size="sm" c="dimmed">
              NPI: <Text span fw={500} c="dark">{npi}</Text>
            </Text>
          ) : null}
        </Group>
      </Stack>
    </Group>
  );
}