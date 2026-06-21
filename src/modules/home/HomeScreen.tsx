import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Bot, CalendarClock, ClipboardList, Medal, MessageCircle, PackageCheck, PlayCircle, PlusCircle } from 'lucide-react-native';
import { useAppData, type EventId, type MemberProfile, type OrderRequest, type OrderStatus, type RunLogEntry } from '../../app/state/AppDataContext';
import { useBuilderTheme } from '../../theme/ThemeProvider';
import { askGeminiCoach } from '../coach/geminiCoachClient';

const ORDER_STEPS: OrderStatus[] = ['submitted', 'approved', 'ordered', 'received'];
const NEXT_TOURNAMENT_DATE = parseUpcomingTournamentDate(process.env.EXPO_PUBLIC_NEXT_TOURNAMENT_DATE);

export function HomeScreen({ navigation }: any) {
  const { theme } = useBuilderTheme();
  const {
    currentUser,
    events,
    getVisibleMessages,
    markMessageRead,
    members,
    orderRequests,
    runLogs,
    addAiCoachExchange,
    updateMemberEvents,
  } = useAppData();
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  const visibleLogs = useMemo(
    () => runLogs.filter((log) => log.userId === currentUser?.id || log.evidence.partnerId === currentUser?.id),
    [currentUser?.id, runLogs]
  );
  const visibleMessages = getVisibleMessages(currentUser?.id);
  const unreadMessages = visibleMessages.filter((message) => currentUser && !message.readByUserIds.includes(currentUser.id));
  const myOrders = orderRequests.filter((order) => order.requesterId === currentUser?.id);
  const flaggedLogs = visibleLogs.filter((log) => log.evidence.verificationStatus === 'flagged');
  const noVideoLogs = visibleLogs.filter((log) => !log.evidence.videoFileName && !log.evidence.videoUri);
  const latestLog = visibleLogs[0];
  const heroContext = buildHeroContext(latestLog);
  const countdown = NEXT_TOURNAMENT_DATE ? buildCountdown(NEXT_TOURNAMENT_DATE) : null;
  const eventRankings = buildEventRankings(members, runLogs, currentUser?.events ?? [], currentUser?.id);
  const privilegedUser = currentUser?.role === 'officer' || currentUser?.role === 'admin';
  const focus = buildFocus({
    flaggedLogs,
    noVideoLogs,
    unreadCount: unreadMessages.length,
    order: myOrders.find((order) => order.status !== 'received'),
    hasEvents: Boolean(currentUser?.events.length),
  });
  const goTo = (tab: string) => navigation?.navigate?.(tab);

  const toggleEvent = (eventId: EventId) => {
    if (!currentUser) return;
    const next = currentUser.events.includes(eventId)
      ? currentUser.events.filter((id) => id !== eventId)
      : [...currentUser.events, eventId];
    updateMemberEvents(next);
  };

  const askHomeGemini = async () => {
    if (!currentUser || !question.trim()) return;
    setChatLoading(true);
    setAnswer('');
    try {
      const { password, ...member } = currentUser;
      const response = await askGeminiCoach({
        member,
        eventId: currentUser.events[0] ?? 'electric_vehicle',
        logs: visibleLogs.slice(0, 8),
        orders: myOrders,
        message: `Only answer if this is about Science Olympiad, build events, testing, materials, logs, or orders. If it is not, politely say this chat is only for Science Olympiad build help. Member question: ${question}`,
      });
      setAnswer(response.answer);
      addAiCoachExchange({
        eventId: currentUser.events[0] ?? 'electric_vehicle',
        question,
        answer: response.answer,
      });
    } catch (error) {
      setAnswer(error instanceof Error ? error.message : 'Gemini could not answer right now.');
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={[styles.page, { backgroundColor: theme.colors.background }]}>
      <View style={styles.shell}>
        <View style={[styles.hero, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
          <View style={styles.heroTop}>
            <View style={styles.heroCopy}>
              <Text style={[styles.eyebrow, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>
                {currentUser?.role === 'admin' ? 'Program Admin' : currentUser?.role === 'officer' ? 'Officer Home' : 'Member Home'}
              </Text>
              <Text style={[styles.title, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>
                Hi {currentUser?.firstName || 'builder'}
              </Text>
              <Text style={[styles.subtitle, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
                {heroContext.summary}
              </Text>
              <Text style={[styles.contextLine, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
                {heroContext.context}
              </Text>
            </View>
            <Pressable
              onPress={() => goTo(focus.tab)}
              style={[styles.focusCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
            >
              <Text style={[styles.focusLabel, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>Next best action</Text>
              <Text style={[styles.focusTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{focus.title}</Text>
              <Text style={[styles.focusBody, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>{focus.body}</Text>
            </Pressable>
          </View>
          <View style={styles.quickActions}>
            {!privilegedUser ? <QuickAction icon={<PlayCircle color="#071019" size={16} />} label="Start mock meet" onPress={() => goTo('MockMeet')} /> : null}
            <QuickAction icon={<ClipboardList color="#071019" size={16} />} label="View logs" onPress={() => goTo('Logbook')} />
            <QuickAction icon={<PackageCheck color="#071019" size={16} />} label="Orders" onPress={() => goTo('Orders')} />
          </View>
        </View>

        <View style={styles.grid}>
          <Panel icon={<CalendarClock color={theme.colors.accent} size={20} />} title="Tournament countdown">
            {countdown && NEXT_TOURNAMENT_DATE ? (
              <>
                <View style={styles.countdownGrid}>
                  <CountdownUnit label="Days" value={countdown.days} />
                  <CountdownUnit label="Hours" value={countdown.hours} />
                  <CountdownUnit label="Minutes" value={countdown.minutes} />
                </View>
                <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
                  Target date: {NEXT_TOURNAMENT_DATE.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}.
                </Text>
              </>
            ) : (
              <View style={[styles.schedulePending, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
                <Text style={[styles.schedulePendingTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>Schedule pending</Text>
                <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
                  The next tournament date has not been announced. Keep your practice evidence current while the season calendar is finalized.
                </Text>
              </View>
            )}
          </Panel>

          <Panel icon={<Medal color={theme.colors.accent} size={20} />} title="Your event standings">
            {eventRankings.length ? eventRankings.map((eventRanking) => (
              <View key={eventRanking.eventId} style={[styles.rankSpotlight, { borderColor: theme.colors.border }]}>
                <Text style={[styles.rankNumber, { color: theme.colors.accent, fontFamily: theme.typography.monoFamily }]}>
                  {eventRanking.myRank ? `#${eventRanking.myRank.rank}` : '--'}
                </Text>
                <View style={styles.rankCopy}>
                  <Text style={[styles.messageSubject, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>
                    {eventRanking.eventLabel}
                  </Text>
                  <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
                    {eventRanking.myRank
                      ? `${eventRanking.myRank.verifiedLogs} verified log(s), ${eventRanking.myRank.totalLogs} total. Leader: ${eventRanking.leader?.member.name ?? 'none yet'}.`
                      : 'No ranked logs for you in this event yet.'}
                  </Text>
                </View>
              </View>
            )) : (
              <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>No registered events to rank yet.</Text>
            )}
          </Panel>

          <Panel icon={<ClipboardList color={theme.colors.accent} size={20} />} title="What needs attention">
            <AttentionRow
              label="Flagged evidence"
              detail={flaggedLogs.length ? `${flaggedLogs.length} log(s) need a cleaner pre-run check or officer review.` : 'No flagged evidence right now.'}
              value={String(flaggedLogs.length)}
              onPress={() => goTo('Logbook')}
            />
            <AttentionRow
              label="Missing run video"
              detail={noVideoLogs.length ? `${noVideoLogs.length} run(s) are weaker for verification without video.` : 'Recent runs include video evidence.'}
              value={String(noVideoLogs.length)}
              onPress={() => goTo('Logbook')}
            />
            <AttentionRow
              label="Unread officer messages"
              detail={unreadMessages.length ? 'Tap to open team messages before your next build session.' : 'No unread team messages.'}
              value={String(unreadMessages.length)}
              onPress={() => goTo('Messages')}
            />
          </Panel>

          <Panel icon={<PackageCheck color={theme.colors.accent} size={20} />} title="Order tracker">
            {myOrders.length ? (
              myOrders.slice(0, 3).map((order) => <OrderTrack key={order.id} status={order.status} item={order.itemName} />)
            ) : (
              <EmptyAction
                text="No order requests yet. Request parts when a test result points to a real build need."
                action="Create request"
                onPress={() => goTo('Orders')}
              />
            )}
          </Panel>

          {!privilegedUser ? <Panel icon={<PlusCircle color={theme.colors.accent} size={20} />} title="Registered events">
            <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
              These events control your log filters, AI context, and event-specific officer messages.
            </Text>
            <View style={styles.eventChips}>
              {events.map((event) => {
                const active = Boolean(currentUser?.events.includes(event.id));
                return (
                  <Pressable
                    key={event.id}
                    onPress={() => toggleEvent(event.id)}
                    style={[
                      styles.eventChip,
                      {
                        backgroundColor: active ? theme.colors.accent : theme.colors.surface,
                        borderColor: active ? theme.colors.accent : theme.colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.eventChipText, { color: active ? '#071019' : theme.colors.text, fontFamily: theme.typography.fontFamily }]}>
                      {event.shortLabel}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Panel> : null}

          <Panel icon={<MessageCircle color={theme.colors.accent} size={20} />} title="Team messages">
            {unreadMessages.slice(0, 2).map((message) => (
              <Pressable key={message.id} onPress={() => goTo('Messages')} style={[styles.messageMini, { borderColor: theme.colors.border }]}>
                <Text style={[styles.messageSubject, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{message.subject}</Text>
                <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>{message.body}</Text>
              </Pressable>
            ))}
            {!unreadMessages.length ? (
              <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>No unread team messages.</Text>
            ) : null}
            {unreadMessages.length ? (
              <Pressable style={[styles.secondaryButton, { borderColor: theme.colors.border }]} onPress={() => unreadMessages.forEach((message) => markMessageRead(message.id))}>
                <Text style={[styles.secondaryText, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>Mark shown as read</Text>
              </Pressable>
            ) : null}
          </Panel>
        </View>

        <View style={[styles.chatPanel, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
          <View style={styles.panelHeader}>
            <Bot color={theme.colors.accent} size={20} />
            <Text style={[styles.panelTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>Quick build coach</Text>
          </View>
          <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
            This chat is intentionally scoped to Science Olympiad build work: rules questions, testing plans, logs, orders, and materials.
          </Text>
          <View style={styles.promptRow}>
            {['What should I test next?', 'Why did this score move?', 'What part should I order?'].map((starter) => (
              <Pressable key={starter} onPress={() => setQuestion(starter)} style={[styles.promptChip, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
                <Text style={[styles.promptText, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{starter}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            value={question}
            onChangeText={setQuestion}
            placeholder="Ask about a build event, log pattern, material choice, or order request"
            placeholderTextColor={`${theme.colors.textMuted}80`}
            style={[
              styles.chatInput,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                color: theme.colors.text,
                fontFamily: theme.typography.fontFamily,
              },
            ]}
          />
          <Pressable style={[styles.askButton, { backgroundColor: theme.colors.accent }]} onPress={askHomeGemini} disabled={chatLoading}>
            {chatLoading ? <ActivityIndicator color="#071019" /> : null}
            <Text style={[styles.askText, { fontFamily: theme.typography.fontFamily }]}>{chatLoading ? 'Thinking' : 'Ask Gemini'}</Text>
          </Pressable>
          {answer ? <Text style={[styles.answer, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>{answer}</Text> : null}
        </View>
      </View>
    </ScrollView>
  );
}

function buildHeroContext(latestLog?: RunLogEntry) {
  if (!latestLog) {
    return {
      summary: 'No practice logs have been submitted yet, so the app does not have enough evidence to identify patterns.',
      context: 'Start with one mock meet run, attach pre-run dimension evidence, then submit the scored result.',
    };
  }

  const submitted = new Date(latestLog.submittedAtUtc).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const partnerText = latestLog.evidence.partnerName ? ` with ${latestLog.evidence.partnerName}` : '';
  return {
    summary: `Latest AI pattern from your ${latestLog.eventLabel} log${partnerText}: ${latestLog.aiSummary}`,
    context: `Source: ${latestLog.eventLabel} / ${submitted} / score ${latestLog.score} / ${latestLog.evidence.verificationStatus.replace('_', ' ')} evidence.`,
  };
}

function parseUpcomingTournamentDate(value?: string) {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now() ? null : parsed;
}

function buildCountdown(target: Date) {
  const ms = Math.max(0, target.getTime() - Date.now());
  const totalMinutes = Math.floor(ms / 60000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  return { days, hours, minutes };
}

function buildEventRankings(members: MemberProfile[], logs: RunLogEntry[], eventIds: EventId[], currentUserId?: string) {
  const eventDirection = (eventId: EventId) =>
    eventId === 'boomilever' || eventId === 'helicopter' || eventId === 'hovercraft' ? 'higher' : 'lower';

  return eventIds.map((eventId) => {
    const eventLabel = EVENT_LABELS[eventId] ?? eventId.replace('_', ' ');
    const rows = members
      .filter((member) => member.role === 'member' && member.events.includes(eventId))
      .map((member) => {
        const memberLogs = logs.filter((log) => (log.userId === member.id || log.evidence.partnerId === member.id) && log.eventId === eventId);
        const verifiedLogs = memberLogs.filter((log) => log.evidence.verificationStatus === 'verified').length;
        const scores = memberLogs.map((log) => log.score);
        const best = scores.length ? (eventDirection(eventId) === 'higher' ? Math.max(...scores) : Math.min(...scores)) : 0;
        const performance = best > 0 ? (eventDirection(eventId) === 'higher' ? best : 1000 / Math.max(1, best)) : 0;
        const score = Math.round(verifiedLogs * 50 + memberLogs.length * 20 + performance);
        return { member, totalLogs: memberLogs.length, verifiedLogs, score, rank: 0 };
      })
      .sort((a, b) => b.score - a.score)
      .map((entry, index) => ({ ...entry, rank: index + 1 }));
    return {
      eventId,
      eventLabel,
      rows,
      leader: rows[0],
      myRank: rows.find((row) => row.member.id === currentUserId),
    };
  });
}

const EVENT_LABELS: Record<EventId, string> = {
  boomilever: 'Boomilever',
  bungee_drop: 'Bungee Drop',
  electric_vehicle: 'Electric Vehicle',
  helicopter: 'Helicopter',
  hovercraft: 'Hovercraft',
  robot_tour: 'Robot Tour',
};

function buildFocus({
  flaggedLogs,
  noVideoLogs,
  unreadCount,
  order,
  hasEvents,
}: {
  flaggedLogs: RunLogEntry[];
  noVideoLogs: RunLogEntry[];
  unreadCount: number;
  order?: OrderRequest;
  hasEvents: boolean;
}) {
  if (!hasEvents) {
    return {
      title: 'Choose your events',
      body: 'Register at least one build event so the app can route messages, logs, and AI coaching correctly.',
      tab: 'Home',
    };
  }
  if (unreadCount) {
    return {
      title: 'Read officer update',
      body: `${unreadCount} message(s) may affect your next practice checkpoint or evidence requirement.`,
      tab: 'Messages',
    };
  }
  if (flaggedLogs.length) {
    return {
      title: 'Fix flagged evidence',
      body: `${flaggedLogs.length} log(s) are flagged. Open Logs to see exactly what needs review.`,
      tab: 'Logbook',
    };
  }
  if (noVideoLogs.length) {
    return {
      title: 'Strengthen verification',
      body: `${noVideoLogs.length} run(s) are missing video evidence. Future roster decisions will trust stronger logs first.`,
      tab: 'Logbook',
    };
  }
  if (order) {
    return {
      title: 'Track open order',
      body: `${order.itemName} is currently ${order.status.replace('_', ' ')}.`,
      tab: 'Orders',
    };
  }
  return {
    title: 'Run a controlled retest',
    body: 'Repeat one event with the same setup so Gemini can compare the new score against a cleaner baseline.',
    tab: 'MockMeet',
  };
}

function QuickAction({ icon, label, onPress }: { icon: React.ReactNode; label: string; onPress: () => void }) {
  const { theme } = useBuilderTheme();
  return (
    <Pressable style={[styles.quickAction, { backgroundColor: theme.colors.accent }]} onPress={onPress}>
      {icon}
      <Text style={[styles.quickActionText, { fontFamily: theme.typography.fontFamily }]}>{label}</Text>
    </Pressable>
  );
}

function CountdownUnit({ label, value }: { label: string; value: number }) {
  const { theme } = useBuilderTheme();
  return (
    <View style={[styles.countdownUnit, { borderColor: theme.colors.border }]}>
      <Text style={[styles.countdownValue, { color: theme.colors.text, fontFamily: theme.typography.monoFamily }]}>{value}</Text>
      <Text style={[styles.countdownLabel, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>{label}</Text>
    </View>
  );
}

function Panel({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  const { theme } = useBuilderTheme();
  return (
    <View style={[styles.panel, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
      <View style={styles.panelHeader}>
        {icon}
        <Text style={[styles.panelTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

function AttentionRow({
  label,
  detail,
  value,
  onPress,
}: {
  label: string;
  detail: string;
  value: string;
  onPress: () => void;
}) {
  const { theme } = useBuilderTheme();
  return (
    <Pressable style={[styles.attentionRow, { borderColor: theme.colors.border }]} onPress={onPress}>
      <View style={styles.attentionCopy}>
        <Text style={[styles.attentionLabel, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{label}</Text>
        <Text style={[styles.attentionDetail, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>{detail}</Text>
      </View>
      <Text style={[styles.attentionValue, { color: theme.colors.accent, fontFamily: theme.typography.monoFamily }]}>{value}</Text>
    </Pressable>
  );
}

function EmptyAction({ text, action, onPress }: { text: string; action: string; onPress: () => void }) {
  const { theme } = useBuilderTheme();
  return (
    <Pressable onPress={onPress} style={[styles.emptyAction, { borderColor: theme.colors.border }]}>
      <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>{text}</Text>
      <Text style={[styles.emptyActionText, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>{action}</Text>
    </Pressable>
  );
}

function OrderTrack({ item, status }: { item: string; status: OrderStatus }) {
  const { theme } = useBuilderTheme();
  const activeIndex = Math.max(0, ORDER_STEPS.indexOf(status));
  return (
    <View style={styles.orderTrack}>
      <Text style={[styles.messageSubject, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{item}</Text>
      <View style={styles.stepRow}>
        {ORDER_STEPS.map((step, index) => (
          <View key={step} style={styles.stepBlock}>
            <View
              style={[
                styles.stepDot,
                {
                  backgroundColor: index <= activeIndex ? theme.colors.accent : theme.colors.surface,
                  borderColor: index <= activeIndex ? theme.colors.accent : theme.colors.border,
                },
              ]}
            />
            <Text style={[styles.stepLabel, { color: index <= activeIndex ? theme.colors.accent : theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
              {step}
            </Text>
          </View>
        ))}
      </View>
      <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
        {status.replace('_', ' ')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    padding: 22,
    paddingTop: 52,
    paddingBottom: 112,
  },
  shell: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
  },
  hero: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 20,
    marginBottom: 12,
  },
  heroTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    alignItems: 'stretch',
  },
  heroCopy: {
    flex: 2,
    minWidth: 280,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  title: {
    fontSize: 32,
    fontWeight: '900',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 21,
  },
  contextLine: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: 10,
  },
  focusCard: {
    flex: 1,
    minWidth: 250,
    borderWidth: 1,
    borderRadius: 8,
    padding: 14,
  },
  focusLabel: {
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  focusTitle: {
    fontSize: 18,
    fontWeight: '900',
    marginBottom: 6,
  },
  focusBody: {
    fontSize: 13,
    lineHeight: 19,
  },
  quickActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 16,
  },
  quickAction: {
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  quickActionText: {
    color: '#071019',
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  countdownGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  schedulePending: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 14,
  },
  schedulePendingTitle: {
    fontSize: 18,
    fontWeight: '900',
    marginBottom: 5,
  },
  countdownUnit: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
  },
  countdownValue: {
    fontSize: 24,
    fontWeight: '900',
    marginBottom: 2,
  },
  countdownLabel: {
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  rankSpotlight: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    marginBottom: 10,
  },
  rankNumber: {
    fontSize: 28,
    fontWeight: '900',
  },
  rankCopy: {
    flex: 1,
  },
  leaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 7,
  },
  leaderRank: {
    width: 34,
    fontSize: 13,
    fontWeight: '900',
  },
  leaderName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '900',
  },
  leaderScore: {
    fontSize: 12,
    fontWeight: '900',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  panel: {
    flexGrow: 1,
    flexBasis: 260,
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
  },
  chatPanel: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
    marginTop: 12,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  panelTitle: {
    fontSize: 16,
    fontWeight: '900',
  },
  bodyText: {
    fontSize: 13,
    lineHeight: 19,
  },
  attentionRow: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  attentionCopy: {
    flex: 1,
  },
  attentionValue: {
    fontSize: 22,
    fontWeight: '900',
  },
  attentionLabel: {
    fontSize: 13,
    fontWeight: '900',
    marginBottom: 3,
  },
  attentionDetail: {
    fontSize: 12,
    lineHeight: 17,
  },
  emptyAction: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
  },
  emptyActionText: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
    marginTop: 8,
  },
  orderTrack: {
    marginBottom: 12,
  },
  stepRow: {
    flexDirection: 'row',
    gap: 6,
    marginVertical: 8,
  },
  stepBlock: {
    flex: 1,
    minWidth: 54,
  },
  stepDot: {
    height: 8,
    borderWidth: 1,
    borderRadius: 999,
  },
  stepLabel: {
    fontSize: 9,
    fontWeight: '900',
    marginTop: 5,
    textTransform: 'uppercase',
  },
  eventChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  eventChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  eventChipText: {
    fontSize: 12,
    fontWeight: '900',
  },
  messageMini: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
  secondaryButton: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 8,
    marginTop: 2,
  },
  secondaryText: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  messageSubject: {
    fontSize: 13,
    fontWeight: '900',
    marginBottom: 4,
  },
  chatInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 14,
  },
  promptRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
    marginBottom: 10,
  },
  promptChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  promptText: {
    fontSize: 12,
    fontWeight: '800',
  },
  askButton: {
    alignSelf: 'flex-start',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  askText: {
    color: '#071019',
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  answer: {
    fontSize: 13,
    lineHeight: 20,
    marginTop: 12,
  },
});
