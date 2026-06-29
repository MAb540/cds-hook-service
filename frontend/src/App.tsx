// SPDX-FileCopyrightText: Copyright Orangebot, Inc. and Medplum contributors
// SPDX-License-Identifier: Apache-2.0
import { ErrorBoundary, Loading } from '@medplum/react';
import { Suspense } from 'react';
import type { JSX } from 'react';
import { Navigate, Outlet, Route, Routes } from 'react-router';
import { PractitionerOverview } from './components/PractitionerOverview';
import { PractitionerQualifications } from './components/PractitionerQualifications';
import { Timeline } from './components/Timeline';
import { EncounterOverview } from './components/EncounterOverview';
import { EncounterParticipants } from './components/EncounterParticipants';
import { EncountersPage } from './pages/EncountersPage';
import { EncounterPage } from './pages/encounters/EncounterPage';
import { HomePage } from './pages/HomePage';
import { SignInPage } from './pages/SignInPage';
import { useAuth } from './hooks/useAuth';
import { Layout } from './components/Layout';
import { Practitioners } from './components/Practitioners';
import { PractitionerPage } from './pages/practitioners/PractitionerPage';

export function App(): JSX.Element | null {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <Loading />;
  }

  return (
    <ErrorBoundary>
      <Suspense fallback={<Loading />}>{isAuthenticated ? <PrivateRoutes /> : <PublicRoutes />}</Suspense>
    </ErrorBoundary>
  );
}

function PrivateLayout() {
  return (
    <Layout>
      <Outlet />
    </Layout>
  );
}

export function PrivateRoutes() {
  return (
    <Routes>
      <Route path="/" element={<PrivateLayout />}>
        <Route index element={<Navigate to="/dashboard" replace />} />


        <Route />
        <Route path="dashboard" element={<HomePage />} />
        <Route path="encounters" element={<EncountersPage />} />
        <Route path="Encounter/:id" element={<EncounterPage />}>
          <Route index element={<EncounterOverview />} />
          <Route path="overview" element={<EncounterOverview />} />
          <Route path="participants" element={<EncounterParticipants />} />
        </Route>
        <Route path="timeline" element={<Timeline />} />
        <Route path="practitioners" element={<Practitioners />} />
        <Route path="practitioners/:id" element={<PractitionerPage />}>
          <Route index element={<PractitionerOverview />} />
          <Route path="overview" element={<PractitionerOverview />} />
          <Route path="qualifications" element={<PractitionerQualifications />} />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}

export function PublicRoutes() {
  return (
    <Routes>
      <Route path="/signin" element={<SignInPage />} />
      <Route path="*" element={<Navigate to="/signin" replace />} />
    </Routes>
  );
}
