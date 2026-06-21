import React, { useEffect, useMemo, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import type { ParamListBase } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Pressable, ScrollView, StyleSheet, Text, View, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  Boxes,
  ClipboardList,
  FileSpreadsheet,
  House,
  LogOut,
  MessageCircle,
  MessagesSquare,
  Moon,
  PackagePlus,
  ShieldCheck,
  Sun,
  TimerReset,
} from 'lucide-react-native';
import { AppDataProvider, useAppData, type EventId } from '../state/AppDataContext';
import { ThemeProvider, useBuilderTheme } from '../../theme/ThemeProvider';
import { MockArenaScreen } from '../../modules/mockMeet/MockArenaScreen';
import { ResultEntryScreen } from '../../modules/mockMeet/ResultEntryScreen';
import { TOURNAMENT_LEVELS, formatTournamentLevel, type TournamentLevel } from '../../modules/mockMeet/tournamentLevels';
import { AuthScreen } from '../../modules/auth/AuthScreen';
import { LogbookScreen } from '../../modules/logbook/LogbookScreen';
import { OrderRequestScreen } from '../../modules/orders/OrderRequestScreen';
import { OfficerDashboardScreen } from '../../modules/officer/OfficerDashboardScreen';
import { AiCoachScreen } from '../../modules/coach/AiCoachScreen';
import { MessagesScreen } from '../../modules/messages/MessagesScreen';
import { HomeScreen } from '../../modules/home/HomeScreen';

const Tab = createBottomTabNavigator<ParamListBase>();
const Stack = createNativeStackNavigator();

const EVENT_DESCRIPTIONS: Record<EventId, string> = {
  boomilever: 'Load, mass, tier, and construction evidence',
  bungee_drop: 'Drop heights, strike notes, and cord behavior',
  electric_vehicle: 'Distance, target time, can distance, and penalties',
  helicopter: 'Flight timing, logbook bonus, and trim notes',
  hovercraft: 'Complete runs, target time, bonus run, and violations',
  robot_tour: 'Route score, gates, bottles, contact, and stalls',
};

