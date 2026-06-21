import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Bot, FileSpreadsheet, ShieldCheck, Sparkles, UsersRound } from 'lucide-react-native';
import { useAppData, type AiCoachExchange, type EventId, type MemberProfile, type OrderRequest, type RunLogEntry } from '../../app/state/AppDataContext';
import { buildAiPatternCsv, buildMemberSummaryCsv, buildOrderCsv, buildRunCsv } from '../../app/state/exportRows';
import { useBuilderTheme } from '../../theme/ThemeProvider';
import { askGeminiCoach, type AiCoachResponse } from '../coach/geminiCoachClient';

type OfficerMode = 'overview' | 'roster' | 'events' | 'sheets';

export function OfficerDashboardScreen() {
  const { theme } = useBuilderTheme();
  const { currentUser, members, events, runLogs, orderRequests, aiCoachExchanges } = useAppData();
  const [mode, setMode] = useState<OfficerMode>('overview');
  const memberCsv = useMemo(() => buildMemberSummaryCsv(members, runLogs), [members, runLogs]);
  const runCsv = useMemo(() => buildRunCsv(runLogs), [runLogs]);
  const orderCsv = useMemo(() => buildOrderCsv(orderRequests), [orderRequests]);
  const aiPatternCsv = useMemo(() => buildAiPatternCsv(members, runLogs), [members, runLogs]);

  return (
    <ScrollView contentContainerStyle={[styles.page, { backgroundColor: theme.colors.background }]}>
      <View style={styles.header}>
        <Text style={[styles.eyebrow, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>Officer Console</Text>
        <Text style={[styles.title, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>Build accountability without meeting anxiety</Text>
        <Text style={[styles.subtitle, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
          Use verified logs, timestamps, rules level, and evidence coverage to see who is consistently testing.
        </Text>
      </View>

      <View style={styles.statGrid}>
        <Stat label="Members" value={String(members.length)} />
        <Stat label="Queued logs" value={String(runLogs.length)} />
        <Stat label="Verified logs" value={String(runLogs.filter((log) => log.evidence.verificationStatus === 'verified').length)} />
        <Stat label="Open orders" value={String(orderRequests.filter((order) => order.status === 'submitted').length)} />
      </View>

      <View style={[styles.segment, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        <ModeButton label="Overview" active={mode === 'overview'} onPress={() => setMode('overview')} />
        <ModeButton label="Roster" active={mode === 'roster'} onPress={() => setMode('roster')} />
        <ModeButton label="Events" active={mode === 'events'} onPress={() => setMode('events')} />
        <ModeButton label="Sheets" active={mode === 'sheets'} onPress={() => setMode('sheets')} />
      </View>

      {mode === 'overview' ? (
        <OfficerAiOverview
          currentUser={currentUser}
          members={members}
          logs={runLogs}
          orders={orderRequests}
          coachHistory={aiCoachExchanges}
        />
      ) : null}
      {mode === 'roster' ? <RosterTable members={members} logs={runLogs} /> : null}
      {mode === 'events' ? <EventMatrix eventIds={events.map((event) => event.id)} logs={runLogs} /> : null}
      {mode === 'sheets' ? (
        <View style={styles.exportGrid}>
          <ExportPanel title="Member Summary CSV" value={memberCsv} />
          <ExportPanel title="Run Logs CSV" value={runCsv} />
          <ExportPanel title="Order Requests CSV" value={orderCsv} />
          <ExportPanel title="AI Pattern Review CSV" value={aiPatternCsv} />
          <SheetMap />
        </View>
      ) : null}
    </ScrollView>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const { theme } = useBuilderTheme();
  return (
    <View style={[styles.stat, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
      <Text style={[styles.statValue, { color: theme.colors.text, fontFamily: theme.typography.monoFamily }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>{label}</Text>
    </View>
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

function OfficerAiOverview({
  currentUser,
  members,
  logs,
  orders,
  coachHistory,
}: {
  currentUser: MemberProfile | null;
  members: MemberProfile[];
  logs: RunLogEntry[];
  orders: OrderRequest[];
  coachHistory: AiCoachExchange[];
}) {
  const { theme } = useBuilderTheme();
  const [overview, setOverview] = useState<AiCoachResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const memberProfiles = useMemo(() => buildOfficerSnapshots(members, logs, orders, coachHistory), [members, logs, orders, coachHistory]);

  const runOverview = async () => {
    if (!currentUser) return;
    const { password, ...member } = currentUser;
    setLoading(true);
    setError('');
    try {
      const response = await askGeminiCoach({
        member,
        eventId: 'electric_vehicle',
        logs: logs.slice(0, 18),
        orders,
        message:
          'You are writing for Science Olympiad build officers. Summarize every member by name with build status, recent improvements, evidence quality, comparison to teammates in the same events, concerns, and concrete officer follow-up actions. Use recent AI coach chat history as context when useful. Do not suggest changing member logs or registered events. Coach history and local snapshots: ' +
          JSON.stringify({ memberProfiles: memberProfiles.slice(0, 12), coachHistory: coachHistory.slice(0, 18) }),
      });
      setOverview(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gemini officer overview failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.exportGrid}>
      <View style={[styles.exportPanel, styles.overviewPanel, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
        <View style={styles.panelHeader}>
          <Bot color={theme.colors.accent} size={21} />
          <Text style={[styles.panelTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>Officer AI Overview</Text>
        </View>
        <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
          Request a named build-status summary across logs, orders, evidence, and recent member AI coach questions.
        </Text>
        <Pressable
          onPress={runOverview}
          disabled={loading}
          style={[
            styles.aiButton,
            {
              backgroundColor: loading ? theme.colors.surfaceHover : theme.colors.accent,
              borderColor: loading ? theme.colors.border : theme.colors.accent,
            },
          ]}
        >
          {loading ? <ActivityIndicator color={theme.colors.textMuted} /> : <Sparkles color="#071019" size={16} />}
          <Text style={[styles.aiButtonText, { color: loading ? theme.colors.textMuted : '#071019', fontFamily: theme.typography.fontFamily }]}>
            {loading ? 'Gemini summarizing' : overview ? 'Refresh overview' : 'Generate overview'}
          </Text>
        </Pressable>
        {error ? <Text style={[styles.errorText, { color: theme.colors.danger, fontFamily: theme.typography.fontFamily }]}>{error}</Text> : null}
        {overview ? (
          <View style={[styles.aiResult, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <Text style={[styles.bodyText, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{overview.answer}</Text>
            {overview.noticed_patterns.map((item) => (
              <Text key={item} style={[styles.finding, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
                - {item}
              </Text>
            ))}
          </View>
        ) : null}
      </View>

      <View style={[styles.exportPanel, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
        <View style={styles.panelHeader}>
          <UsersRound color={theme.colors.accent} size={21} />
          <Text style={[styles.panelTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>Local Snapshot</Text>
        </View>
        {memberProfiles.slice(0, 6).map((profile) => (
          <View key={profile.memberId} style={[styles.snapshotRow, { borderColor: theme.colors.border }]}>
            <Text style={[styles.rowTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{profile.name}</Text>
            <Text style={[styles.rowMeta, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
              {profile.logs} logs, {profile.verified} verified, {profile.flagged} flagged, {profile.openOrders} open orders, {profile.coachQuestions} coach question(s).
            </Text>
            <Text style={[styles.rowMeta, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
              Latest: {profile.latest}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function RosterTable({ members, logs }: { members: MemberProfile[]; logs: RunLogEntry[] }) {
  const { theme } = useBuilderTheme();
  return (
    <View style={[styles.tablePanel, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
      <View style={styles.panelHeader}>
        <UsersRound color={theme.colors.accent} size={21} />
        <Text style={[styles.panelTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>Member Effort</Text>
      </View>
      {members.map((member) => {
        const memberLogs = logs.filter((log) => log.userId === member.id || log.evidence.partnerId === member.id);
        const latest = memberLogs[0];
        return (
          <View key={member.id} style={[styles.tableRow, { borderColor: theme.colors.border }]}>
            <View style={styles.rowMain}>
              <Text style={[styles.rowTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{member.name}</Text>
              <Text style={[styles.rowMeta, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
                {member.events.join(', ')}
              </Text>
            </View>
            <Metric label="Logs" value={String(memberLogs.length)} />
            <Metric label="Verified" value={String(memberLogs.filter((log) => log.evidence.verificationStatus === 'verified').length)} />
            <Metric label="Latest" value={latest ? new Date(latest.submittedAtUtc).toLocaleDateString() : 'None'} />
          </View>
        );
      })}
    </View>
  );
}

function EventMatrix({ eventIds, logs }: { eventIds: EventId[]; logs: RunLogEntry[] }) {
  const { theme } = useBuilderTheme();
  return (
    <View style={styles.matrixGrid}>
      {eventIds.map((eventId) => {
        const eventLogs = logs.filter((log) => log.eventId === eventId);
        const latest = eventLogs[0];
        return (
          <View key={eventId} style={[styles.eventPanel, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
            <View style={styles.panelHeader}>
              <ShieldCheck color={theme.colors.accent} size={21} />
              <Text style={[styles.panelTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>
                {latest?.eventLabel ?? eventId.replace('_', ' ')}
              </Text>
            </View>
            <Metric label="Logs" value={String(eventLogs.length)} />
            <Metric label="Verified" value={String(eventLogs.filter((log) => log.evidence.verificationStatus === 'verified').length)} />
            <Metric label="Latest level" value={latest?.tournamentLevel ?? 'None'} />
            <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
              {latest
                ? `${latest.memberName} most recently logged ${latest.score} with ${latest.evidence.verificationStatus.replace('_', ' ')} evidence.`
                : 'No one has submitted a scored practice run for this event yet.'}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  const { theme } = useBuilderTheme();
  return (
    <View style={styles.metric}>
      <Text style={[styles.metricValue, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{value}</Text>
      <Text style={[styles.metricLabel, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>{label}</Text>
    </View>
  );
}

function ExportPanel({ title, value }: { title: string; value: string }) {
  const { theme } = useBuilderTheme();
  return (
    <View style={[styles.exportPanel, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
      <View style={styles.panelHeader}>
        <FileSpreadsheet color={theme.colors.accent} size={21} />
        <Text style={[styles.panelTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{title}</Text>
      </View>
      <TextInput
        multiline
        editable={false}
        value={value}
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
  );
}

function SheetMap() {
  const { theme } = useBuilderTheme();
  const { events, members } = useAppData();
  const tabs = [
    'Run Logs',
    'Member Summary',
    'Order Requests',
    'AI Pattern Review',
    ...events.map((event) => `Event - ${event.label}`),
    ...members.map((member) => `Member - ${member.name}`),
  ];

  return (
    <View style={[styles.exportPanel, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
      <Text style={[styles.panelTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>Recommended Sheet Tabs</Text>
      <View style={styles.tabList}>
        {tabs.map((tab) => (
          <View key={tab} style={[styles.tabPill, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <Text style={[styles.tabText, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{tab}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function buildOfficerSnapshots(
  members: MemberProfile[],
  logs: RunLogEntry[],
  orders: OrderRequest[],
  coachHistory: AiCoachExchange[]
) {
  return members
    .filter((member) => member.role === 'member')
    .map((member) => {
      const memberLogs = logs.filter((log) => log.userId === member.id || log.evidence.partnerId === member.id);
      const latest = memberLogs[0];
      return {
        memberId: member.id,
        name: member.name,
        events: member.events,
        logs: memberLogs.length,
        verified: memberLogs.filter((log) => log.evidence.verificationStatus === 'verified').length,
        flagged: memberLogs.filter((log) => log.evidence.verificationStatus === 'flagged').length,
        openOrders: orders.filter((order) => order.requesterId === member.id && order.status !== 'received').length,
        coachQuestions: coachHistory.filter((entry) => entry.memberId === member.id).length,
        latest: latest
          ? `${latest.eventLabel}, ${latest.score}, ${new Date(latest.submittedAtUtc).toLocaleDateString()}`
          : 'No submitted runs',
      };
    })
    .sort((a, b) => b.logs - a.logs || b.verified - a.verified);
}

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    padding: 22,
    paddingTop: 52,
    paddingBottom: 112,
  },
  header: {
    width: '100%',
    maxWidth: 1180,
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
  statGrid: {
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 12,
  },
  stat: {
    flexGrow: 1,
    flexBasis: 180,
    borderWidth: 1,
    borderRadius: 8,
    padding: 14,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '900',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  segment: {
    maxWidth: 1180,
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
  tablePanel: {
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  panelTitle: {
    fontSize: 18,
    fontWeight: '900',
  },
  tableRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    borderTopWidth: 1,
    paddingVertical: 12,
  },
  rowMain: {
    flex: 2,
    minWidth: 220,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '900',
    marginBottom: 4,
  },
  rowMeta: {
    fontSize: 12,
    lineHeight: 17,
  },
  metric: {
    minWidth: 92,
  },
  metricValue: {
    fontSize: 14,
    fontWeight: '900',
    marginBottom: 3,
    textTransform: 'capitalize',
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  matrixGrid: {
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  eventPanel: {
    flexGrow: 1,
    flexBasis: 320,
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
    gap: 8,
  },
  bodyText: {
    fontSize: 13,
    lineHeight: 19,
  },
  overviewPanel: {
    flexBasis: 520,
  },
  aiButton: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  aiButtonText: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  aiResult: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
    gap: 7,
  },
  finding: {
    fontSize: 12,
    lineHeight: 18,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '800',
    marginTop: 10,
  },
  snapshotRow: {
    borderTopWidth: 1,
    paddingVertical: 11,
    gap: 3,
  },
  exportGrid: {
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  exportPanel: {
    flexGrow: 1,
    flexBasis: 420,
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
  },
  exportBox: {
    minHeight: 260,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 12,
    lineHeight: 18,
  },
  tabList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tabPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '800',
  },
});
