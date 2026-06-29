// SPDX-FileCopyrightText: Copyright Orangebot, Inc. and Medplum contributors
// SPDX-License-Identifier: Apache-2.0
import { Alert, Center, Loader, Paper, Tabs } from '@mantine/core';
import { IconAlertCircle } from '@tabler/icons-react';
import type { JSX } from 'react';
import { Outlet, useNavigate, useParams } from 'react-router';
import { EncounterHeader } from '../../components/EncounterHeader';
import { EncounterProvider } from '../../contexts/EncounterContext';
import { useEncounter } from '../../hooks/useEncounter';

export function EncounterPage(): JSX.Element {
  const navigate = useNavigate();
  const { id } = useParams();
  const encounterState = useEncounter(id);

  return (
    <EncounterProvider value={encounterState}>
      <Paper>
        {encounterState.loading && !encounterState.encounter ? (
          <Center mih={200}>
            <Loader />
          </Center>
        ) : encounterState.error ? (
          <Alert icon={<IconAlertCircle size={16} />} color="red" title="Error">
            {encounterState.error}
          </Alert>
        ) : encounterState.encounter ? (
          <>
            <EncounterHeader encounter={encounterState.encounter} />
            <Tabs defaultValue="overview" onChange={(t) => navigate(`./${t}`)?.catch(console.error)}>
              <Tabs.List>
                <Tabs.Tab value="overview">Overview</Tabs.Tab>
                <Tabs.Tab value="participants">Participants</Tabs.Tab>
              </Tabs.List>
            </Tabs>
            <Outlet />
          </>
        ) : (
          <Center mih={200}>
            <Alert color="yellow" title="Not Found">
              Encounter {id ? `(${id})` : ''} could not be loaded.
            </Alert>
          </Center>
        )}
      </Paper>
    </EncounterProvider>
  );
}