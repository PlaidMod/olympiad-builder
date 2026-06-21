import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Mail, Send, Users } from 'lucide-react-native';
import {
  useAppData,
  type EventId,
  type MessageAudience,
  type MessageDelivery,
  type OfficerMessage,
} from '../../app/state/AppDataContext';
import { useBuilderTheme } from '../../theme/ThemeProvider';

export function MessagesScreen() {
  const { theme } = useBuilderTheme();
  const { currentUser, getVisibleMessages, markMessageRead } = useAppData();
  const visibleMessages = getVisibleMessages(currentUser?.id);

  return (
    <ScrollView contentContainerStyle={[styles.page, { backgroundColor: theme.colors.background }]}>
      <View style={styles.shell}>
        <View style={styles.header}>
          <Text style={[styles.eyebrow, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>Team Messages</Text>
          <Text style={[styles.title, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>
            Officer updates, without chasing people down
          </Text>
          <Text style={[styles.subtitle, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
            Members see messages inside the app. Messages marked for email are queued for personal email delivery when a backend provider is connected.
          </Text>
        </View>

        {currentUser?.role === 'officer' || currentUser?.role === 'admin' ? <OfficerCompose /> : null}

        <View style={styles.messageStack}>
          {visibleMessages.length ? (
            visibleMessages.map((message) => (
              <MessageCard
                key={message.id}
                message={message}
                isRead={Boolean(currentUser && message.readByUserIds.includes(currentUser.id))}
                onRead={() => markMessageRead(message.id)}
              />
            ))
          ) : (
            <View style={[styles.empty, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
              <Mail color={theme.colors.accent} size={22} />
              <Text style={[styles.emptyTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>No messages yet</Text>
              <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
                Officer announcements and event-specific reminders will show up here.
              </Text>
            </View>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

function OfficerCompose() {
  const { theme } = useBuilderTheme();
  const { events, members, sendOfficerMessage } = useAppData();
  const [audience, setAudience] = useState<MessageAudience>('all');
  const [eventId, setEventId] = useState<EventId>('electric_vehicle');
  const [recipientId, setRecipientId] = useState(members.find((member) => member.role === 'member')?.id ?? '');
  const [delivery, setDelivery] = useState<MessageDelivery>('app_email');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [status, setStatus] = useState('');

  const memberOptions = useMemo(() => members.filter((member) => member.role === 'member'), [members]);

  const send = () => {
    setStatus('');
    if (!subject.trim() || !body.trim()) {
      setStatus('Add a subject and message before sending.');
      return;
    }
    const saved = sendOfficerMessage({
      audience,
      eventId: audience === 'event' ? eventId : undefined,
      recipientId: audience === 'member' ? recipientId : undefined,
      subject,
      body,
      delivery,
    });
    if (saved) {
      setSubject('');
      setBody('');
      setStatus(saved.emailStatus === 'queued' ? 'Message sent in-app and queued for email.' : 'Message sent in-app.');
    }
  };

  return (
    <View style={[styles.compose, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
      <View style={styles.composeHeader}>
        <View style={[styles.iconBox, { backgroundColor: theme.colors.accentGlow }]}>
          <Users color={theme.colors.accent} size={20} />
        </View>
        <Text style={[styles.panelTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>Officer Broadcast</Text>
      </View>

      <Text style={[styles.fieldLabel, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>Audience</Text>
      <View style={styles.chipRow}>
        <Chip label="All" active={audience === 'all'} onPress={() => setAudience('all')} />
        <Chip label="Event" active={audience === 'event'} onPress={() => setAudience('event')} />
        <Chip label="Member" active={audience === 'member'} onPress={() => setAudience('member')} />
      </View>

      {audience === 'event' ? (
        <View style={styles.chipRow}>
          {events.map((event) => (
            <Chip key={event.id} label={event.shortLabel} active={eventId === event.id} onPress={() => setEventId(event.id)} />
          ))}
        </View>
      ) : null}

      {audience === 'member' ? (
        <View style={styles.chipRow}>
          {memberOptions.map((member) => (
            <Chip key={member.id} label={member.name} active={recipientId === member.id} onPress={() => setRecipientId(member.id)} />
          ))}
        </View>
      ) : null}

      <Text style={[styles.fieldLabel, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>Delivery</Text>
      <View style={styles.chipRow}>
        <Chip label="App" active={delivery === 'app'} onPress={() => setDelivery('app')} />
        <Chip label="Email" active={delivery === 'email'} onPress={() => setDelivery('email')} />
        <Chip label="App + Email" active={delivery === 'app_email'} onPress={() => setDelivery('app_email')} />
      </View>

      <Field label="Subject" value={subject} onChangeText={setSubject} placeholder="Short update title" />
      <Field label="Message" value={body} onChangeText={setBody} placeholder="What should members know?" multiline />

      {status ? <Text style={[styles.status, { color: theme.colors.warning, fontFamily: theme.typography.fontFamily }]}>{status}</Text> : null}

      <Pressable style={[styles.primaryButton, { backgroundColor: theme.colors.accent }]} onPress={send}>
        <Send color="#071019" size={17} />
        <Text style={[styles.primaryText, { fontFamily: theme.typography.fontFamily }]}>Send Message</Text>
      </Pressable>
    </View>
  );
}

function MessageCard({ message, isRead, onRead }: { message: OfficerMessage; isRead: boolean; onRead: () => void }) {
  const { theme } = useBuilderTheme();
  return (
    <Pressable
      onPress={onRead}
      style={[
        styles.messageCard,
        {
          backgroundColor: isRead ? theme.colors.card : theme.colors.surfaceHover,
          borderColor: isRead ? theme.colors.border : theme.colors.accent,
        },
      ]}
    >
      <View style={styles.messageTop}>
        <View style={styles.messageTitleBlock}>
          <Text style={[styles.messageSubject, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{message.subject}</Text>
          <Text style={[styles.messageMeta, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
            {message.senderName} / {new Date(message.createdAtUtc).toLocaleString()} / {message.delivery.replace('_', ' + ')}
          </Text>
        </View>
        <View style={[styles.statusPill, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <Text style={[styles.statusPillText, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>
            {message.emailStatus}
          </Text>
        </View>
      </View>
      <Text style={[styles.bodyText, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{message.body}</Text>
    </Pressable>
  );
}

function Field({
  label,
  value,
  placeholder,
  onChangeText,
  multiline,
}: {
  label: string;
  value: string;
  placeholder: string;
  onChangeText: (value: string) => void;
  multiline?: boolean;
}) {
  const { theme } = useBuilderTheme();
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={`${theme.colors.textMuted}80`}
        multiline={multiline}
        style={[
          styles.input,
          multiline && styles.textArea,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
            color: theme.colors.text,
            fontFamily: theme.typography.fontFamily,
          },
        ]}
      />
    </View>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const { theme } = useBuilderTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: active ? theme.colors.accent : theme.colors.surface,
          borderColor: active ? theme.colors.accent : theme.colors.border,
        },
      ]}
    >
      <Text style={[styles.chipText, { color: active ? '#071019' : theme.colors.text, fontFamily: theme.typography.fontFamily }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    padding: 22,
    paddingTop: 68,
    paddingBottom: 118,
  },
  shell: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
  },
  header: {
    marginBottom: 16,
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
    maxWidth: 760,
  },
  compose: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 18,
    marginBottom: 14,
  },
  composeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelTitle: {
    fontSize: 18,
    fontWeight: '900',
  },
  field: {
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
    marginBottom: 7,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 14,
  },
  textArea: {
    minHeight: 92,
    textAlignVertical: 'top',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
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
  status: {
    fontSize: 13,
    marginBottom: 12,
  },
  primaryButton: {
    alignSelf: 'flex-start',
    borderRadius: 8,
    paddingVertical: 13,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  primaryText: {
    color: '#071019',
    fontSize: 13,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  messageStack: {
    gap: 10,
  },
  messageCard: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
  },
  messageTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 10,
  },
  messageTitleBlock: {
    flex: 1,
  },
  messageSubject: {
    fontSize: 17,
    fontWeight: '900',
    marginBottom: 4,
  },
  messageMeta: {
    fontSize: 12,
    lineHeight: 17,
  },
  statusPill: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  bodyText: {
    fontSize: 13,
    lineHeight: 20,
  },
  empty: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 18,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '900',
  },
});
