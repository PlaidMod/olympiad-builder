import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { BarChart3, FileSpreadsheet, ShieldCheck, Video } from 'lucide-react-native';
import { useAppData, type EventId, type MemberProfile, type OrderRequest, type RunLogEntry } from '../../app/state/AppDataContext';
import { buildAiPatternCsv, buildRunCsv } from '../../app/state/exportRows';
import { useBuilderTheme } from '../../theme/ThemeProvider';
import { askGeminiCoach, type AiCoachResponse } from '../coach/geminiCoachClient';

type ViewMode = 'runs' | 'insights' | 'export';

export function LogbookScreen() {
  const { theme } = useBuilderTheme();
  const { currentUser, events, members, orderRequests, runLogs } = useAppData();
  const [mode, setMode] = useState<ViewMode>('runs');
  const visibleLogs =
    currentUser?.role === 'officer' || currentUser?.role === 'admin'
      ? runLogs
      : runLogs.filter((log) => log.userId === currentUser?.id || log.evidence.partnerId === currentUser?.id);
  const csv = useMemo(() => buildRunCsv(visibleLogs), [visibleLogs]);
  const aiPatternCsv = useMemo(() => buildAiPatternCsv(members, visibleLogs), [members, visibleLogs]);

  return (
    <ScrollView contentContainerStyle={[styles.page, { backgroundColor: theme.colors.background }]}>
      <View style={styles.header}>
        <View>
          <Text style={[styles.eyebrow, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>Builder Log</Text>
          <Text style={[styles.title, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>Evidence, scores, and trends</Text>
          <Text style={[styles.subtitle, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
            {currentUser?.role === 'officer' || currentUser?.role === 'admin'
              ? 'Officer view includes every member log queued for Sheets.'
              : 'Your practice logs are scored, timestamped, and export-ready.'}
          </Text>
        </View>
      </View>

      <View style={[styles.segment, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        <ModeButton label="Runs" active={mode === 'runs'} onPress={() => setMode('runs')} />
        <ModeButton label="Insights" active={mode === 'insights'} onPress={() => setMode('insights')} />
        <ModeButton label="Export" active={mode === 'export'} onPress={() => setMode('export')} />
      </View>

      {mode === 'runs' ? <RunList logs={visibleLogs} currentUser={currentUser} /> : null}
      {mode === 'insights' ? (
        currentUser?.role === 'officer' || currentUser?.role === 'admin' ? (
          <OfficerInsightGrid logs={visibleLogs} members={members} eventIds={events.map((event) => event.id)} />
        ) : (
          <InsightGrid
            logs={visibleLogs}
            eventIds={events.map((event) => event.id)}
            currentUser={currentUser}
            orders={orderRequests}
          />
        )
      ) : null}
      {mode === 'export' ? (
        <View style={[styles.panel, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
          <View style={styles.panelHeader}>
            <FileSpreadsheet color={theme.colors.accent} size={20} />
            <Text style={[styles.panelTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>Google Sheets Run Export</Text>
          </View>
          <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
            This CSV is shaped so an Apps Script can split rows into event tabs and person tabs without officers cleaning it by hand.
          </Text>
          <TextInput
            multiline
            editable={false}
            value={csv}
            style={[
              styles.exportBox,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                color: theme.colors.text,
                fontFamily: theme.typography.monoFamily,
              },
            ]}
          />
          <View style={styles.exportDivider} />
          <View style={styles.panelHeader}>
            <BarChart3 color={theme.colors.accent} size={20} />
            <Text style={[styles.panelTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>
              AI Pattern Review Export
            </Text>
          </View>
          <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
            This second sheet tab summarizes every member and event with log volume, best/latest score, positive signals, negative signals, and AI notes.
          </Text>
          <TextInput
            multiline
            editable={false}
            value={aiPatternCsv}
            style={[
              styles.exportBox,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                color: theme.colors.text,
                fontFamily: theme.typography.monoFamily,
              },
            ]}
          />
        </View>
      ) : null}
    </ScrollView>
  );
}

function ModeButton({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const { theme } = useBuilderTheme();
  return (
    <Pressable onPress={onPress} style={[styles.modeButton, { backgroundColor: active ? theme.colors.card : 'transparent' }]}>
      <Text style={[styles.modeText, { color: active ? theme.colors.text : theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function RunList({ logs, currentUser }: { logs: RunLogEntry[]; currentUser: MemberProfile | null }) {
  const { theme } = useBuilderTheme();
  const [openRunId, setOpenRunId] = useState<string | null>(logs[0]?.id ?? null);
  if (!logs.length) {
    return (
      <View style={[styles.panel, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
        <Text style={[styles.panelTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>No runs yet</Text>
        <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
          Finish a mock meet scenario and submit the result form to create your first verified log row.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.stack}>
      {logs.map((log) => {
        const open = openRunId === log.id;
        const sharedAsPartner = currentUser?.id && log.evidence.partnerId === currentUser.id && log.userId !== currentUser.id;
        const partnerLabel =
          sharedAsPartner
            ? `${log.memberName} logged this with you`
            : log.evidence.partnerName
              ? `partner: ${log.evidence.partnerName}`
              : '';
        return (
        <Pressable
          key={log.id}
          onPress={() => setOpenRunId(open ? null : log.id)}
          style={[
            styles.runRow,
            {
              backgroundColor: open ? theme.colors.surface : theme.colors.card,
              borderColor: open ? theme.colors.accent : theme.colors.border,
            },
          ]}
        >
          <View style={styles.runTop}>
            <View style={styles.runTitleBlock}>
              <Text style={[styles.runTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{log.eventLabel}</Text>
              <Text style={[styles.runMeta, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
                {sharedAsPartner ? `Submitted by ${log.memberName}` : log.memberName} / {new Date(log.submittedAtUtc).toLocaleString()} / {log.tournamentLevel}
              </Text>
            </View>
            <View style={[styles.scorePill, { backgroundColor: theme.colors.accentGlow, borderColor: theme.colors.border }]}>
              <Text style={[styles.scoreText, { color: theme.colors.accent, fontFamily: theme.typography.monoFamily }]}>{log.score}</Text>
            </View>
          </View>
          <View style={styles.statusRow}>
            <StatusChip icon={<ShieldCheck color={theme.colors.accent} size={15} />} label={log.evidence.verificationStatus.replace('_', ' ')} />
            <StatusChip icon={<Video color={theme.colors.accent} size={15} />} label={log.evidence.videoFileName || log.evidence.videoUri ? 'video attached' : 'no video'} />
            {partnerLabel ? <StatusChip label={partnerLabel} /> : null}
          </View>
          <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>{log.aiSummary}</Text>
          {open ? <RunDetail log={log} /> : (
            <Text style={[styles.tapHint, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>Open full score details</Text>
          )}
        </Pressable>
      );})}
    </View>
  );
}

function RunDetail({ log }: { log: RunLogEntry }) {
  const { theme } = useBuilderTheme();
  const resultRows = Object.entries(log.results).filter(([, value]) => value !== undefined && value !== '');
  return (
    <View style={[styles.detailBox, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
      <View style={styles.detailGrid}>
        <DetailMetric label="Exact score" value={String(log.score)} />
        <DetailMetric label="Tier" value={String(log.tier)} />
        <DetailMetric label="Rules level" value={log.tournamentLevel} />
        <DetailMetric label="Submitted" value={new Date(log.submittedAtUtc).toLocaleString()} />
      </View>
      <Text style={[styles.detailTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>Raw scoring inputs</Text>
      <View style={styles.resultGrid}>
        {resultRows.map(([key, value]) => (
          <View key={key} style={[styles.resultCell, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <Text style={[styles.resultValue, { color: theme.colors.text, fontFamily: theme.typography.monoFamily }]}>{String(value)}</Text>
            <Text style={[styles.resultKey, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>{key.replace(/_/g, ' ')}</Text>
          </View>
        ))}
      </View>
      <Text style={[styles.detailTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>Evidence notes</Text>
      <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
        {log.evidence.verificationSummary}
      </Text>
      {log.evidence.dateProofSummary ? (
        <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
          Date proof: {log.evidence.dateProofSummary}
        </Text>
      ) : null}
      {log.evidence.dimensions ? (
        <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
          Dimensions: {log.evidence.dimensions.lengthCm} cm x {log.evidence.dimensions.widthCm} cm x {log.evidence.dimensions.heightCm} cm
        </Text>
      ) : null}
    </View>
  );
}

function DetailMetric({ label, value }: { label: string; value: string }) {
  const { theme } = useBuilderTheme();
  return (
    <View style={[styles.detailMetric, { borderColor: theme.colors.border }]}>
      <Text style={[styles.detailMetricValue, { color: theme.colors.text, fontFamily: theme.typography.monoFamily }]}>{value}</Text>
      <Text style={[styles.detailMetricLabel, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>{label}</Text>
    </View>
  );
}

function StatusChip({ label, icon }: { label: string; icon?: React.ReactNode }) {
  const { theme } = useBuilderTheme();
  return (
    <View style={[styles.statusChip, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      {icon}
      <Text style={[styles.statusText, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{label}</Text>
    </View>
  );
}

function OfficerInsightGrid({ logs, members, eventIds }: { logs: RunLogEntry[]; members: MemberProfile[]; eventIds: EventId[] }) {
  return (
    <View style={styles.insightGrid}>
      {eventIds.map((eventId) => {
        const eventLogs = logs.filter((log) => log.eventId === eventId);
        const eventMembers = members.filter((member) => member.role === 'member' && member.events.includes(eventId));
        const summary = buildOfficerEventSummary(eventLogs, eventMembers);
        return <OfficerInsightCard key={eventId} eventId={eventId} logs={eventLogs} summary={summary} />;
      })}
    </View>
  );
}

function OfficerInsightCard({
  eventId,
  logs,
  summary,
}: {
  eventId: EventId;
  logs: RunLogEntry[];
  summary: ReturnType<typeof buildOfficerEventSummary>;
}) {
  const { theme } = useBuilderTheme();
  const latest = logs[0];
  return (
    <View style={[styles.insightPanel, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
      <View style={styles.panelHeader}>
        <BarChart3 color={theme.colors.accent} size={20} />
        <Text style={[styles.panelTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>
          {latest?.eventLabel ?? eventId.replace('_', ' ')}
        </Text>
      </View>
      <Text style={[styles.metricText, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>
        {logs.length} logs / {summary.activeMembers} active member(s) / {summary.flaggedLogs} flagged
      </Text>
      <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>{summary.overview}</Text>
      {summary.findings.map((finding) => (
        <Text key={finding} style={[styles.finding, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>
          - {finding}
        </Text>
      ))}
    </View>
  );
}

function InsightGrid({
  logs,
  eventIds,
  currentUser,
  orders,
}: {
  logs: RunLogEntry[];
  eventIds: EventId[];
  currentUser: MemberProfile | null;
  orders: OrderRequest[];
}) {
  return (
    <View style={styles.insightGrid}>
      {eventIds.map((eventId) => {
        const eventLogs = logs.filter((log) => log.eventId === eventId);
        return <TrendInsightCard key={eventId} eventId={eventId} logs={eventLogs} currentUser={currentUser} orders={orders} />;
      })}
    </View>
  );
}

function TrendInsightCard({
  eventId,
  logs,
  currentUser,
  orders,
}: {
  eventId: EventId;
  logs: RunLogEntry[];
  currentUser: MemberProfile | null;
  orders: OrderRequest[];
}) {
  const { theme } = useBuilderTheme();
  const [aiReview, setAiReview] = useState<AiCoachResponse | null>(null);
  const [aiError, setAiError] = useState('');
  const [loading, setLoading] = useState(false);
  const latest = logs[0];
  const sortedLogs = useMemo(
    () => [...logs].sort((a, b) => Date.parse(a.submittedAtUtc) - Date.parse(b.submittedAtUtc)),
    [logs]
  );
  const chartLogs = sortedLogs.slice(-8);
  const localReview = useMemo(() => buildLocalTrendReview(logs), [logs]);
  const hasTrend = logs.length >= 5;

  const runGeminiReview = async () => {
    if (!currentUser || !latest) return;
    const { password, ...member } = currentUser;
    setLoading(true);
    setAiError('');
    try {
      const response = await askGeminiCoach({
        member,
        eventId,
        logs: sortedLogs.slice(-12),
        orders,
        message:
          'Analyze these practice logs as an event coach. Identify score patterns, likely build or testing causes, positive signals, negative signals, and the next two practice changes to try. Keep it concrete for a high school Science Olympiad builder.',
      });
      setAiReview(response);
    } catch (error) {
      setAiError(error instanceof Error ? error.message : 'Gemini pattern review failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.insightPanel, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
      <View style={styles.panelHeader}>
        <BarChart3 color={theme.colors.accent} size={20} />
        <Text style={[styles.panelTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>
          {latest?.eventLabel ?? eventId.replace('_', ' ')}
        </Text>
      </View>
      <Text style={[styles.metricText, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>
        {logs.length} logs / {logs.filter((log) => log.evidence.verificationStatus === 'verified').length} verified
      </Text>

      {hasTrend ? (
        <>
          <ScoreTrendGraph logs={chartLogs} />
          <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
            {localReview.summary}
          </Text>
          {localReview.findings.map((finding) => (
            <Text key={finding} style={[styles.finding, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>
              - {finding}
            </Text>
          ))}
          <Pressable
            onPress={runGeminiReview}
            disabled={loading}
            style={[
              styles.aiReviewButton,
              {
                backgroundColor: loading ? theme.colors.surfaceHover : theme.colors.accent,
                borderColor: loading ? theme.colors.border : theme.colors.accent,
              },
            ]}
          >
            {loading ? <ActivityIndicator color={theme.colors.textMuted} /> : null}
            <Text
              style={[
                styles.aiReviewButtonText,
                { color: loading ? theme.colors.textMuted : '#071019', fontFamily: theme.typography.fontFamily },
              ]}
            >
              {loading ? 'Gemini reviewing logs' : aiReview ? 'Refresh Gemini Pattern Review' : 'Run Gemini Pattern Review'}
            </Text>
          </Pressable>
          {aiError ? (
            <Text style={[styles.errorText, { color: theme.colors.danger, fontFamily: theme.typography.fontFamily }]}>{aiError}</Text>
          ) : null}
          {aiReview ? <GeminiReview review={aiReview} /> : null}
        </>
      ) : (
        <>
          <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
            {latest?.aiSummary ?? 'No trend yet. Submit five scored runs for this event to unlock a graph and Gemini pattern review.'}
          </Text>
          {(latest?.aiFindings ?? ['Start with five same-setup practice runs so the app can separate skill drift from build drift.']).map((finding) => (
            <Text key={finding} style={[styles.finding, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>
              - {finding}
            </Text>
          ))}
        </>
      )}
    </View>
  );
}

function ScoreTrendGraph({ logs }: { logs: RunLogEntry[] }) {
  const { theme } = useBuilderTheme();
  const scores = logs.map((log) => log.score);
  const min = Math.min(...scores);
  const max = Math.max(...scores);
  const lowerIsBetter = logs[0] ? isLowerScoreBetter(logs[0].eventId) : false;

  return (
    <View style={[styles.chartBox, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      <View style={styles.chartBars}>
        {logs.map((log, index) => {
          const rawRatio = max === min ? 0.65 : (log.score - min) / (max - min);
          const qualityRatio = lowerIsBetter ? 1 - rawRatio : rawRatio;
          const height = 24 + qualityRatio * 86;
          return (
            <View key={log.id} style={styles.chartBarSlot}>
              <View
                style={[
                  styles.chartBar,
                  {
                    height,
                    backgroundColor: index === logs.length - 1 ? theme.colors.accent : theme.colors.accentGlow,
                    borderColor: theme.colors.border,
                  },
                ]}
              />
              <Text style={[styles.chartScore, { color: theme.colors.textMuted, fontFamily: theme.typography.monoFamily }]}>
                {Math.round(log.score)}
              </Text>
            </View>
          );
        })}
      </View>
      <Text style={[styles.chartCaption, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
        Last {logs.length} runs. Taller bars mean better performance for this event.
      </Text>
    </View>
  );
}

function GeminiReview({ review }: { review: AiCoachResponse }) {
  const { theme } = useBuilderTheme();
  const rows = [
    ['Patterns', review.noticed_patterns],
    ['Likely causes', review.likely_causes],
    ['Next tests', review.suggested_tests],
  ] as const;

  return (
    <View style={[styles.geminiBox, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      <Text style={[styles.geminiTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>Gemini context</Text>
      <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>{review.answer}</Text>
      {rows.map(([label, values]) => (
        <View key={label} style={styles.geminiSection}>
          <Text style={[styles.geminiLabel, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>{label}</Text>
          {values.slice(0, 3).map((value) => (
            <Text key={value} style={[styles.finding, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>
              - {value}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

function buildLocalTrendReview(logs: RunLogEntry[]) {
  if (logs.length < 2) {
    return {
      summary: 'More runs are needed before the app can detect a trend.',
      findings: ['Keep the setup constant for the next few practice attempts.'],
    };
  }

  const sorted = [...logs].sort((a, b) => Date.parse(a.submittedAtUtc) - Date.parse(b.submittedAtUtc));
  const first = sorted[0];
  const latest = sorted[sorted.length - 1];
  const lowerIsBetter = isLowerScoreBetter(first.eventId);
  const delta = latest.score - first.score;
  const improved = lowerIsBetter ? delta < 0 : delta > 0;
  const verifiedCount = logs.filter((log) => log.evidence.verificationStatus === 'verified').length;
  const flaggedCount = logs.filter((log) => log.evidence.verificationStatus === 'flagged').length;
  const scores = logs.map((log) => log.score);
  const spread = Math.max(...scores) - Math.min(...scores);

  return {
    summary: improved
      ? `The latest score is trending better than the first logged run, with ${verifiedCount} verified evidence records supporting the trend.`
      : `The score trend is not improving yet, so the next practice block should isolate one variable at a time.`,
    findings: [
      `Score spread is ${spread.toFixed(1)}, which shows ${spread > Math.abs(first.score) * 0.15 ? 'high variation' : 'fair consistency'} between attempts.`,
      flaggedCount ? `${flaggedCount} log(s) were flagged, so evidence quality should be fixed before roster decisions.` : 'Evidence quality is not the main blocker right now.',
      latest.aiFindings[0] ?? 'Use the latest AI note as the next build checkpoint question.',
    ],
  };
}

function buildOfficerEventSummary(logs: RunLogEntry[], members: MemberProfile[]) {
  const activeMemberNames = new Set(logs.flatMap((log) => [log.userId, log.evidence.partnerId]).filter(Boolean));
  const flaggedLogs = logs.filter((log) => log.evidence.verificationStatus === 'flagged');
  const sortedByMember = members
    .map((member) => {
      const memberLogs = logs.filter((log) => log.userId === member.id || log.evidence.partnerId === member.id);
      const verified = memberLogs.filter((log) => log.evidence.verificationStatus === 'verified').length;
      const latest = memberLogs[0];
      return { member, logs: memberLogs, verified, latest };
    })
    .sort((a, b) => b.verified - a.verified || b.logs.length - a.logs.length);
  const leader = sortedByMember.find((row) => row.logs.length);
  const missing = sortedByMember.filter((row) => row.logs.length === 0).slice(0, 3).map((row) => row.member.name);
  const recentNames = logs.slice(0, 3).map((log) => `${log.memberName} (${log.score})`);

  return {
    activeMembers: activeMemberNames.size,
    flaggedLogs: flaggedLogs.length,
    overview: logs.length
      ? `${leader?.member.name ?? 'No clear leader'} has the strongest evidence footprint so far. Recent submissions: ${recentNames.join(', ')}.`
      : `${members.length} registered member(s), but no one has submitted a scored run yet.`,
    findings: [
      leader
        ? `${leader.member.name}: ${leader.logs.length} log(s), ${leader.verified} verified, latest ${leader.latest?.score ?? 'none'}.`
        : 'No member has enough logged evidence for a comparison.',
      flaggedLogs.length
        ? `${flaggedLogs[0].memberName} has the most recent flagged evidence note: ${flaggedLogs[0].evidence.verificationSummary}`
        : 'No flagged evidence is currently blocking this event.',
      missing.length ? `Needs outreach: ${missing.join(', ')} have no logged runs for this event.` : 'Every registered member has at least one visible log.',
    ],
  };
}

function isLowerScoreBetter(eventId: EventId) {
  return eventId === 'electric_vehicle' || eventId === 'robot_tour' || eventId === 'bungee_drop';
}

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    padding: 22,
    paddingTop: 52,
    paddingBottom: 112,
  },
  header: {
    maxWidth: 1100,
    width: '100%',
    alignSelf: 'center',
    marginBottom: 16,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  title: {
    fontSize: 30,
    fontWeight: '900',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  segment: {
    maxWidth: 1100,
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 8,
    padding: 4,
    marginBottom: 14,
  },
  modeButton: {
    flex: 1,
    borderRadius: 6,
    paddingVertical: 10,
    alignItems: 'center',
  },
  modeText: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  stack: {
    maxWidth: 1100,
    width: '100%',
    alignSelf: 'center',
    gap: 10,
  },
  panel: {
    maxWidth: 1100,
    width: '100%',
    alignSelf: 'center',
    borderWidth: 1,
    borderRadius: 8,
    padding: 18,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  panelTitle: {
    fontSize: 17,
    fontWeight: '900',
  },
  bodyText: {
    fontSize: 13,
    lineHeight: 19,
  },
  runRow: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
  },
  tapHint: {
    fontSize: 12,
    fontWeight: '900',
    marginTop: 10,
    textTransform: 'uppercase',
  },
  detailBox: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
  },
  detailGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  detailMetric: {
    flexGrow: 1,
    flexBasis: 130,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  detailMetricValue: {
    fontSize: 14,
    fontWeight: '900',
    marginBottom: 3,
  },
  detailMetricLabel: {
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  detailTitle: {
    fontSize: 13,
    fontWeight: '900',
    marginTop: 8,
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  resultGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  resultCell: {
    flexGrow: 1,
    flexBasis: 120,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  resultValue: {
    fontSize: 14,
    fontWeight: '900',
    marginBottom: 3,
  },
  resultKey: {
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  runTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
  },
  runTitleBlock: {
    flex: 1,
  },
  runTitle: {
    fontSize: 18,
    fontWeight: '900',
    marginBottom: 4,
  },
  runMeta: {
    fontSize: 12,
    lineHeight: 18,
  },
  scorePill: {
    minWidth: 92,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreText: {
    fontSize: 18,
    fontWeight: '900',
  },
  statusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'capitalize',
  },
  insightGrid: {
    maxWidth: 1100,
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  insightPanel: {
    flexGrow: 1,
    flexBasis: 320,
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
  },
  metricText: {
    fontSize: 13,
    fontWeight: '900',
    marginBottom: 8,
  },
  finding: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
  },
  exportBox: {
    minHeight: 260,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
    fontSize: 12,
    lineHeight: 18,
  },
  exportDivider: {
    height: 18,
  },
  chartBox: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  chartBars: {
    height: 132,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  chartBarSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    minWidth: 24,
  },
  chartBar: {
    width: '100%',
    maxWidth: 34,
    borderWidth: 1,
    borderRadius: 6,
  },
  chartScore: {
    fontSize: 10,
    marginTop: 6,
  },
  chartCaption: {
    fontSize: 11,
    lineHeight: 16,
    marginTop: 8,
  },
  aiReviewButton: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  aiReviewButtonText: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  errorText: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: 8,
  },
  geminiBox: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
  },
  geminiTitle: {
    fontSize: 14,
    fontWeight: '900',
    marginBottom: 6,
  },
  geminiSection: {
    marginTop: 10,
  },
  geminiLabel: {
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
});
