// SPDX-FileCopyrightText: Copyright Orangebot, Inc. and Medplum contributors
// SPDX-License-Identifier: Apache-2.0
import { Title } from '@mantine/core';
import type { Patient, Practitioner } from '@medplum/fhirtypes';
import {
  Document,
  ResourceName,
  ResourceTable,
  useMedplumProfile,
  useResource,
  useSearch,
} from '@medplum/react';
import type { JSX } from 'react';
import { Outlet } from 'react-router';
import { useAuth } from '../hooks/useAuth';
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';

export function transformOpenEMRVitals(fhirBundle) {
  if (!fhirBundle || !fhirBundle.entry) return [];

  const chartDataMap = {};

  fhirBundle.entry.forEach((item) => {
    const resource = item.resource;
    if (!resource || resource.resourceType !== 'Observation') return;

    if (resource.code?.coding?.[0]?.code === '85353-1') return;

    const dateString = new Date(resource.effectiveDateTime).toLocaleDateString();

    const metricName = resource.code?.coding?.[0]?.display || 'Unknown Metric';

    let numericValue = null;

    if (resource.valueQuantity) {
      numericValue = resource.valueQuantity.value;
    } else if (resource.component) {
      resource.component.forEach((comp) => {
        const compName = comp.code?.coding?.[0]?.display || 'Component';
        if (!chartDataMap[dateString]) chartDataMap[dateString] = { date: dateString };
        chartDataMap[dateString][compName] = comp.valueQuantity?.value || null;
      });
      return;
    }

    if (numericValue === null) return;

    if (!chartDataMap[dateString]) {
      chartDataMap[dateString] = { date: dateString };
    }

    chartDataMap[dateString][metricName] = numericValue;
  });

  return Object.values(chartDataMap).reverse();
}

/**
 * Home page that greets the user and displays a list of patients.
 * @returns A React component that displays the home page.
 */
export function HomePage(): JSX.Element {
  const {patientProfile} = useAuth();

  const patientId = patientProfile?.id;
  const patient = useResource<Patient>({ reference: `Patient/${patientId}` });

  const [observations, loading] = useSearch('Observation', {
    patient: `Patient/${patientId}`,
    category: 'vital-signs',
    _sort: '-date',
    _count: 10,
  });

  const cleanData = transformOpenEMRVitals(observations);

  return (
    <Document>
      <Title>
        Welcome
        <ResourceName value={patient} link />
      </Title>
      <ResourceTable value={{ reference: `Patient/${patientId}` }} />

      <div style={{ padding: '24px', background: '#ffffff', borderRadius: '12px' }}>
        <h2>Patient Vitals & Health Trends</h2>

        <LineChart width={700} height={350} data={cleanData}>
          <XAxis dataKey="date" />
          <YAxis />
          <CartesianGrid strokeDasharray="3 3" />
          <Tooltip />
          <Legend />

          <Line type="monotone" dataKey="Heart rate" stroke="#fa5252" strokeWidth={2} name="Heart Rate (bpm)" />
          <Line type="monotone" dataKey="Body weight" stroke="#228be6" strokeWidth={2} name="Weight (kg)" />
          <Line type="monotone" dataKey="Body mass index (BMI) [Ratio]" stroke="#40c057" strokeWidth={2} name="BMI" />
        </LineChart>
      </div>
      <Outlet />
    </Document>
  );
}