// SPDX-FileCopyrightText: Copyright Orangebot, Inc. and Medplum contributors
// SPDX-License-Identifier: Apache-2.0
import type { Encounter } from '@medplum/fhirtypes';
import { createContext, useContext, type JSX, type ReactNode } from 'react';

interface EncounterContextValue {
  encounter: Encounter | undefined;
  loading: boolean;
  error: string | null;
}

const EncounterContext = createContext<EncounterContextValue | null>(null);

export function EncounterProvider({
  value,
  children,
}: {
  value: EncounterContextValue;
  children: ReactNode;
}): JSX.Element {
  return <EncounterContext.Provider value={value}>{children}</EncounterContext.Provider>;
}

export function useEncounterContext(): EncounterContextValue {
  const ctx = useContext(EncounterContext);
  if (!ctx) {
    throw new Error('useEncounterContext must be used within EncounterProvider');
  }
  return ctx;
}