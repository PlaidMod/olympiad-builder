import React, { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Bot, ExternalLink, Send, Sparkles } from 'lucide-react-native';
import { useAppData, type EventId } from '../../app/state/AppDataContext';
import { useBuilderTheme } from '../../theme/ThemeProvider';
import { askGeminiCoach, type AiCoachResponse } from './geminiCoachClient';

interface ChatMessage {
  id: string;
  role: 'member' | 'coach';
  text: string;
  response?: AiCoachResponse;
}

const STARTERS = [
  'What pattern do you notice in my recent logs?',
  'What should I test next practice?',
  'Why might my score be inconsistent?',
  'What materials or parts should I look into?',
];

export function AiCoachScreen() {
  const { theme } = useBuilderTheme();
  const { currentUser, events, runLogs, orderRequests, addAiCoachExchange } = useAppData();
  const firstEvent = currentUser?.events[0] || events[0].id;
  const [eventId, setEventId] = useState<EventId>(firstEvent);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'coach',
      text: 'Ask me about an event, your recent logs, possible causes, materials, or what to test next. I will use your saved practice data when it is available.',
    },
  ]);

  const eventLogs = useMemo(
    () => runLogs.filter((log) => (log.userId === currentUser?.id || log.evidence.partnerId === currentUser?.id) && log.eventId === eventId),
    [currentUser?.id, eventId, runLogs]
  );
  const memberOrders = useMemo(
    () => orderRequests.filter((order) => order.requesterId === currentUser?.id && order.eventId === eventId),
    [currentUser?.id, eventId, orderRequests]
  );

  const sendMessage = async (textOverride?: string) => {
    if (!currentUser || isLoading) return;
    const text = (textOverride ?? input).trim();
    if (!text) return;

    const userMessage: ChatMessage = {
      id: `member-${Date.now()}`,
      role: 'member',
      text,
    };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await askGeminiCoach({
        member: {
          id: currentUser.id,
          firstName: currentUser.firstName,
          lastName: currentUser.lastName,
          username: currentUser.username,
          name: currentUser.name,
          contactEmail: currentUser.contactEmail,
          role: currentUser.role,
          events: currentUser.events,
          joinedAtUtc: currentUser.joinedAtUtc,
        },
        eventId,
        message: text,
        logs: eventLogs,
        orders: memberOrders,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `coach-${Date.now()}`,
          role: 'coach',
          text: response.answer,
          response,
        },
      ]);
      addAiCoachExchange({
        eventId,
        question: text,
        answer: response.answer,
      });
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: `coach-error-${Date.now()}`,
          role: 'coach',
          text:
            error instanceof Error
              ? error.message
              : 'AI Coach is unavailable. Make sure npm run ai is running and your Gemini key is set.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={[styles.page, { backgroundColor: theme.colors.background }]}>
      <View style={styles.shell}>
        <View style={[styles.header, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
          <View style={[styles.iconBox, { backgroundColor: theme.colors.accentGlow, borderColor: theme.colors.border }]}>
            <Bot color={theme.colors.accent} size={24} />
          </View>
          <View style={styles.headerCopy}>
            <Text style={[styles.eyebrow, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>Gemini AI Coach</Text>
            <Text style={[styles.title, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>Ask for build help using your logs</Text>
            <Text style={[styles.subtitle, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
              The coach can explain patterns, suggest next tests, and point to approved resources. Official scores still come from the rules calculator.
            </Text>
          </View>
        </View>

        <View style={[styles.contextBar, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
          <View style={styles.eventChips}>
            {events.map((event) => (
              <Pressable
                key={event.id}
                onPress={() => setEventId(event.id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: eventId === event.id ? theme.colors.accent : theme.colors.surface,
                    borderColor: eventId === event.id ? theme.colors.accent : theme.colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: eventId === event.id ? '#08110f' : theme.colors.text,
                      fontFamily: theme.typography.fontFamily,
                    },
                  ]}
                >
                  {event.shortLabel}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={[styles.contextText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
            Context: {eventLogs.length} logs / {memberOrders.length} order requests for this event
          </Text>
        </View>

        <View style={styles.starterRow}>
          {STARTERS.map((starter) => (
            <Pressable
              key={starter}
              onPress={() => sendMessage(starter)}
              style={[styles.starter, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
            >
              <Sparkles color={theme.colors.accent} size={14} />
              <Text style={[styles.starterText, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{starter}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.chatStack}>
          {messages.map((message) => (
            <ChatBubble key={message.id} message={message} />
          ))}
          {isLoading ? (
            <View style={[styles.loadingBubble, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
              <Text style={[styles.messageText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
                Gemini is reading your logs...
              </Text>
            </View>
          ) : null}
        </View>

        <View style={[styles.composer, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Ask about patterns, materials, next tests, or a specific event..."
            placeholderTextColor={`${theme.colors.textMuted}80`}
            multiline
            style={[
              styles.input,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                color: theme.colors.text,
                fontFamily: theme.typography.fontFamily,
              },
            ]}
          />
          <Pressable style={[styles.sendButton, { backgroundColor: theme.colors.accent }]} onPress={() => sendMessage()}>
            <Send color="#08110f" size={18} />
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

function ChatBubble({ message }: { message: ChatMessage }) {
  const { theme } = useBuilderTheme();
  const isMember = message.role === 'member';
  return (
    <View
      style={[
        styles.bubble,
        isMember ? styles.memberBubble : styles.coachBubble,
        {
          backgroundColor: isMember ? theme.colors.accent : theme.colors.card,
          borderColor: isMember ? theme.colors.accent : theme.colors.border,
        },
      ]}
    >
      <Text
        style={[
          styles.messageText,
          { color: isMember ? '#08110f' : theme.colors.text, fontFamily: theme.typography.fontFamily },
        ]}
      >
        {message.text}
      </Text>
      {message.response ? <StructuredCoachResponse response={message.response} /> : null}
    </View>
  );
}

function StructuredCoachResponse({ response }: { response: AiCoachResponse }) {
  const { theme } = useBuilderTheme();
  return (
    <View style={styles.structured}>
      <ResponseSection title="Noticed Patterns" items={response.noticed_patterns} />
      <ResponseSection title="Likely Causes" items={response.likely_causes} />
      <ResponseSection title="Suggested Tests" items={response.suggested_tests} />
      {response.resources.length ? (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>Resources</Text>
          {response.resources.map((resource) => (
            <Pressable
              key={`${resource.title}-${resource.url}`}
              onPress={() => Linking.openURL(resource.url)}
              style={[styles.resourceRow, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
            >
              <View style={styles.resourceCopy}>
                <Text style={[styles.resourceTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>
                  {resource.title}
                </Text>
                <Text style={[styles.resourceReason, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
                  {resource.reason}
                </Text>
              </View>
              <ExternalLink color={theme.colors.accent} size={16} />
            </Pressable>
          ))}
        </View>
      ) : null}
      <Text style={[styles.confidence, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
        Confidence: {Math.round(response.confidence * 100)}%
      </Text>
    </View>
  );
}

function ResponseSection({ title, items }: { title: string; items: string[] }) {
  const { theme } = useBuilderTheme();
  if (!items.length) return null;
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>{title}</Text>
      {items.map((item) => (
        <Text key={item} style={[styles.listItem, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>
          - {item}
        </Text>
      ))}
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
    maxWidth: 1100,
    alignSelf: 'center',
  },
  header: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 18,
    flexDirection: 'row',
    gap: 14,
    marginBottom: 12,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCopy: {
    flex: 1,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  contextBar: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 14,
    marginBottom: 12,
  },
  eventChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '900',
  },
  contextText: {
    fontSize: 13,
  },
  starterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  starter: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  starterText: {
    fontSize: 12,
    fontWeight: '800',
  },
  chatStack: {
    gap: 10,
    marginBottom: 12,
  },
  bubble: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 14,
    maxWidth: '92%',
  },
  memberBubble: {
    alignSelf: 'flex-end',
  },
  coachBubble: {
    alignSelf: 'flex-start',
  },
  loadingBubble: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 8,
    padding: 14,
  },
  messageText: {
    fontSize: 14,
    lineHeight: 21,
  },
  structured: {
    marginTop: 12,
    gap: 10,
  },
  section: {
    gap: 6,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  listItem: {
    fontSize: 13,
    lineHeight: 19,
  },
  resourceRow: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  resourceCopy: {
    flex: 1,
  },
  resourceTitle: {
    fontSize: 13,
    fontWeight: '900',
    marginBottom: 4,
  },
  resourceReason: {
    fontSize: 12,
    lineHeight: 17,
  },
  confidence: {
    fontSize: 12,
    fontWeight: '800',
  },
  composer: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-end',
  },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 110,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  sendButton: {
    width: 48,
    height: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
