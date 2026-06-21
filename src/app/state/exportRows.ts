import type { MemberProfile, OrderRequest, RunLogEntry } from './AppDataContext';

function csvCell(value: unknown) {
  const text = String(value ?? '');
  if (text.includes('"') || text.includes(',') || text.includes('\n')) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function toCsv(headers: string[], rows: unknown[][]) {
  return [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\n');
}

export function buildRunRows(logs: RunLogEntry[]) {
  return logs.map((log) => [
    log.submittedAtUtc,
    log.memberName,
    log.eventLabel,
    log.tournamentLevel,
    log.score,
    log.tier,
    log.scenarioSeed ?? '',
    log.evidence.partnerId ?? '',
    log.evidence.partnerName ?? '',
    log.evidence.videoFileName || log.evidence.videoUri || '',
    log.evidence.verificationStatus,
    log.evidence.verificationSummary,
    log.evidence.dateProofStatus ?? '',
    log.evidence.dateProofText ?? '',
    log.evidence.dateProofSummary ?? '',
    log.aiSummary,
    log.aiFindings.join(' | '),
  ]);
}

export function buildRunCsv(logs: RunLogEntry[]) {
  return toCsv(
    [
      'Submitted UTC',
      'Member',
      'Event',
      'Rules Level',
      'Score',
      'Tier',
      'Scenario Seed',
      'Partner Account ID',
      'Partner',
      'Video Evidence',
      'Verification',
      'Verification Notes',
      'Date Proof Status',
      'Date Proof Text',
      'Date Proof Notes',
      'AI Summary',
      'AI Findings',
    ],
    buildRunRows(logs)
  );
}

export function buildOrderCsv(orders: OrderRequest[]) {
  return toCsv(
    [
      'Created UTC',
      'Requester',
      'Event',
      'Item',
      'Quantity',
      'Vendor',
      'Link',
      'Estimated Cost',
      'Priority',
      'Needed By',
      'Justification',
      'Status',
    ],
    orders.map((order) => [
      order.createdAtUtc,
      order.requesterName,
      order.eventLabel,
      order.itemName,
      order.quantity,
      order.vendor,
      order.link,
      order.estimatedCost,
      order.priority,
      order.neededBy,
      order.justification,
      order.status,
    ])
  );
}

export function buildMemberSummaryRows(members: MemberProfile[], logs: RunLogEntry[]) {
  return members.filter((member) => member.role === 'member').map((member) => {
    const memberLogs = logs.filter((log) => log.userId === member.id || log.evidence.partnerId === member.id);
    const verified = memberLogs.filter((log) => log.evidence.verificationStatus === 'verified').length;
    const latest = memberLogs[0]?.submittedAtUtc ?? '';
    return [
      member.name,
      member.username,
      member.contactEmail,
      member.role,
      member.events.join(' | '),
      memberLogs.length,
      verified,
      latest,
      memberLogs.map((log) => log.eventLabel).join(' | '),
    ];
  });
}

export function buildMemberSummaryCsv(members: MemberProfile[], logs: RunLogEntry[]) {
  return toCsv(
    ['Member', 'Username', 'Contact Email', 'Role', 'Registered Events', 'Log Count', 'Verified Logs', 'Latest Log UTC', 'Logged Events'],
    buildMemberSummaryRows(members, logs)
  );
}

export function buildAiPatternRows(members: MemberProfile[], logs: RunLogEntry[]) {
  return members.filter((member) => member.role === 'member').flatMap((member) =>
    member.events.map((eventId) => {
      const memberLogs = logs.filter((log) => (log.userId === member.id || log.evidence.partnerId === member.id) && log.eventId === eventId);
      const latest = memberLogs[0];
      const scores = memberLogs.map((log) => log.score);
      const verified = memberLogs.filter((log) => log.evidence.verificationStatus === 'verified').length;
      const flagged = memberLogs.filter((log) => log.evidence.verificationStatus === 'flagged').length;
      const bestScore = scores.length
        ? isLowerScoreBetter(eventId)
          ? Math.min(...scores)
          : Math.max(...scores)
        : '';
      const recentFindings = memberLogs
        .flatMap((log) => log.aiFindings)
        .filter(Boolean)
        .slice(0, 5)
        .join(' | ');
      const positiveSignals = [
        verified ? `${verified} verified log(s)` : '',
        scores.length >= 5 ? 'trend-ready event' : '',
        latest?.evidence.videoFileName || latest?.evidence.videoUri ? 'recent video evidence' : '',
      ]
        .filter(Boolean)
        .join(' | ');
      const negativeSignals = [
        flagged ? `${flagged} flagged log(s)` : '',
        scores.length < 5 ? 'needs 5 logs for Gemini trend review' : '',
        latest && !latest.evidence.videoFileName && !latest.evidence.videoUri ? 'latest log missing video' : '',
      ]
        .filter(Boolean)
        .join(' | ');

      return [
        member.name,
        member.username,
        member.contactEmail,
        latest?.eventLabel ?? eventId.replace('_', ' '),
        memberLogs.length,
        verified,
        flagged,
        bestScore,
        latest?.score ?? '',
        latest?.submittedAtUtc ?? '',
        positiveSignals,
        negativeSignals,
        latest?.evidence.dateProofSummary ?? '',
        latest?.aiSummary ?? '',
        recentFindings,
      ];
    })
  );
}

export function buildAiPatternCsv(members: MemberProfile[], logs: RunLogEntry[]) {
  return toCsv(
    [
      'Member',
      'Username',
      'Contact Email',
      'Event',
      'Log Count',
      'Verified Logs',
      'Flagged Logs',
      'Best Score',
      'Latest Score',
      'Latest Log UTC',
      'Positive Signals',
      'Negative Signals',
      'Date Proof Notes',
      'Latest AI Summary',
      'AI Findings',
    ],
    buildAiPatternRows(members, logs)
  );
}

function isLowerScoreBetter(eventId: string) {
  return eventId === 'electric_vehicle' || eventId === 'robot_tour' || eventId === 'bungee_drop';
}
