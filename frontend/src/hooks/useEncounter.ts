// SPDX-FileCopyrightText: Copyright Orangebot, Inc. and Medplum contributors
// SPDX-License-Identifier: Apache-2.0
import type { Encounter } from '@medplum/fhirtypes';
import { useMedplum } from '@medplum/react';
import { useEffect, useState } from 'react';

interface UseEncounterResult {
  encounter: Encounter | undefined;
  loading: boolean;
  error: string | null;
}

export function useEncounter(id: string | undefined): UseEncounterResult {
  const medplum = useMedplum();
  const [encounter, setEncounter] = useState<Encounter | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      setEncounter(undefined);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const result = await medplum.readResource('Encounter', id);
        if (!cancelled) {
          setEncounter(result);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load encounter');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [medplum, id]);

  return { encounter, loading, error };
}