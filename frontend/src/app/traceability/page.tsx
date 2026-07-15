import { TraceabilityWorkspace } from '@/components/TraceabilityWorkspace';

export default async function TraceabilityPage({
  searchParams
}: {
  searchParams: Promise<{ run?: string }>;
}) {
  const params = await searchParams;
  const initialRunId = typeof params.run === 'string' ? params.run : null;

  return <TraceabilityWorkspace initialRunId={initialRunId} />;
}
