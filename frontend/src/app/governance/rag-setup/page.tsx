import { RagSetupWorkspace } from '@/components/RagSetupWorkspace';

type PageProps = {
  searchParams?: Promise<{
    chunk?: string | string[];
    source?: string | string[];
  }>;
};

export default async function RagSetupPage({ searchParams }: PageProps) {
  const resolved = searchParams ? await searchParams : undefined;
  const chunk = typeof resolved?.chunk === 'string' ? resolved.chunk : undefined;
  const source = typeof resolved?.source === 'string' ? resolved.source : undefined;

  return <RagSetupWorkspace initialChunkId={chunk} initialSourceFile={source} />;
}