export function RootNavigator() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AppDataProvider>
          <RootContent />
        </AppDataProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function RootContent() {
  const { theme } = useBuilderTheme();
  const { currentUser } = useAppData();
  const privilegedUser = currentUser?.role === 'officer' || currentUser?.role === 'admin';
  const tabBarBackground =
    theme.mode === 'dark' ? 'rgba(16, 39, 61, 0.48)' : 'rgba(222, 242, 254, 0.56)';
  const tabBarBorder =
    theme.mode === 'dark' ? 'rgba(56, 189, 248, 0.32)' : 'rgba(14, 165, 233, 0.28)';
  const navigationTheme = useMemo(
    () => ({
      dark: theme.mode === 'dark',
      colors: {
        primary: theme.colors.accent,
        background: theme.colors.background,
        card: 'transparent',
        text: theme.colors.text,
        border: 'transparent',
        notification: theme.colors.accent,
      },
    }),
    [theme]
  );

  useEffect(() => {
    const webDocument = (globalThis as any).document;
    if (Platform.OS !== 'web' || !webDocument) return;
    webDocument.documentElement.style.background = theme.colors.background;
    webDocument.body.style.background = theme.colors.background;
    let style = webDocument.getElementById('builder-motion-style');
    if (!style) {
      style = webDocument.createElement('style');
      style.id = 'builder-motion-style';
      webDocument.head.appendChild(style);
    }
    style.textContent = `
      * {
        transition-property: background-color, border-color, color, box-shadow, opacity, transform, filter;
        transition-duration: 180ms;
        transition-timing-function: cubic-bezier(.2,.8,.2,1);
      }
      [role="button"], button, label {
        will-change: transform;
      }
      [role="button"]:hover, button:hover, label:hover {
        transform: translateY(-1px);
        filter: brightness(1.04);
      }
      [role="button"]:active, button:active, label:active {
        transform: translateY(0) scale(.99);
      }
      textarea, input {
        transition: border-color 180ms cubic-bezier(.2,.8,.2,1), box-shadow 180ms cubic-bezier(.2,.8,.2,1);
      }
      textarea:focus, input:focus {
        outline: none;
        box-shadow: 0 0 0 3px rgba(56,189,248,.18);
      }
    `;
  }, [theme.colors.background]);

  if (!currentUser) {
    return <AuthScreen />;
  }

  return (
    <View
      style={[
        styles.appContainer,
        {
          backgroundColor: theme.colors.background,
          ...(Platform.OS === 'web'
            ? ({
                backgroundImage:
                  'linear-gradient(135deg, rgba(56,189,248,0.10), rgba(7,11,20,0.00) 38%, rgba(125,211,252,0.08))',
              } as Record<string, unknown>)
            : {}),
        },
      ]}
    >
      <NavigationContainer theme={navigationTheme}>
        <TopBar />
        <Tab.Navigator
          sceneContainerStyle={[styles.sceneContainer, Platform.OS === 'web' && styles.sceneContainerWeb]}
          screenOptions={{
            headerShown: false,
            tabBarStyle: {
              position: 'absolute',
              left: 14,
              right: 14,
              bottom: 14,
              backgroundColor: tabBarBackground,
              borderTopColor: 'transparent',
              borderTopWidth: 0,
              borderColor: tabBarBorder,
              borderWidth: 1,
              height: 72,
              borderRadius: 8,
              paddingBottom: 8,
              paddingTop: 8,
              shadowColor: '#000',
              shadowOpacity: theme.mode === 'dark' ? 0.34 : 0.12,
              shadowRadius: 28,
              shadowOffset: { width: 0, height: 10 },
              overflow: 'hidden',
              ...(Platform.OS === 'web'
                ? ({
                    backdropFilter: 'blur(24px) saturate(1.45)',
                    WebkitBackdropFilter: 'blur(24px) saturate(1.45)',
                    boxShadow: theme.mode === 'dark'
                      ? 'inset 0 1px 0 rgba(255,255,255,0.12), 0 18px 48px rgba(0, 0, 0, 0.34)'
                      : '0 16px 44px rgba(15, 23, 42, 0.12)',
                  } as Record<string, unknown>)
                : {}),
            },
            tabBarActiveTintColor: theme.colors.accent,
            tabBarInactiveTintColor: theme.colors.textMuted,
            tabBarLabelStyle: {
              fontWeight: '800',
              fontSize: 11,
              fontFamily: theme.typography.fontFamily,
            },
          }}
        >
          <Tab.Screen
            name="Home"
            component={HomeScreen}
            options={{
              tabBarLabel: 'Home',
              tabBarIcon: ({ color, size }) => <House color={color} size={size} />,
            }}
          />
          {!privilegedUser ? (
            <Tab.Screen
              name="MockMeet"
              component={MockMeetNavigator}
              options={{
                tabBarLabel: 'Mock Meet',
                tabBarIcon: ({ color, size }) => <TimerReset color={color} size={size} />,
              }}
            />
          ) : null}
          {!privilegedUser ? (
            <Tab.Screen
              name="Coach"
              component={AiCoachScreen}
              options={{
                tabBarLabel: 'AI Coach',
                tabBarIcon: ({ color, size }) => <MessageCircle color={color} size={size} />,
              }}
            />
          ) : null}
          <Tab.Screen
            name="Messages"
            component={MessagesScreen}
            options={{
              tabBarLabel: 'Messages',
              tabBarIcon: ({ color, size }) => <MessagesSquare color={color} size={size} />,
            }}
          />
          <Tab.Screen
            name="Logbook"
            component={LogbookScreen}
            options={{
              tabBarLabel: 'Logs',
              tabBarIcon: ({ color, size }) => <ClipboardList color={color} size={size} />,
            }}
          />
          <Tab.Screen
            name="Orders"
            component={OrderRequestScreen}
            options={{
              tabBarLabel: 'Orders',
              tabBarIcon: ({ color, size }) => <PackagePlus color={color} size={size} />,
            }}
          />
          {privilegedUser ? (
            <Tab.Screen
              name="Officer"
              component={OfficerDashboardScreen}
              options={{
                tabBarLabel: 'Officer',
                tabBarIcon: ({ color, size }) => <ShieldCheck color={color} size={size} />,
              }}
            />
          ) : null}
        </Tab.Navigator>
      </NavigationContainer>
    </View>
  );
}

function MockMeetNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }}>
      <Stack.Screen name="EventSelect" component={MockMeetEventSelect} />
      <Stack.Screen name="MockArena" component={MockArenaScreen} />
      <Stack.Screen name="ResultEntry" component={ResultEntryScreen} />
    </Stack.Navigator>
  );
}

function MockMeetEventSelect({ navigation }: any) {
  const { theme } = useBuilderTheme();
  const { events, currentUser } = useAppData();
  const [tournamentLevel, setTournamentLevel] = useState<TournamentLevel>('regionals');

  return (
    <ScrollView contentContainerStyle={[styles.selectContainer, { backgroundColor: theme.colors.background }]}>
      <View style={styles.selectShell}>
        <View style={[styles.heroPanel, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
          <View style={styles.heroTop}>
            <View style={styles.heroCopy}>
              <Text style={[styles.eyebrow, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>Simulation Lab</Text>
              <Text style={[styles.title, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>Mock Meet</Text>
              <Text style={[styles.subtitle, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
                Generate a practice scenario, run the clock, submit evidence-backed results, and send the scored log to your member record.
              </Text>
            </View>
            <View style={[styles.heroStatus, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              <Text style={[styles.statusNumber, { color: theme.colors.text, fontFamily: theme.typography.monoFamily }]}>
                {currentUser?.events.length ?? 0}
              </Text>
              <Text style={[styles.statusLabel, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
                registered events
              </Text>
            </View>
          </View>

          <View style={styles.statRow}>
            <StatPill icon={<Boxes size={14} color={theme.colors.accent} />} label="6 build events" />
            <StatPill icon={<TimerReset size={14} color={theme.colors.accent} />} label="Clocked scenarios" />
            <StatPill icon={<FileSpreadsheet size={14} color={theme.colors.accent} />} label="Sheets-ready logs" />
          </View>

          <View style={styles.levelSection}>
            <Text style={[styles.levelLabel, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
              Tournament Level
            </Text>
            <View style={styles.levelRow}>
              {TOURNAMENT_LEVELS.map((level) => {
                const selected = level.id === tournamentLevel;
                return (
                  <Pressable
                    key={level.id}
                    onPress={() => setTournamentLevel(level.id)}
                    style={[
                      styles.levelChip,
                      {
                        backgroundColor: selected ? theme.colors.accent : theme.colors.surface,
                        borderColor: selected ? theme.colors.accent : theme.colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.levelChipText,
                        {
                          color: selected ? '#08110f' : theme.colors.text,
                          fontFamily: theme.typography.fontFamily,
                        },
                      ]}
                    >
                      {level.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        <View style={styles.eventGrid}>
          {events.map((event) => (
            <EventCard
              key={event.id}
              eventId={event.id}
              label={event.label}
              tag={event.tag}
              desc={EVENT_DESCRIPTIONS[event.id]}
              tournamentLevel={tournamentLevel}
              registered={Boolean(currentUser?.events.includes(event.id))}
              onPress={() => navigation.navigate('MockArena', { eventId: event.id, tournamentLevel })}
            />
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

function EventCard({
  label,
  desc,
  tag,
  tournamentLevel,
  registered,
  onPress,
}: {
  eventId: EventId;
  label: string;
  desc: string;
  tag: string;
  tournamentLevel: TournamentLevel;
  registered: boolean;
  onPress: () => void;
}) {
  const { theme } = useBuilderTheme();
  const [hovered, setHovered] = useState(false);

  return (
    <Pressable
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={[
        styles.eventCard,
        {
          backgroundColor: hovered ? theme.colors.surfaceHover : theme.colors.card,
          borderColor: hovered ? theme.colors.accent : theme.colors.border,
          ...(Platform.OS === 'web' ? { cursor: 'pointer' } as any : {}),
        },
      ]}
    >
      <View style={styles.eventCardTop}>
        <View style={[styles.eventIconBox, { backgroundColor: theme.colors.accentGlow, borderColor: theme.colors.border }]}>
          <Boxes color={theme.colors.accent} size={24} />
        </View>
        <View style={[styles.eventTag, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <Text style={[styles.eventTagText, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>
            {registered ? 'Mine' : tag}
          </Text>
        </View>
      </View>
      <Text style={[styles.eventLabel, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{label}</Text>
      <Text style={[styles.eventDesc, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>{desc}</Text>
      <Text style={[styles.eventMeta, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
        {formatTournamentLevel(tournamentLevel)}
      </Text>
      <Text style={[styles.eventAction, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>Open arena</Text>
    </Pressable>
  );
}

function StatPill({ icon, label }: { icon: React.ReactNode; label: string }) {
  const { theme } = useBuilderTheme();
  return (
    <View style={[styles.statPill, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      {icon}
      <Text style={[styles.statPillText, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{label}</Text>
    </View>
  );
}

function TopBar() {
  const { theme, toggleMode } = useBuilderTheme();
  const { currentUser, signOut } = useAppData();
  const [hoveredTheme, setHoveredTheme] = useState(false);
  const [hoveredOut, setHoveredOut] = useState(false);

  return (
    <View style={[styles.topBar, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      <View style={styles.userBlock}>
        <Text style={[styles.userName, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{currentUser?.name}</Text>
        <Text style={[styles.userRole, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>{currentUser?.role}</Text>
      </View>
      <Pressable
        onPress={toggleMode}
        onHoverIn={() => setHoveredTheme(true)}
        onHoverOut={() => setHoveredTheme(false)}
        style={[
          styles.iconButton,
          {
            backgroundColor: hoveredTheme ? theme.colors.surfaceHover : theme.colors.card,
            borderColor: theme.colors.border,
          },
        ]}
      >
        {theme.mode === 'dark' ? <Sun color={theme.colors.text} size={18} /> : <Moon color={theme.colors.text} size={18} />}
      </Pressable>
      <Pressable
        onPress={signOut}
        onHoverIn={() => setHoveredOut(true)}
        onHoverOut={() => setHoveredOut(false)}
        style={[
          styles.iconButton,
          {
            backgroundColor: hoveredOut ? theme.colors.surfaceHover : theme.colors.card,
            borderColor: theme.colors.border,
          },
        ]}
      >
        <LogOut color={theme.colors.text} size={18} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  appContainer: {
    flex: 1,
    width: '100%',
    ...(Platform.OS === 'web' && ({ minHeight: '100vh' } as Record<string, unknown>)),
  },
  sceneContainer: {
    flex: 1,
    paddingBottom: 90,
  },
  sceneContainerWeb: {
    minHeight: '60vh',
  } as Record<string, unknown>,
  topBar: {
    position: 'absolute',
    top: Platform.OS === 'web' ? 12 : 42,
    right: 14,
    zIndex: 30,
    borderWidth: 1,
    borderRadius: 8,
    padding: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  userBlock: {
    paddingHorizontal: 8,
  },
  userName: {
    fontSize: 12,
    fontWeight: '900',
  },
  userRole: {
    fontSize: 11,
    textTransform: 'capitalize',
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectContainer: {
    flexGrow: 1,
    padding: 22,
    paddingTop: 52,
    paddingBottom: 112,
  },
  selectShell: {
    width: '100%',
    maxWidth: 1100,
    alignSelf: 'center',
  },
  heroPanel: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 22,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
  },
  heroTop: {
    flexDirection: 'row',
    gap: 16,
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  heroCopy: {
    flex: 1,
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
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  heroStatus: {
    minWidth: 150,
    borderWidth: 1,
    borderRadius: 8,
    padding: 14,
  },
  statusNumber: {
    fontSize: 28,
    fontWeight: '900',
    marginBottom: 2,
  },
  statusLabel: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  statRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 16,
  },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  statPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  levelSection: {
    marginTop: 16,
  },
  levelLabel: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
    marginBottom: 9,
  },
  levelRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
  },
  levelChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  levelChipText: {
    fontSize: 12,
    fontWeight: '900',
  },
  eventGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  eventCard: {
    flexGrow: 1,
    flexBasis: 300,
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
  },
  eventCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 16,
  },
  eventIconBox: {
    width: 48,
    height: 48,
    borderWidth: 1,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventTag: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  eventTagText: {
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  eventLabel: {
    fontSize: 18,
    fontWeight: '900',
    marginBottom: 6,
  },
  eventDesc: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 10,
  },
  eventMeta: {
    fontSize: 12,
    marginBottom: 12,
  },
  eventAction: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
});
