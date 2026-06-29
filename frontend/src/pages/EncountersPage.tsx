// SPDX-FileCopyrightText: Copyright Orangebot, Inc. and Medplum contributors
// SPDX-License-Identifier: Apache-2.0
import {
  Alert,
  Badge,
  Button,
  Center,
  Group,
  Loader,
  Paper,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { IconAlertCircle, IconRefresh, IconStethoscope } from '@tabler/icons-react';
import type { Encounter } from '@medplum/fhirtypes';
import { Document, useMedplum, useMedplumNavigate } from '@medplum/react';
import { useCallback, useEffect, useState, type JSX } from 'react';
import { useNavigate } from 'react-router';

interface BundleEntry {
  resource?: Encounter;
}

interface Bundle {
  entry?: BundleEntry[];
  total?: number;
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

function getClass(e: Encounter): string {
  return e.class?.display ?? e.class?.code ?? '—';
}

function getType(e: Encounter): string {
  const coding = e.type?.[0]?.coding?.[0];
  return coding?.display ?? e.type?.[0]?.text ?? '—';
}

function getStatus(e: Encounter): string {
  return e.status ?? 'unknown';
}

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

export function EncountersPage(): JSX.Element {
  const medplum = useMedplum();
  const navigate = useNavigate();
  const [encounters, setEncounters] = useState<Encounter[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasFetched, setHasFetched] = useState(false);

  const fetchEncounters = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const bundle = (await medplum.search('Encounter')) as Bundle;
      const list = bundle.entry?.map((e) => e.resource).filter((r): r is Encounter => !!r) ?? [];
      setEncounters(list);
      setHasFetched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load encounters');
    } finally {
      setLoading(false);
    }
  }, [medplum]);

  useEffect(() => {
    void fetchEncounters();
  }, [fetchEncounters]);

  return (
    <Document>
      <Stack gap="lg">
        <Group justify="space-between" align="flex-end" wrap="wrap">
          <Stack gap={4}>
            <Group gap="xs" align="center">
              <IconStethoscope size={20} color="var(--mantine-color-blue-6)" />
              <Title order={2}>Encounters</Title>
            </Group>
            <Text size="sm" c="dimmed">
              {loading
                ? 'Loading encounters…'
                : hasFetched
                  ? `${encounters.length} encounter${encounters.length === 1 ? '' : 's'}`
                  : 'Patient visits and clinical encounters'}
            </Text>
          </Stack>
          <Button leftSection={<IconRefresh size={16} />} onClick={fetchEncounters} loading={loading} variant="light">
            Refresh
          </Button>
        </Group>

        {error ? (
          <Alert icon={<IconAlertCircle size={16} />} color="red" title="Error">
            {error}
          </Alert>
        ) : null}

        {loading && encounters.length === 0 ? (
          <Paper withBorder p="xl" radius="md">
            <Center>
              <Loader />
            </Center>
          </Paper>
        ) : !loading && encounters.length === 0 && hasFetched ? (
          <Paper withBorder p="xl" radius="md">
            <Center>
              <Stack align="center" gap="xs">
                <Text size="sm" c="dimmed" fs="italic">
                  No encounters found
                </Text>
                <Button size="xs" variant="subtle" onClick={fetchEncounters}>
                  Retry
                </Button>
              </Stack>
            </Center>
          </Paper>
        ) : encounters.length > 0 ? (
          <Paper withBorder radius="md" style={{ overflow: 'hidden' }}>
            <Table striped highlightOnHover withTableBorder={false} verticalSpacing="sm">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Status</Table.Th>
                  <Table.Th>Date</Table.Th>
                  <Table.Th>Class</Table.Th>
                  <Table.Th>Type</Table.Th>
                  <Table.Th>Reason</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {encounters.map((enc) => {
                  const status = getStatus(enc);
                  return (
                    <Table.Tr
                      key={enc.id}
                      style={{ cursor: enc.id ? 'pointer' : 'default' }}
                      // onClick={() => enc.id && navigate(`/Encounter/${enc.id}`)}
                      onClick={() => navigate(`/Encounter/${enc.id}`)}
                        //  onClick={() => p.id && navigate(`/practitioners/${p.id}`)}
                    >
                      <Table.Td>
                        <Badge color={getStatusColor(status)} variant="light" size="sm">
                          {status}
                        </Badge>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm">{formatDate(enc.period?.start ?? enc.meta?.lastUpdated)}</Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm">{getClass(enc)}</Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm">{getType(enc)}</Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm" c="dimmed" lineClamp={1} title={enc.reasonCode?.[0]?.text}>
                          {enc.reasonCode?.[0]?.text ?? enc.reasonCode?.[0]?.coding?.[0]?.display ?? '—'}
                        </Text>
                      </Table.Td>
                    </Table.Tr>
                  );
                })}
              </Table.Tbody>
            </Table>
          </Paper>
        ) : null}
      </Stack>
    </Document>
  );
}