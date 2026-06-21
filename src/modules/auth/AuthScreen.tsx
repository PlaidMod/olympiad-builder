import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { LockKeyhole, LogIn, UserPlus } from 'lucide-react-native';
import { useAppData, type EventId } from '../../app/state/AppDataContext';
import { useBuilderTheme } from '../../theme/ThemeProvider';

export function AuthScreen() {
  const { theme } = useBuilderTheme();
  const { events, signIn, signUp } = useAppData();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('alex.rivera');
  const [password, setPassword] = useState('build123');
  const [contactEmail, setContactEmail] = useState('');
  const [selectedEvents, setSelectedEvents] = useState<EventId[]>(['electric_vehicle']);
  const [message, setMessage] = useState('');

  const toggleEvent = (eventId: EventId) => {
    setSelectedEvents((prev) => (prev.includes(eventId) ? prev.filter((id) => id !== eventId) : [...prev, eventId]));
  };

  const submit = () => {
    setMessage('');
    if (mode === 'signin') {
      const ok = signIn(username, password);
      if (!ok) setMessage('Username or password did not match. Check your details and try again.');
      return;
    }

    if (!firstName.trim() || !lastName.trim()) {
      setMessage('Use first name and last name so officers can identify members cleanly.');
      return;
    }
    if (!username.trim() || password.length < 6) {
      setMessage('Create a username and a password with at least 6 characters.');
      return;
    }
    if (!contactEmail.includes('@')) {
      setMessage('Add a personal email for order and officer updates.');
      return;
    }

    signUp({ firstName, lastName, username, password, contactEmail, role: 'member', events: selectedEvents });
  };

  return (
    <ScrollView contentContainerStyle={[styles.page, { backgroundColor: theme.colors.background }]}>
      <View style={styles.layout}>
        <View style={styles.brandPanel}>
          <View style={[styles.brandIcon, { backgroundColor: theme.colors.accentGlow, borderColor: theme.colors.border }]}>
            <LockKeyhole color={theme.colors.accent} size={28} />
          </View>
          <Text style={[styles.eyebrow, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>
            SciOly Build Lab
          </Text>
          <Text style={[styles.heroTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>
            Practice logs that actually prove the work.
          </Text>
          <Text style={[styles.heroText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
            Members sign in with their own username and password. Personal email is used for order updates and officer messages.
          </Text>
          <View style={styles.demoStrip}>
            <Text style={[styles.demoLabel, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>Preview accounts</Text>
            <DemoLogin username="alex.rivera" password="build123" />
            <DemoLogin username="priya.shah" password="build123" />
            <DemoLogin username="morgan.officer" password="officer123" />
          </View>
        </View>

        <View style={[styles.formPanel, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
          <View style={[styles.segment, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <SegmentButton label="Sign In" active={mode === 'signin'} onPress={() => setMode('signin')} />
            <SegmentButton label="Create Account" active={mode === 'signup'} onPress={() => setMode('signup')} />
          </View>

          {mode === 'signup' ? (
            <View style={styles.twoCol}>
              <TextField label="First Name" value={firstName} onChangeText={setFirstName} placeholder="First" />
              <TextField label="Last Name" value={lastName} onChangeText={setLastName} placeholder="Last" />
            </View>
          ) : null}

          <TextField label="Username" value={username} onChangeText={setUsername} placeholder="first.last" />
          <TextField label="Password" value={password} onChangeText={setPassword} placeholder="Password" secure />

          {mode === 'signup' ? (
            <>
              <TextField
                label="Personal Email"
                value={contactEmail}
                onChangeText={setContactEmail}
                placeholder="name@gmail.com"
              />

              <Text style={[styles.fieldLabel, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>Build Events</Text>
              <View style={styles.row}>
                {events.map((event) => (
                  <Chip
                    key={event.id}
                    label={event.shortLabel}
                    active={selectedEvents.includes(event.id)}
                    onPress={() => toggleEvent(event.id)}
                  />
                ))}
              </View>
            </>
          ) : null}

          {message ? (
            <Text style={[styles.message, { color: theme.colors.warning, fontFamily: theme.typography.fontFamily }]}>{message}</Text>
          ) : null}

          <Pressable style={[styles.primaryButton, { backgroundColor: theme.colors.accent }]} onPress={submit}>
            {mode === 'signin' ? <LogIn color="#071019" size={18} /> : <UserPlus color="#071019" size={18} />}
            <Text style={[styles.primaryText, { fontFamily: theme.typography.fontFamily }]}>
              {mode === 'signin' ? 'Enter Workspace' : 'Create Account'}
            </Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

function DemoLogin({ username, password }: { username: string; password: string }) {
  const { theme } = useBuilderTheme();
  return (
    <View style={[styles.demoPill, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      <Text style={[styles.demoText, { color: theme.colors.text, fontFamily: theme.typography.monoFamily }]}>
        {username} / {password}
      </Text>
    </View>
  );
}

function SegmentButton({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const { theme } = useBuilderTheme();
  return (
    <Pressable onPress={onPress} style={[styles.segmentButton, { backgroundColor: active ? theme.colors.card : 'transparent' }]}>
      <Text style={[styles.segmentText, { color: active ? theme.colors.text : theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function TextField({
  label,
  value,
  placeholder,
  onChangeText,
  secure,
}: {
  label: string;
  value: string;
  placeholder: string;
  onChangeText: (value: string) => void;
  secure?: boolean;
}) {
  const { theme } = useBuilderTheme();
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={`${theme.colors.textMuted}70`}
        autoCapitalize="none"
        secureTextEntry={secure}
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
    justifyContent: 'center',
    padding: 24,
  },
  layout: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 18,
    alignItems: 'stretch',
  },
  brandPanel: {
    flex: 1.1,
    minWidth: 320,
    padding: 10,
    justifyContent: 'center',
  },
  brandIcon: {
    width: 58,
    height: 58,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  heroTitle: {
    fontSize: 44,
    lineHeight: 50,
    fontWeight: '900',
    marginBottom: 14,
  },
  heroText: {
    fontSize: 15,
    lineHeight: 23,
    maxWidth: 560,
    marginBottom: 18,
  },
  demoStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  demoLabel: {
    width: '100%',
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  demoPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  demoText: {
    fontSize: 11,
    fontWeight: '800',
  },
  formPanel: {
    flex: 0.9,
    minWidth: 340,
    borderWidth: 1,
    borderRadius: 8,
    padding: 22,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 18 },
  },
  segment: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 8,
    padding: 4,
    marginBottom: 18,
  },
  segmentButton: {
    flex: 1,
    borderRadius: 8,
    paddingVertical: 11,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '900',
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  field: {
    flex: 1,
    marginBottom: 14,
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
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 15,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
    marginBottom: 14,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '900',
  },
  message: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14,
  },
  primaryButton: {
    borderRadius: 8,
    paddingVertical: 15,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  primaryText: {
    color: '#071019',
    fontSize: 13,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
});
