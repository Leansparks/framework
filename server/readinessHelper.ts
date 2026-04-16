interface ReadinessInput {
  conditionalApprovals: Array<{ status: string }>;
  clinicalSafetyAttestations: Array<{ isComplete: boolean }>;
  exitKillCriteria: Array<{ isTriggered: boolean }>;
  risks: Array<{ isRedLine?: boolean; isMitigated?: boolean }>;
}

interface ReadinessSummary {
  blockersCount: number;
  openConditions: number;
  redLineRisks: number;
  triggeredExitCriteria: number;
  incompleteAttestations: number;
  computedReadiness: number;
}

export function calculateReadinessSummary(data: ReadinessInput): ReadinessSummary {
  const openConditions = data.conditionalApprovals.filter(c => 
    c.status === 'OPEN' || c.status === 'OVERDUE'
  ).length;
  
  // Only count red-line risks that are NOT mitigated
  const redLineRisks = data.risks.filter(r => r.isRedLine === true && r.isMitigated !== true).length;
  
  const triggeredExitCriteria = data.exitKillCriteria.filter(c => c.isTriggered).length;
  
  const incompleteAttestations = data.clinicalSafetyAttestations.filter(a => !a.isComplete).length;
  
  const blockersCount = openConditions + redLineRisks + triggeredExitCriteria + incompleteAttestations;
  
  const computedReadiness = blockersCount > 0 ? Math.max(1, 5 - blockersCount) : 5;
  
  return {
    blockersCount,
    openConditions,
    redLineRisks,
    triggeredExitCriteria,
    incompleteAttestations,
    computedReadiness,
  };
}
