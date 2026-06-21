import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { ArrowLeft, Camera, CheckCircle2, Cpu, Flag, Pause, Play, Ruler, TimerReset } from 'lucide-react-native';
import { useBuilderTheme } from '../../theme/ThemeProvider';
import { ScenarioGenerator } from './ScenarioGenerator';
import { formatTournamentLevel, type TournamentLevel } from './tournamentLevels';
import { analyzeDimensionImage, type AiDimensionResponse } from '../coach/geminiCoachClient';
import type { EventId } from '../../app/state/AppDataContext';

export function MockArenaScreen({ route, navigation }: any) {
  const { theme } = useBuilderTheme();
  const [phase, setPhase] = useState<'impound' | 'scenario' | 'setup' | 'run'>('impound');
  const eventId = route?.params?.eventId || 'robot_tour';
  const tournamentLevel: TournamentLevel = route?.params?.tournamentLevel || 'regionals';
  const [timeLeft, setTimeLeft] = useState(0);
  const [isActive, setIsActive] = useState(false);
  const [photoEvidenceName, setPhotoEvidenceName] = useState('');
  const [dimensionPhotoName, setDimensionPhotoName] = useState('');
  const [dimensionImageBase64, setDimensionImageBase64] = useState('');
  const [dimensionMimeType, setDimensionMimeType] = useState('image/jpeg');
  const [dimensionCheck, setDimensionCheck] = useState<AiDimensionResponse | null>(null);
  const [dimensionMessage, setDimensionMessage] = useState('');
  const [dimensionLoading, setDimensionLoading] = useState(false);
  const [buildReady, setBuildReady] = useState(false);
  const requiredDate = useMemo(
    () => new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }),
    []
  );

  const scenarioSeed = useMemo(() => Math.floor(Math.random() * 100000), []);
  const fade = useRef(new Animated.Value(0)).current;
  const lift = useRef(new Animated.Value(8)).current;

  const cfg = ({
    boomilever: { setup: 6 * 60, run: 0, title: 'Boomilever' },
    bungee_drop: { setup: 3 * 60, run: 7 * 60, title: 'Bungee Drop' },
    electric_vehicle: { setup: 8 * 60, run: 0, title: 'Electric Vehicle' },
    helicopter: { setup: 10 * 60, run: 0, title: 'Helicopter' },
    hovercraft: { setup: 8 * 60, run: 0, title: 'Hovercraft' },
    robot_tour: { setup: 10 * 60, run: 8 * 60, title: 'Robot Tour' },
  } as Record<string, { setup: number; run: number; title: string }>)[eventId] || {
    setup: 5 * 60,
    run: 5 * 60,
    title: 'Event',
  };
  const preRunDimension = useMemo(
    () =>
      dimensionCheck
        ? {
            photoLabel: dimensionPhotoName,
            requiredDate,
            ...dimensionCheck,
          }
        : null,
    [dimensionCheck, dimensionPhotoName, requiredDate]
  );

  const finishToResultEntry = useCallback(() => {
    navigation.replace('ResultEntry', { eventId, tournamentLevel, scenarioSeed, preRunDimension });
  }, [eventId, navigation, preRunDimension, scenarioSeed, tournamentLevel]);

  useEffect(() => {
    fade.setValue(0);
    lift.setValue(8);
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 240, useNativeDriver: true }),
      Animated.spring(lift, { toValue: 0, tension: 65, friction: 10, useNativeDriver: true }),
    ]).start();
  }, [fade, lift, phase]);

  useEffect(() => {
    let iv: NodeJS.Timeout;
    if (isActive && timeLeft > 0) {
      iv = setInterval(() => setTimeLeft((t) => t - 1), 1000);
    } else if (isActive && timeLeft === 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      setIsActive(false);
      if (phase === 'setup' && cfg.run > 0) {
        setPhase('run');
        setTimeLeft(cfg.run);
        setIsActive(true);
      } else {
        finishToResultEntry();
      }
    }
    return () => clearInterval(iv);
  }, [cfg.run, finishToResultEntry, isActive, phase, timeLeft]);

  const fmt = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remaining = seconds % 60;
    return `${minutes}:${remaining < 10 ? '0' : ''}${remaining}`;
  };

  const goSetup = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setPhase('setup');
    setTimeLeft(cfg.setup);
    setIsActive(true);
  }, [cfg.setup]);

  const goRun = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setPhase('run');
    setTimeLeft(cfg.run);
    setIsActive(true);
  }, [cfg.run]);

  const handleDimensionFile = (file: any) => {
    if (!file) return;
    if (file.size > 4_500_000) {
      setDimensionMessage('Choose an image under 4.5 MB for the pre-run dimension check.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setDimensionImageBase64(String(reader.result || ''));
      setDimensionMimeType(file.type || 'image/jpeg');
      setDimensionPhotoName(file.name);
      setDimensionCheck(null);
      setDimensionMessage(`Selected ${file.name}. The image must include a paper showing ${requiredDate}.`);
    };
    reader.onerror = () => {
      setDimensionMessage('Could not read that image file. Try a JPG or PNG.');
    };
    reader.readAsDataURL(file);
  };

  const runDimensionCheck = async () => {
    if (!dimensionImageBase64) {
      setDimensionMessage(`Attach a dimension photo first. It must include a paper showing ${requiredDate}.`);
      return;
    }

    setDimensionLoading(true);
    setDimensionMessage('Gemini is checking dimensions and the current-date paper...');
    try {
      const result = await analyzeDimensionImage({
        eventId: eventId as EventId,
        eventLabel: cfg.title,
        imageBase64: dimensionImageBase64,
        mimeType: dimensionMimeType,
        currentDate: requiredDate,
        notes: `Require a visible paper/card showing ${requiredDate}. If the date is missing or different, flag this impound evidence.`,
      });
      const flaggedResult = result.currentDateConfirmed ? result : { ...result, status: 'flagged' as const };
      setDimensionCheck(flaggedResult);
      setDimensionMessage(
        `${flaggedResult.status.replace('_', ' ')}: ${flaggedResult.summary} Date: ${flaggedResult.dateAssessment}`
      );
    } catch (error) {
      setDimensionMessage(error instanceof Error ? error.message : 'Gemini dimension check failed.');
    } finally {
      setDimensionLoading(false);
    }
  };

  const animatedStyle = {
    opacity: fade,
    transform: [{ translateY: lift }],
  };
  const urgent = timeLeft <= 30 && isActive;

  if (phase === 'impound') {
    return (
      <Animated.ScrollView style={animatedStyle} contentContainerStyle={[styles.page, { backgroundColor: theme.colors.background }]}>
        <NavBack navigation={navigation} />
        <HeaderBlock title="Digital Impound" subtitle={`${cfg.title} / ${formatTournamentLevel(tournamentLevel)}`} />

        <View style={styles.cardStack}>
          {Platform.OS === 'web' ? (
            <PrepFileCard
              icon={<Camera color={theme.colors.accent} size={22} />}
              title="Photo Evidence"
              desc="Capture the ready-to-run build before you generate the scenario."
              selected={Boolean(photoEvidenceName)}
              selectedLabel={photoEvidenceName ? `Attached: ${photoEvidenceName}` : 'Click to attach photo evidence'}
              accept="image/*"
              onFile={(file) => setPhotoEvidenceName(file.name)}
            />
          ) : (
            <PrepCard
              icon={<Camera color={theme.colors.accent} size={22} />}
              title="Photo Evidence"
              desc="Capture the ready-to-run build before you generate the scenario."
              selected={Boolean(photoEvidenceName)}
              selectedLabel={photoEvidenceName || 'Tap after capturing evidence'}
              onPress={() => setPhotoEvidenceName(photoEvidenceName ? '' : 'Photo evidence ready')}
            />
          )}
          <PrepCard
            icon={<Ruler color={theme.colors.accent} size={22} />}
            title="AI Dimension Check"
            desc={`Attach a build photo with a paper showing ${requiredDate}; Gemini checks dimensions and date proof before the run.`}
            selected={Boolean(dimensionCheck)}
            selectedLabel={
              dimensionCheck
                ? `${dimensionCheck.status.replace('_', ' ')} / date ${dimensionCheck.currentDateConfirmed ? 'confirmed' : 'flagged'}`
                : dimensionPhotoName
                  ? `Attached: ${dimensionPhotoName}`
                  : 'Attach photo, then run Gemini check'
            }
            onPress={() => setDimensionMessage(`Attach a photo below, then run Gemini. Required date: ${requiredDate}.`)}
          />
          {Platform.OS === 'web' ? (
            <View style={[styles.dimensionCheckPanel, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              <PrepFileInlineButton label="Attach dimension photo" accept="image/*" onFile={handleDimensionFile} />
              <Pressable
                onPress={runDimensionCheck}
                disabled={dimensionLoading}
                style={[
                  styles.dimensionRunButton,
                  {
                    backgroundColor: dimensionLoading ? theme.colors.surfaceHover : theme.colors.accent,
                    borderColor: dimensionLoading ? theme.colors.border : theme.colors.accent,
                  },
                ]}
              >
                {dimensionLoading ? <ActivityIndicator color={theme.colors.textMuted} /> : null}
                <Text style={[styles.dimensionRunText, { color: dimensionLoading ? theme.colors.textMuted : '#071019', fontFamily: theme.typography.fontFamily }]}>
                  {dimensionLoading ? 'Checking...' : 'Run Gemini Date + Dimension Check'}
                </Text>
              </Pressable>
              {dimensionMessage ? (
                <Text style={[styles.dimensionMessage, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
                  {dimensionMessage}
                </Text>
              ) : null}
            </View>
          ) : null}
          <PrepCard
            icon={<Cpu color={theme.colors.accent} size={22} />}
            title="Build Ready"
            desc="Confirm code, batteries, logbook, and hardware match the run you plan to submit."
            selected={buildReady}
            selectedLabel={buildReady ? 'Build checklist confirmed' : 'Click to confirm build readiness'}
            onPress={() => setBuildReady((value) => !value)}
          />
        </View>

        <PrimaryButton label="Generate Scenario" accent={theme.colors.accent} onPress={() => {
          if (!dimensionCheck) {
            setDimensionMessage(`Run the Gemini date + dimension check first. The photo must show ${requiredDate}.`);
            return;
          }
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          setPhase('scenario');
        }} />
      </Animated.ScrollView>
    );
  }

  if (phase === 'scenario') {
    return (
      <Animated.ScrollView style={animatedStyle} contentContainerStyle={[styles.pageCentered, { backgroundColor: theme.colors.background }]}>
        <NavBack navigation={navigation} />
        <HeaderBlock title="Scenario Preview" subtitle={`Seed ${scenarioSeed} / ${cfg.title} / ${formatTournamentLevel(tournamentLevel)}`} />

        <View style={[styles.surfacePanel, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
          <View style={styles.panelTopRow}>
            <View>
              <Text style={[styles.panelEyebrow, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>Competition View</Text>
              <Text style={[styles.panelTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>Course Ready</Text>
            </View>
            <InfoChip label={`${cfg.setup} sec setup`} />
          </View>
          <ScenarioGenerator eventId={eventId} seed={scenarioSeed} tournamentLevel={tournamentLevel} />
        </View>

        <PrimaryButton label="Start Clock" accent={theme.colors.accent} onPress={cfg.setup > 0 ? goSetup : goRun} />
      </Animated.ScrollView>
    );
  }

  return (
    <Animated.ScrollView style={animatedStyle} contentContainerStyle={[styles.pageCentered, { backgroundColor: theme.colors.background }]}>
      <NavBack navigation={navigation} />

      <View style={[styles.surfacePanel, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
        <View style={styles.timerHeader}>
          <View>
            <Text style={[styles.panelEyebrow, { color: urgent ? theme.colors.danger : theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>
              {phase === 'setup' ? 'Setup Window' : 'Run Window'}
            </Text>
            <Text style={[styles.panelTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{cfg.title}</Text>
          </View>
          <View
            style={[
              styles.badge,
              {
                backgroundColor: urgent ? theme.colors.danger + '18' : theme.colors.accentGlow,
                borderColor: urgent ? theme.colors.danger : theme.colors.accent,
              },
            ]}
          >
            <Text style={[styles.badgeText, { color: urgent ? theme.colors.danger : theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>
              {phase === 'setup' ? 'SETUP' : 'COMPETE'}
            </Text>
          </View>
        </View>

        <Text
          style={[
            styles.timerText,
            {
              color: urgent ? theme.colors.danger : theme.colors.text,
              fontFamily: theme.typography.monoFamily,
            },
          ]}
        >
          {fmt(timeLeft)}
        </Text>

        <View style={styles.inlineStats}>
          <InfoChip label={isActive ? 'Clock running' : 'Clock paused'} />
          <InfoChip label={`Seed ${scenarioSeed}`} />
          <InfoChip label={formatTournamentLevel(tournamentLevel)} />
        </View>

        <ScenarioGenerator eventId={eventId} seed={scenarioSeed} compact tournamentLevel={tournamentLevel} />
      </View>

      <View style={styles.controls}>
        <PrimaryButton
          label={isActive ? 'Pause' : 'Resume'}
          accent="transparent"
          border={theme.colors.accent}
          textColor={theme.colors.accent}
          icon={isActive ? <Pause color={theme.colors.accent} size={17} /> : <Play color={theme.colors.accent} size={17} />}
          onPress={() => {
            Haptics.selectionAsync();
            setIsActive(!isActive);
          }}
        />
        {phase === 'setup' && <PrimaryButton label="Start Run" accent={theme.colors.accent} icon={<TimerReset color="#08110f" size={17} />} onPress={goRun} />}
        {phase === 'run' ? (
          <PrimaryButton
            label="Finish"
            accent={theme.colors.success}
            icon={<Flag color="#08110f" size={17} />}
            onPress={() => {
              setIsActive(false);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              finishToResultEntry();
            }}
          />
        ) : null}
      </View>
    </Animated.ScrollView>
  );
}

function HeaderBlock({ title, subtitle }: { title: string; subtitle: string }) {
  const { theme } = useBuilderTheme();
  return (
    <View style={styles.headerBlock}>
      <Text style={[styles.bigTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{title}</Text>
      <Text style={[styles.muted, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>{subtitle}</Text>
    </View>
  );
}

function NavBack({ navigation }: any) {
  const { theme } = useBuilderTheme();
  return (
    <View style={styles.navWrap}>
      <Pressable
        onPress={() => navigation.goBack()}
        style={[
          styles.backBtn,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
            ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
          },
        ]}
      >
        <ArrowLeft color={theme.colors.accent} size={16} />
        <Text style={[styles.backText, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>Back</Text>
      </Pressable>
    </View>
  );
}

function PrepCard({
  icon,
  title,
  desc,
  selected,
  selectedLabel,
  onPress,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  selected?: boolean;
  selectedLabel?: string;
  onPress?: () => void;
}) {
  const { theme } = useBuilderTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.prepCard,
        {
          backgroundColor: selected ? theme.colors.accentGlow : theme.colors.card,
          borderColor: selected ? theme.colors.accent : theme.colors.border,
          ...(Platform.OS === 'web' ? ({ cursor: 'pointer', backdropFilter: 'blur(18px) saturate(1.35)' } as any) : {}),
        },
      ]}
    >
      <View style={[styles.prepIcon, { backgroundColor: theme.colors.accentGlow, borderColor: selected ? theme.colors.accent : theme.colors.border }]}>
        {icon}
      </View>
      <View style={styles.prepCopy}>
        <Text style={[styles.prepTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{title}</Text>
        <Text style={[styles.prepDesc, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>{desc}</Text>
        {selectedLabel ? (
          <View style={styles.prepStatusRow}>
            {selected ? <CheckCircle2 color={theme.colors.accent} size={14} /> : null}
            <Text style={[styles.prepStatus, { color: selected ? theme.colors.accent : theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
              {selectedLabel}
            </Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

function PrepFileCard({
  icon,
  title,
  desc,
  selected,
  selectedLabel,
  accept,
  onFile,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  selected: boolean;
  selectedLabel: string;
  accept: string;
  onFile: (file: any) => void;
}) {
  const { theme } = useBuilderTheme();

  return React.createElement(
    'label' as any,
    {
      style: {
        alignItems: 'center',
        background: selected ? theme.colors.accentGlow : theme.colors.card,
        border: `1px solid ${selected ? theme.colors.accent : theme.colors.border}`,
        borderRadius: 8,
        boxSizing: 'border-box',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.10)',
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'row',
        gap: 12,
        padding: 16,
        width: '100%',
        backdropFilter: 'blur(18px) saturate(1.35)',
        WebkitBackdropFilter: 'blur(18px) saturate(1.35)',
      },
    },
    [
      React.createElement(
        'div',
        {
          key: 'icon',
          style: {
            alignItems: 'center',
            background: theme.colors.accentGlow,
            border: `1px solid ${selected ? theme.colors.accent : theme.colors.border}`,
            borderRadius: 8,
            display: 'flex',
            height: 46,
            justifyContent: 'center',
            width: 46,
            flex: '0 0 auto',
          },
        },
        icon
      ),
      React.createElement(
        'div',
        { key: 'copy', style: { flex: 1, minWidth: 0 } },
        [
          React.createElement('div', {
            key: 'title',
            style: {
              color: theme.colors.text,
              fontFamily: theme.typography.fontFamily,
              fontSize: 16,
              fontWeight: 900,
              marginBottom: 4,
            },
            children: title,
          }),
          React.createElement('div', {
            key: 'desc',
            style: {
              color: theme.colors.textMuted,
              fontFamily: theme.typography.fontFamily,
              fontSize: 13,
              lineHeight: '19px',
            },
            children: desc,
          }),
          React.createElement('div', {
            key: 'status',
            style: {
              color: selected ? theme.colors.accent : theme.colors.textMuted,
              fontFamily: theme.typography.fontFamily,
              fontSize: 12,
              fontWeight: 900,
              marginTop: 8,
            },
            children: selectedLabel,
          }),
        ]
      ),
      React.createElement('input' as any, {
        key: 'input',
        type: 'file',
        accept,
        onChange: (event: any) => {
          const file = event?.target?.files?.[0];
          if (file) onFile(file);
          event.target.value = '';
        },
        style: { display: 'none' },
      }),
    ]
  );
}

function PrepFileInlineButton({
  label,
  accept,
  onFile,
}: {
  label: string;
  accept: string;
  onFile: (file: any) => void;
}) {
  const { theme } = useBuilderTheme();
  if (Platform.OS !== 'web') return null;

  return React.createElement(
    'label' as any,
    {
      style: {
        alignItems: 'center',
        background: theme.colors.card,
        border: `1px solid ${theme.colors.border}`,
        borderRadius: 8,
        boxSizing: 'border-box',
        color: theme.colors.text,
        cursor: 'pointer',
        display: 'flex',
        fontFamily: theme.typography.fontFamily,
        fontSize: 12,
        fontWeight: 900,
        justifyContent: 'center',
        padding: '11px 12px',
        textTransform: 'uppercase',
        width: '100%',
      },
    },
    [
      label,
      React.createElement('input' as any, {
        key: 'input',
        type: 'file',
        accept,
        onChange: (event: any) => {
          const file = event?.target?.files?.[0];
          if (file) onFile(file);
          event.target.value = '';
        },
        style: { display: 'none' },
      }),
    ]
  );
}

function InfoChip({ label }: { label: string }) {
  const { theme } = useBuilderTheme();
  return (
    <View style={[styles.infoChip, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      <Text style={[styles.infoChipText, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{label}</Text>
    </View>
  );
}

function PrimaryButton({
  label,
  accent,
  border,
  textColor,
  icon,
  onPress,
}: {
  label: string;
  accent: string;
  border?: string;
  textColor?: string;
  icon?: React.ReactNode;
  onPress: () => void;
}) {
  const { theme } = useBuilderTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.btn,
        {
          backgroundColor: accent,
          borderColor: border || accent,
          borderWidth: border ? 1 : 0,
          ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
        },
      ]}
    >
      {icon}
      <Text style={[styles.btnText, { color: textColor || (accent === 'transparent' ? theme.colors.text : '#08110f'), fontFamily: theme.typography.fontFamily }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    padding: 22,
    paddingTop: 52,
    paddingBottom: 112,
    alignItems: 'center',
  },
  pageCentered: {
    flexGrow: 1,
    padding: 22,
    paddingTop: 52,
    paddingBottom: 112,
    alignItems: 'center',
  },
  navWrap: {
    width: '100%',
    maxWidth: 980,
    marginBottom: 10,
  },
  backBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  backText: {
    fontSize: 13,
    fontWeight: '900',
  },
  headerBlock: {
    width: '100%',
    maxWidth: 980,
    marginBottom: 16,
  },
  bigTitle: {
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: 0,
    marginBottom: 5,
  },
  muted: {
    fontSize: 14,
    lineHeight: 20,
  },
  cardStack: {
    width: '100%',
    maxWidth: 980,
    gap: 10,
    marginBottom: 18,
  },
  prepCard: {
    width: '100%',
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  prepIcon: {
    width: 46,
    height: 46,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prepCopy: {
    flex: 1,
  },
  prepTitle: {
    fontSize: 16,
    fontWeight: '900',
    marginBottom: 4,
  },
  prepDesc: {
    fontSize: 13,
    lineHeight: 19,
  },
  prepStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  prepStatus: {
    fontSize: 12,
    fontWeight: '900',
  },
  dimensionCheckPanel: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    gap: 9,
  },
  dimensionRunButton: {
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 11,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  dimensionRunText: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  dimensionMessage: {
    fontSize: 12,
    lineHeight: 18,
  },
  surfacePanel: {
    width: '100%',
    maxWidth: 980,
    borderWidth: 1,
    borderRadius: 8,
    padding: 18,
    marginBottom: 16,
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(20px) saturate(1.35)',
          WebkitBackdropFilter: 'blur(20px) saturate(1.35)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.10), 0 18px 48px rgba(0,0,0,0.20)',
        } as Record<string, unknown>)
      : {}),
  },
  panelTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  panelEyebrow: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  panelTitle: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 0,
  },
  timerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  badge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0,
  },
  timerText: {
    fontSize: 78,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    letterSpacing: 0,
    marginVertical: 4,
    textAlign: 'center',
  },
  inlineStats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
    marginBottom: 10,
  },
  infoChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  infoChipText: {
    fontSize: 12,
    fontWeight: '800',
  },
  controls: {
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  btn: {
    paddingVertical: 14,
    paddingHorizontal: 22,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 148,
    flexDirection: 'row',
    gap: 8,
  },
  btnText: {
    fontWeight: '900',
    fontSize: 13,
    letterSpacing: 0,
    textTransform: 'uppercase',
  },
});
