// SPDX-FileCopyrightText: Copyright Orangebot, Inc. and Medplum contributors
// SPDX-License-Identifier: Apache-2.0
import { Loader, Paper, Tabs } from '@mantine/core';
import { getReferenceString } from '@medplum/core';
import type { Practitioner } from '@medplum/fhirtypes';
import { useResource } from '@medplum/react';
import { Fragment } from 'react';
import type { JSX } from 'react';
import { Outlet, useNavigate, useParams } from 'react-router';
import { PractitionerHeader } from '../../components/PractitionerHeader';

export function PractitionerPage(): JSX.Element {
  const navigate = useNavigate();
  const { id } = useParams();
  const practitioner = useResource<Practitioner>({ reference: `Practitioner/${id}` });

  if (!practitioner) {
    return <Loader />;
  }

  return (
    <Fragment key={getReferenceString(practitioner)}>
      <Paper>
        <PractitionerHeader practitioner={practitioner} />
        <Tabs defaultValue="overview" onChange={(t) => navigate(`./${t}`)?.catch(console.error)}>
          <Tabs.List>
            <Tabs.Tab value="overview">Overview</Tabs.Tab>
            <Tabs.Tab value="qualifications">Qualifications</Tabs.Tab>
          </Tabs.List>
        </Tabs>
      </Paper>
      <Outlet />
    </Fragment>
  );
}