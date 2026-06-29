// SPDX-FileCopyrightText: Copyright Orangebot, Inc. and Medplum contributors
// SPDX-License-Identifier: Apache-2.0
import {
  ActionIcon,
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  Center,
  Group,
  Loader,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { IconAlertCircle, IconMail, IconPhone, IconPlus, IconSearch, IconStethoscope } from '@tabler/icons-react';
import type { Practitioner } from '@medplum/fhirtypes';
import { useMedplum } from '@medplum/react';
import { useEffect, useMemo, useState } from 'react';
import type { JSX } from 'react';
import { useNavigate } from 'react-router';

interface BundleEntry {
  resource?: Practitioner;
}

interface Bundle {
  entry?: BundleEntry[];
}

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

function getEmail(p: Practitioner): string | undefined {
  return p.telecom?.find((t) => t.system === 'email')?.value;
}

function getPhone(p: Practitioner): string | undefined {
  return p.telecom?.find((t) => t.system === 'phone' || t.system === 'sms')?.value;
}

function getSpecialty(p: Practitioner): string | undefined {
  const qual = p.qualification?.[0];
  if (!qual?.code) return undefined;
  const coding = qual.code.coding?.[0];
  if (coding?.display) return coding.display;
  return qual.code.text;
}

function PractitionerCard({ practitioner, onClick }: { practitioner: Practitioner; onClick: () => void }): JSX.Element {
  const fullName = getFullName(practitioner);
  const initials = getInitials(practitioner);
  const npi = getNpi(practitioner);
  const email = getEmail(practitioner);
  const phone = getPhone(practitioner);
  const specialty = getSpecialty(practitioner);
  const isActive = practitioner.active ?? true;

  return (
    <Card
      withBorder
      radius="md"
      padding="lg"
      shadow="xs"
      style={{ cursor: 'pointer', height: '100%' }}
      onClick={onClick}
    >
      <Stack gap="sm" h="100%">
        <Group justify="space-between" align="flex-start" wrap="nowrap">
          <Group gap="sm" wrap="nowrap" style={{ minWidth: 0, flex: 1 }}>
            <Avatar color="blue" radius="xl" size="lg">
              {initials}
            </Avatar>
            <Stack gap={2} style={{ minWidth: 0 }}>
              <Text fw={600} size="md" lineClamp={1} title={fullName}>
                {fullName}
              </Text>
              {specialty ? (
                <Group gap={4} wrap="nowrap">
                  <IconStethoscope size={12} color="var(--mantine-color-dimmed)" />
                  <Text size="xs" c="dimmed" lineClamp={1}>
                    {specialty}
                  </Text>
                </Group>
              ) : null}
            </Stack>
          </Group>
          <Badge color={isActive ? 'green' : 'gray'} variant="light" size="sm">
            {isActive ? 'Active' : 'Inactive'}
          </Badge>
        </Group>

        <Stack gap={4}>
          {npi ? (
            <Text size="xs" c="dimmed">
              NPI: <Text span fw={500} c="dark">{npi}</Text>
            </Text>
          ) : null}
          {email ? (
            <Group gap={6} wrap="nowrap">
              <IconMail size={14} color="var(--mantine-color-dimmed)" style={{ flexShrink: 0 }} />
              <Text size="xs" c="dimmed" lineClamp={1} title={email}>
                {email}
              </Text>
            </Group>
          ) : null}
          {phone ? (
            <Group gap={6} wrap="nowrap">
              <IconPhone size={14} color="var(--mantine-color-dimmed)" style={{ flexShrink: 0 }} />
              <Text size="xs" c="dimmed" lineClamp={1}>
                {phone}
              </Text>
            </Group>
          ) : null}
          {!email && !phone && !npi ? (
            <Text size="xs" c="dimmed" fs="italic">
              No contact info
            </Text>
          ) : null}
        </Stack>
      </Stack>
    </Card>
  );
}

export function Practitioners(): JSX.Element {
  const medplum = useMedplum();
  const navigate = useNavigate();
  const [practitioners, setPractitioners] = useState<Practitioner[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const bundle = (await medplum.search('Practitioner')) as Bundle;
        if (cancelled) return;
        const list = bundle.entry?.map((e) => e.resource).filter((r): r is Practitioner => !!r) ?? [];
        setPractitioners(list);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load practitioners');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [medplum]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return practitioners;
    return practitioners.filter((p) => {
      const name = getFullName(p).toLowerCase();
      const npi = getNpi(p)?.toLowerCase() ?? '';
      const email = getEmail(p)?.toLowerCase() ?? '';
      return name.includes(q) || npi.includes(q) || email.includes(q);
    });
  }, [practitioners, search]);

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end" wrap="wrap">
        <Stack gap={4}>
          <Title order={2}>Practitioners</Title>
          <Text size="sm" c="dimmed">
            {loading ? 'Loading…' : `${filtered.length} of ${practitioners.length} practitioner${practitioners.length === 1 ? '' : 's'}`}
          </Text>
        </Stack>
        <Group gap="sm">
          <TextInput
            placeholder="Search by name, NPI, or email"
            leftSection={<IconSearch size={14} />}
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
            w={280}
            disabled={loading}
          />
        </Group>
      </Group>

      {error ? (
        <Alert icon={<IconAlertCircle size={16} />} color="red" title="Error">
          {error}
        </Alert>
      ) : null}

      {loading ? (
        <Center py="xl">
          <Loader />
        </Center>
      ) : filtered.length === 0 ? (
        <Paper withBorder p="xl" radius="md">
          <Center>
            <Stack align="center" gap="xs">
              <Text size="sm" c="dimmed">
                {search ? `No practitioners match "${search}"` : 'No practitioners found'}
              </Text>
              {search ? (
                <ActionIcon variant="subtle" onClick={() => setSearch('')} aria-label="Clear search">
                  <IconSearch size={14} />
                </ActionIcon>
              ) : null}
            </Stack>
          </Center>
        </Paper>
      ) : (
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3, xl: 4 }} spacing="md">
          {filtered.map((p) => (
            <PractitionerCard
              key={p.id}
              practitioner={p}
              onClick={() => p.id && navigate(`/practitioners/${p.id}`)}
            />
          ))}
        </SimpleGrid>
      )}
    </Stack>
  );
}
