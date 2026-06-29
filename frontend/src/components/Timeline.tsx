// SPDX-FileCopyrightText: Copyright Orangebot, Inc. and Medplum contributors
// SPDX-License-Identifier: Apache-2.0
import { PatientTimeline } from '@medplum/react';
import type { JSX } from 'react';
import { useParams } from 'react-router';
import { useAuth } from '../hooks/useAuth';

/*
 * The PatientTimeline component displays relevant events related to the patient
 */
export function Timeline(): JSX.Element {
  const {
    patientProfile,
  } = useAuth();
  
  const patientId = patientProfile?.id;
  console.log('patientId: ', patientId);

  return <div>{patientId}</div>;

  // return <PatientTimeline patient={{ reference: `Patient/${patientId}` }} />;
}
