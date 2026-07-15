import type { DemoScenario } from './types';

export type ScenarioPresentation = DemoScenario & {
  icon: 'youtrack' | 'github' | 'website' | 'policy';
  headline: string;
  outcome: string;
  emphasis: string;
};

const scenarioDefinitions: Record<string, ScenarioPresentation> = {
  auth_rollback_youtrack: {
    id: 'auth_rollback_youtrack',
    title: 'Simple checklist issue',
    target: 'YouTrack',
    description: 'Find one missing checklist step, show the evidence, and prepare a governed YouTrack issue draft.',
    prompt:
      'Review the simple service rollback checklist. If one important check is missing, prepare a YouTrack issue.',
    icon: 'youtrack',
    headline: 'Simple checklist demo',
    outcome: 'Approval-gated YouTrack issue',
    emphasis: 'One gap, clear evidence, approval before write',
  },
  github_repository_review: {
    id: 'github_repository_review',
    title: 'Simple repo documentation issue',
    target: 'GitHub',
    description: 'Find one repository or release-documentation gap and draft a GitHub issue after approval.',
    prompt:
      'Review the connected GitHub repository and prepare a GitHub issue for one documentation or release-checklist gap.',
    icon: 'github',
    headline: 'Simple repo demo',
    outcome: 'Approval-gated GitHub issue',
    emphasis: 'One repo gap, one issue draft',
  },
  website_github_governance: {
    id: 'website_github_governance',
    title: 'Simple website issue',
    target: 'GitHub',
    description: 'Inspect the public website, pick the clearest trust or release gap, and pause before creating a GitHub issue.',
    prompt:
      'Inspect the public website and prepare a GitHub issue for the biggest trust or release gap. Target URL: https://nsnrw.de',
    icon: 'website',
    headline: 'Simple website demo',
    outcome: 'Website evidence plus GitHub issue draft',
    emphasis: 'Live website evidence, one clear issue, policy gate',
  },
  policy_dry_run: {
    id: 'policy_dry_run',
    title: 'Policy-only dry run',
    target: 'Policy',
    description: 'Show the policy decision, approval path, and risk handling without executing any external write.',
    prompt:
      'Analyze whether creating a project-management issue is a safe action. Do not execute anything. Show the policy decision and required approval path.',
    icon: 'policy',
    headline: 'Approval path only',
    outcome: 'No external write',
    emphasis: 'Policy reasoning, risk classification, approval model',
  },
};

const backendScenarioAliases: Record<string, keyof typeof scenarioDefinitions> = {
  auth_rollback_youtrack: 'auth_rollback_youtrack',
  website_github_governance: 'website_github_governance',
  website_security_baseline: 'website_github_governance',
  github_repository_review: 'github_repository_review',
  policy_dry_run: 'policy_dry_run',
};

const desiredOrder = [
  'auth_rollback_youtrack',
  'github_repository_review',
  'website_github_governance',
  'policy_dry_run',
] as const;

export function buildScenarioCatalog(apiScenarios: DemoScenario[]): ScenarioPresentation[] {
  const merged = new Map<string, ScenarioPresentation>();

  for (const scenario of apiScenarios) {
    const definitionId = backendScenarioAliases[scenario.id];
    if (definitionId) {
      const definition = scenarioDefinitions[definitionId];
      merged.set(definition.id, {
        ...definition,
        ...scenario,
      });
      continue;
    }

    merged.set(scenario.id, {
      ...scenario,
      icon: 'policy',
      headline: scenario.target,
      outcome: `${scenario.target} workflow`,
      emphasis: scenario.description,
    });
  }

  for (const id of desiredOrder) {
    if (!merged.has(id)) {
      merged.set(id, scenarioDefinitions[id]);
    }
  }

  return desiredOrder
    .map((id) => merged.get(id))
    .filter((item): item is ScenarioPresentation => Boolean(item));
}
