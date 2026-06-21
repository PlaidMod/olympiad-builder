import React, { useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useBuilderTheme } from '../../theme/ThemeProvider';
import { calculateScore } from '../../utils/ScoreCalculator';
import {
  generateBungeeDropScenarioData,
  generateElectricVehicleScenarioData,
  generateHovercraftScenarioData,
  generateRobotTourTrackData,
} from './ScenarioGenerator';
import { formatTournamentLevel, type TournamentLevel } from './tournamentLevels';
import { useAppData, type DimensionEstimate, type EventId, type RunEvidence, type VerificationStatus } from '../../app/state/AppDataContext';
import { generateBuildInsight, makeDimensionVerification } from '../insights/buildInsights';

function parseNumber(value: string) {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function buildEvidence({
  eventId,
  partnerId,
  partnerName,
  videoUri,
  videoFileName,
  notes,
  dimensionPhotoUri,
  lengthCm,
  widthCm,
  heightCm,
  confidencePercent,
  dateProofStatus,
  dateProofText,
  dateProofSummary,
}: {
  eventId: EventId;
  partnerId: string;
  partnerName: string;
  videoUri: string;
  videoFileName: string;
  notes: string;
  dimensionPhotoUri: string;
  lengthCm: string;
  widthCm: string;
  heightCm: string;
  confidencePercent: string;
  dateProofStatus?: VerificationStatus;
  dateProofText?: string;
  dateProofSummary?: string;
}): RunEvidence {
  const length = parseNumber(lengthCm);
  const width = parseNumber(widthCm);
  const height = parseNumber(heightCm);
  const confidenceRaw = parseNumber(confidencePercent);
  const confidence = Math.max(0, Math.min(1, (confidenceRaw ?? 0) > 1 ? (confidenceRaw ?? 0) / 100 : confidenceRaw ?? 0));
  const dimensions: DimensionEstimate | undefined =
    length && width && height
      ? {
          lengthCm: length,
          widthCm: width,
          heightCm: height,
          confidence: confidence || 0.5,
          source: dimensionPhotoUri.trim() ? 'camera_ai_estimate' : 'manual_estimate',
        }
      : undefined;

  const base = {
    partnerId: partnerId.trim() || undefined,
    partnerName: partnerName.trim() || undefined,
    videoUri: videoUri.trim() || undefined,
    videoFileName: videoFileName.trim() || undefined,
    notes: notes.trim() || undefined,
    dimensionPhotoUri: dimensionPhotoUri.trim() || undefined,
    dateProofStatus,
    dateProofText,
    dateProofSummary,
    dimensions,
  };
  const verification = makeDimensionVerification(eventId, base);
  return { ...base, ...verification };
}

export function ResultEntryScreen({ route, navigation }: any) {
  const { theme } = useBuilderTheme();
  const { addRunLog, currentUser, getEventLabel, members, runLogs } = useAppData();
  const eventId = route?.params?.eventId || 'robot_tour';
  const tournamentLevel: TournamentLevel = route?.params?.tournamentLevel || 'regionals';
  const scenarioSeed: number | undefined = route?.params?.scenarioSeed;
  const preRunDimension = route?.params?.preRunDimension;

  const robotTrackData =
    eventId === 'robot_tour' && typeof scenarioSeed === 'number'
      ? generateRobotTourTrackData(scenarioSeed, tournamentLevel)
      : null;
  const electricVehicleData =
    eventId === 'electric_vehicle' && typeof scenarioSeed === 'number'
      ? generateElectricVehicleScenarioData(scenarioSeed, tournamentLevel)
      : null;
  const hovercraftData =
    eventId === 'hovercraft' && typeof scenarioSeed === 'number'
      ? generateHovercraftScenarioData(scenarioSeed, tournamentLevel)
      : null;
  const bungeeData = eventId === 'bungee_drop' ? generateBungeeDropScenarioData(tournamentLevel) : null;

  const [results, setResults] = useState<Record<string, string>>({});
  const [partnerId, setPartnerId] = useState('');
  const partnerName = members.find((member) => member.id === partnerId)?.name ?? '';
  const [videoUri, setVideoUri] = useState('');
  const [videoFileName, setVideoFileName] = useState('');
  const [notes, setNotes] = useState('');
  const [dimensionPhotoUri] = useState(preRunDimension?.photoLabel ? `pre-run-photo://${preRunDimension.photoLabel}` : '');
  const [lengthCm] = useState(preRunDimension?.lengthCm > 0 ? String(preRunDimension.lengthCm.toFixed(1)) : '');
  const [widthCm] = useState(preRunDimension?.widthCm > 0 ? String(preRunDimension.widthCm.toFixed(1)) : '');
  const [heightCm] = useState(preRunDimension?.heightCm > 0 ? String(preRunDimension.heightCm.toFixed(1)) : '');
  const [confidencePercent] = useState(preRunDimension?.confidence ? String(Math.round(preRunDimension.confidence * 100)) : '0');

  const updateResult = (key: string, value: string) => {
    setResults((prev) => ({ ...prev, [key]: value }));
  };

  const togglePenalty = (id: string) => {
    setResults((prev) => {
      const current = prev[id] === 'true';
      return { ...prev, [id]: current ? 'false' : 'true' };
    });
  };

  const handleFinalSubmit = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    const schemaMock = {
      name: eventId,
      targetTime: robotTrackData?.targetTime ?? electricVehicleData?.targetTimeS ?? hovercraftData?.targetTimeS,
      bonusTargetTime: hovercraftData?.bonusTargetTimeS,
      targetDistance: electricVehicleData?.targetDistanceM,
      tournamentLevel,
      bungeeBonusWindow: bungeeData?.bonusWindowCm,
      bungeeScoredDrops: bungeeData?.scoredDrops,
    };

    const scoreResult = calculateScore(eventId, schemaMock as any, results);
    const typedEventId = eventId as EventId;
    const evidence = buildEvidence({
      partnerId,
      partnerName,
      videoUri,
      videoFileName,
      notes,
      dimensionPhotoUri,
      lengthCm,
      widthCm,
      heightCm,
      confidencePercent,
      dateProofStatus: preRunDimension?.currentDateConfirmed ? 'verified' : 'flagged',
      dateProofText: preRunDimension?.dateText || preRunDimension?.requiredDate,
      dateProofSummary: preRunDimension
        ? preRunDimension.dateAssessment || 'Pre-run current-date proof checked by Gemini.'
        : 'No pre-run Gemini date proof was attached.',
      eventId: typedEventId,
    });
    const insight = generateBuildInsight(
      typedEventId,
      results,
      scoreResult.finalScore,
      evidence,
      runLogs.filter((log) => log.userId === currentUser?.id)
    );
    const saved = addRunLog({
      eventId: typedEventId,
      eventLabel: getEventLabel(typedEventId),
      tournamentLevel,
      scenarioSeed,
      score: scoreResult.finalScore,
      tier: scoreResult.tier,
      results,
      evidence,
      aiSummary: insight.summary,
      aiFindings: insight.findings,
    });

    let msg = `Raw Data Saved.\n\nCalculated Score: ${scoreResult.finalScore}`;
    if (scoreResult.tier > 1) msg += `\nTier Assignment: ${scoreResult.tier}`;
    if (saved) msg += `\nLog Status: queued for Sheets export`;
    msg += `\nVerification: ${evidence.verificationStatus.replace('_', ' ')}`;
    msg += `\n\nAI Coach: ${insight.summary}`;
    if (insight.findings[0]) msg += `\n- ${insight.findings[0]}`;
    if (robotTrackData) msg += `\nTarget Time Used: ${robotTrackData.targetTime}s`;
    if (electricVehicleData) {
      msg += `\nTarget Distance Used: ${electricVehicleData.targetDistanceDisplay}m`;
      msg += `\nTarget Time Used: ${electricVehicleData.targetTimeDisplay}s`;
    }
    if (hovercraftData) {
      msg += `\nTarget Time Used: ${hovercraftData.targetTimeDisplay}s`;
      msg += `\nBonus Target Time Used: ${hovercraftData.bonusTargetTimeDisplay}s`;
    }
    if (bungeeData) {
      msg += `\nScored Drops: ${bungeeData.scoredDrops}`;
      msg += `\nBonus Window: ${bungeeData.bonusWindowCm} cm`;
    }

    Alert.alert('Run Evaluated', msg, [
      {
        text: 'View Logs',
        onPress: () => {
          navigation.getParent()?.navigate('Logbook');
        },
      },
      { text: 'OK', onPress: () => navigation.goBack() },
    ]);
  };

  const renderBungeeFields = () => {
    if (!bungeeData) return null;

    return (
      <>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Check-In & Competition</Text>
        <CheckboxItem
          label="Impound and competition requirements met"
          value={results.impound !== 'false'}
          onToggle={() => togglePenalty('impound')}
        />
        <CheckboxItem
          label="All construction parameters met (If False, Tier 2)"
          value={results.const_met !== 'false'}
          onToggle={() => togglePenalty('const_met')}
        />
        <CheckboxItem
          label="Used non-impounded tools/notes or calibration notes (Tier 3)"
          value={results.tier_3_viol === 'true'}
          onToggle={() => togglePenalty('tier_3_viol')}
        />

        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Drop Heights</Text>
        <DataInput
          label="Lower Drop Height (cm)"
          placeholder="Enter the lower drop height"
          value={results.lower_height}
          onChangeText={(val) => updateResult('lower_height', val)}
        />
        {bungeeData.usesDualHeights ? (
          <DataInput
            label="Higher Drop Height (cm)"
            placeholder="Enter the higher drop height"
            value={results.higher_height}
            onChangeText={(val) => updateResult('higher_height', val)}
          />
        ) : null}
        <Text style={[styles.helperText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
          This level uses {bungeeData.scoredDrops} scored drops. Bonus qualification is within{' '}
          {bungeeData.qualifyingWindowPts.toFixed(1)} points, and the bonus window is{' '}
          {bungeeData.bonusWindowCm.toFixed(1)} cm.
        </Text>

        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Drop 1</Text>
        <DataInput
          label="Drop Distance (cm)"
          placeholder="Measured drop distance"
          value={results.drop1}
          onChangeText={(val) => updateResult('drop1', val)}
        />
        <CheckboxItem
          label="Drop struck the landing surface"
          value={results.drop1_strike === 'true'}
          onToggle={() => togglePenalty('drop1_strike')}
        />
        <CheckboxItem
          label="Cord damaged during the drop"
          value={results.drop1_dmg === 'true'}
          onToggle={() => togglePenalty('drop1_dmg')}
        />

        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Drop 2</Text>
        <DataInput
          label="Drop Distance (cm)"
          placeholder="Measured drop distance"
          value={results.drop2}
          onChangeText={(val) => updateResult('drop2', val)}
        />
        <CheckboxItem
          label="Heavy mass used on Drop 2"
          value={results.drop2_heavy === 'true'}
          onToggle={() => togglePenalty('drop2_heavy')}
        />
        <CheckboxItem
          label="Drop struck the landing surface"
          value={results.drop2_strike === 'true'}
          onToggle={() => togglePenalty('drop2_strike')}
        />
        <CheckboxItem
          label="Cord damaged during the drop"
          value={results.drop2_dmg === 'true'}
          onToggle={() => togglePenalty('drop2_dmg')}
        />

        {bungeeData.usesDualHeights ? (
          <>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Drop 3</Text>
            <DataInput
              label="Drop Distance (cm)"
              placeholder="Measured drop distance"
              value={results.drop3}
              onChangeText={(val) => updateResult('drop3', val)}
            />
            <CheckboxItem
              label="Drop struck the landing surface"
              value={results.drop3_strike === 'true'}
              onToggle={() => togglePenalty('drop3_strike')}
            />
            <CheckboxItem
              label="Cord damaged during the drop"
              value={results.drop3_dmg === 'true'}
              onToggle={() => togglePenalty('drop3_dmg')}
            />

            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Drop 4</Text>
            <DataInput
              label="Drop Distance (cm)"
              placeholder="Measured drop distance"
              value={results.drop4}
              onChangeText={(val) => updateResult('drop4', val)}
            />
            <CheckboxItem
              label="Heavy mass used on Drop 4"
              value={results.drop4_heavy === 'true'}
              onToggle={() => togglePenalty('drop4_heavy')}
            />
            <CheckboxItem
              label="Drop struck the landing surface"
              value={results.drop4_strike === 'true'}
              onToggle={() => togglePenalty('drop4_strike')}
            />
            <CheckboxItem
              label="Cord damaged during the drop"
              value={results.drop4_dmg === 'true'}
              onToggle={() => togglePenalty('drop4_dmg')}
            />
          </>
        ) : null}

        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Bonus Drop</Text>
        <CheckboxItem
          label="Bonus drop successful (-15 points)"
          value={results.bonus_drop === 'true'}
          onToggle={() => togglePenalty('bonus_drop')}
        />
      </>
    );
  };

  const renderFields = () => {
    switch (eventId) {
      case 'boomilever':
        return (
          <>
            <DataInput label="Estimated Load Supported (g)" placeholder="e.g. 15000" value={results.estLoad} onChangeText={(val) => updateResult('estLoad', val)} />
            <DataInput label="Mass of Structure (g)" placeholder="e.g. 12.55" value={results.mass} onChangeText={(val) => updateResult('mass', val)} />
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Scoring & Penalties</Text>
            <CheckboxItem label="Eye protection worn (If False, Tier 3)" value={results.eye_protection !== 'false'} onToggle={() => togglePenalty('eye_protection')} />
            <CheckboxItem label="All construction parameters met (If False, Tier 2)" value={results.const_met !== 'false'} onToggle={() => togglePenalty('const_met')} />
            <CheckboxItem label="Base contact option used" value={results.base_option === 'true'} onToggle={() => togglePenalty('base_option')} />
            <CheckboxItem label="Load scored bonus option met (+5000 g)" value={results.bonus_option === 'true'} onToggle={() => togglePenalty('bonus_option')} />
            <DataInput label="Actual Load Supported (g)" placeholder="e.g. 15000" value={results.actualLoad} onChangeText={(val) => updateResult('actualLoad', val)} />
            <CheckboxItem label="General disqualification" value={results.dq === 'true'} onToggle={() => togglePenalty('dq')} />
          </>
        );

      case 'bungee_drop':
        return renderBungeeFields();

      case 'electric_vehicle':
        return (
          <>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Check-In & Impound</Text>
            <CheckboxItem label="Vehicle impounded (If False, +5000 pts)" value={results.impounded !== 'false'} onToggle={() => togglePenalty('impounded')} />
            {tournamentLevel === 'nationals' ? (
              <DataInput label="Event Time Used (seconds, National only)" placeholder="e.g. 430" value={results.event_time} onChangeText={(val) => updateResult('event_time', val)} />
            ) : null}

            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Run 1</Text>
            <CheckboxItem label="Failed run" value={results.r1_failed === 'true'} onToggle={() => togglePenalty('r1_failed')} />
            <DataInput label="Vehicle Distance (cm)" placeholder="e.g. 21.5" value={results.r1_distance} onChangeText={(val) => updateResult('r1_distance', val)} />
            <DataInput label="Run Time (sec)" placeholder="e.g. 15.22" value={results.r1_time} onChangeText={(val) => updateResult('r1_time', val)} />
            <DataInput label="Inside Can Distance (cm)" placeholder="e.g. 50.0" value={results.r1_can} onChangeText={(val) => updateResult('r1_can', val)} />
            <CheckboxItem label="Competition violation (+150 pts)" value={results.r1_comp === 'true'} onToggle={() => togglePenalty('r1_comp')} />
            <CheckboxItem label="Construction violation (+300 pts)" value={results.r1_const === 'true'} onToggle={() => togglePenalty('r1_const')} />

            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Run 2</Text>
            <CheckboxItem label="Failed run" value={results.r2_failed === 'true'} onToggle={() => togglePenalty('r2_failed')} />
            <DataInput label="Vehicle Distance (cm)" placeholder="e.g. 10.2" value={results.r2_distance} onChangeText={(val) => updateResult('r2_distance', val)} />
            <DataInput label="Run Time (sec)" placeholder="e.g. 14.80" value={results.r2_time} onChangeText={(val) => updateResult('r2_time', val)} />
            <DataInput label="Inside Can Distance (cm)" placeholder="e.g. 60.5" value={results.r2_can} onChangeText={(val) => updateResult('r2_can', val)} />
            <CheckboxItem label="Competition violation (+150 pts)" value={results.r2_comp === 'true'} onToggle={() => togglePenalty('r2_comp')} />
            <CheckboxItem label="Construction violation (+300 pts)" value={results.r2_const === 'true'} onToggle={() => togglePenalty('r2_const')} />
          </>
        );

      case 'helicopter':
        return (
          <>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Construction & Competition Rules</Text>
            <CheckboxItem label="Meets all construction parameters (If False, Tier 2)" value={results.const_met !== 'false'} onToggle={() => togglePenalty('const_met')} />
            <CheckboxItem label="Meets all competition parameters (If False, Tier 2)" value={results.comp_met !== 'false'} onToggle={() => togglePenalty('comp_met')} />
            <CheckboxItem label="Only two-bladed rotors (1.1x bonus)" value={results.two_bladed === 'true'} onToggle={() => togglePenalty('two_bladed')} />

            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Flight Logbook</Text>
            <CheckboxItem label="Complete Flight Log (1.2x bonus)" value={results.log_complete === 'true'} onToggle={() => { togglePenalty('log_complete'); updateResult('log_partial', 'false'); }} />
            <CheckboxItem label="Partial Flight Log (1.1x bonus)" value={results.log_partial === 'true'} onToggle={() => { togglePenalty('log_partial'); updateResult('log_complete', 'false'); }} />

            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Flight 1 (seconds aloft)</Text>
            <DataInput label="Timer 1" placeholder="e.g. 68.2" value={results.f1t1} onChangeText={(val) => updateResult('f1t1', val)} />
            <DataInput label="Timer 2" placeholder="e.g. 68.4" value={results.f1t2} onChangeText={(val) => updateResult('f1t2', val)} />
            <DataInput label="Timer 3" placeholder="e.g. 68.1" value={results.f1t3} onChangeText={(val) => updateResult('f1t3', val)} />

            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Flight 2 (seconds aloft)</Text>
            <DataInput label="Timer 1" placeholder="e.g. 70.5" value={results.f2t1} onChangeText={(val) => updateResult('f2t1', val)} />
            <DataInput label="Timer 2" placeholder="e.g. 70.8" value={results.f2t2} onChangeText={(val) => updateResult('f2t2', val)} />
            <DataInput label="Timer 3" placeholder="e.g. 70.2" value={results.f2t3} onChangeText={(val) => updateResult('f2t3', val)} />
          </>
        );

      case 'hovercraft':
        return (
          <>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Check-In & Safety</Text>
            <CheckboxItem label="Failed impound (0.7x multiplier)" value={results.failed_impound === 'true'} onToggle={() => togglePenalty('failed_impound')} />
            <CheckboxItem label="Safety violation / unsafe operation (Final Score 0)" value={results.safety_viol === 'true'} onToggle={() => togglePenalty('safety_viol')} />
            <CheckboxItem label="General disqualification" value={results.dq === 'true'} onToggle={() => togglePenalty('dq')} />
            <Text style={[styles.helperText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
              Enter 185 for a complete run. If a run is incomplete, enter the recorded distance from the finish line. Target Time: {hovercraftData?.targetTimeDisplay ?? '-'}s. Bonus Target Time: {hovercraftData?.bonusTargetTimeDisplay ?? '-'}s.
            </Text>

            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Run 1</Text>
            <CheckboxItem label="Ramp used (0.5x Distance Score)" value={results.r1_ramp === 'true'} onToggle={() => togglePenalty('r1_ramp')} />
            <DataInput label="Distance Value (cm)" placeholder="185 for complete, or remaining distance" value={results.r1_distance} onChangeText={(val) => updateResult('r1_distance', val)} />
            <DataInput label="Run Time (sec)" placeholder="e.g. 15.2" value={results.r1_time} onChangeText={(val) => updateResult('r1_time', val)} />
            <DataInput label="# Competition Violations" placeholder="e.g. 0" value={results.r1_comp_viol} onChangeText={(val) => updateResult('r1_comp_viol', val)} />
            <DataInput label="# Construction Violations" placeholder="e.g. 0" value={results.r1_const_viol} onChangeText={(val) => updateResult('r1_const_viol', val)} />

            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Run 2</Text>
            <CheckboxItem label="Ramp used (0.5x Distance Score)" value={results.r2_ramp === 'true'} onToggle={() => togglePenalty('r2_ramp')} />
            <DataInput label="Distance Value (cm)" placeholder="185 for complete, or remaining distance" value={results.r2_distance} onChangeText={(val) => updateResult('r2_distance', val)} />
            <DataInput label="Run Time (sec)" placeholder="e.g. 14.8" value={results.r2_time} onChangeText={(val) => updateResult('r2_time', val)} />
            <DataInput label="# Competition Violations" placeholder="e.g. 0" value={results.r2_comp_viol} onChangeText={(val) => updateResult('r2_comp_viol', val)} />
            <DataInput label="# Construction Violations" placeholder="e.g. 0" value={results.r2_const_viol} onChangeText={(val) => updateResult('r2_const_viol', val)} />

            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Run 3</Text>
            <CheckboxItem label="Ramp used (0.5x Distance Score)" value={results.r3_ramp === 'true'} onToggle={() => togglePenalty('r3_ramp')} />
            <DataInput label="Distance Value (cm)" placeholder="185 for complete, or remaining distance" value={results.r3_distance} onChangeText={(val) => updateResult('r3_distance', val)} />
            <DataInput label="Run Time (sec)" placeholder="e.g. 14.5" value={results.r3_time} onChangeText={(val) => updateResult('r3_time', val)} />
            <DataInput label="# Competition Violations" placeholder="e.g. 0" value={results.r3_comp_viol} onChangeText={(val) => updateResult('r3_comp_viol', val)} />
            <DataInput label="# Construction Violations" placeholder="e.g. 0" value={results.r3_const_viol} onChangeText={(val) => updateResult('r3_const_viol', val)} />

            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Final Run / Bonus Run</Text>
            <CheckboxItem label="Final run designated as bonus run" value={results.bonus_run_used === 'true'} onToggle={() => togglePenalty('bonus_run_used')} />
            <DataInput label="Distance Value (cm)" placeholder="185 for complete, or remaining distance" value={results.r4_distance} onChangeText={(val) => updateResult('r4_distance', val)} />
            <DataInput label="Run Time (sec)" placeholder="e.g. 13.5" value={results.r4_time} onChangeText={(val) => updateResult('r4_time', val)} />
            <DataInput label="# Competition Violations" placeholder="e.g. 0" value={results.r4_comp_viol} onChangeText={(val) => updateResult('r4_comp_viol', val)} />
            <DataInput label="# Construction Violations" placeholder="e.g. 0" value={results.r4_const_viol} onChangeText={(val) => updateResult('r4_const_viol', val)} />
          </>
        );

      case 'robot_tour':
        return (
          <>
            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Check-In & Impound</Text>
            <CheckboxItem label="Robot not impounded (+1500 pts)" value={results.no_impound === 'true'} onToggle={() => togglePenalty('no_impound')} />
            <CheckboxItem label="Tested robot in Setup Time (+200 pts)" value={results.setup_test === 'true'} onToggle={() => togglePenalty('setup_test')} />
            <CheckboxItem label="Ran without 2x4 obstacles (+50 pts to runs)" value={results.no_obs === 'true'} onToggle={() => togglePenalty('no_obs')} />
            <DataInput label="Total Track Time Used (mm:ss)" placeholder="e.g. 7:35" value={results.track_time} onChangeText={(val) => updateResult('track_time', val)} />

            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Run 1</Text>
            <CheckboxItem label="Failed run" value={results.r1_failed === 'true'} onToggle={() => togglePenalty('r1_failed')} />
            <DataInput label="Run Time (sec)" placeholder="e.g. 62.53" value={results.r1_time} onChangeText={(val) => updateResult('r1_time', val)} />
            <DataInput label="Robot Distance (cm)" placeholder="e.g. 21.7" value={results.r1_distance} onChangeText={(val) => updateResult('r1_distance', val)} />
            <DataInput label="# Gates Entered" placeholder="e.g. 3" value={results.r1_gates} onChangeText={(val) => updateResult('r1_gates', val)} />
            <DataInput label="# Water Bottles Moved" placeholder="e.g. 2" value={results.r1_bottles} onChangeText={(val) => updateResult('r1_bottles', val)} />
            <DataInput label="# Contact Penalties" placeholder="e.g. 0" value={results.r1_contact} onChangeText={(val) => updateResult('r1_contact', val)} />
            <DataInput label="# Stalling Actions" placeholder="e.g. 0" value={results.r1_stall} onChangeText={(val) => updateResult('r1_stall', val)} />
            <CheckboxItem label="Competition violation (+150 pts)" value={results.r1_comp === 'true'} onToggle={() => togglePenalty('r1_comp')} />
            <CheckboxItem label="Construction violation (+300 pts)" value={results.r1_const === 'true'} onToggle={() => togglePenalty('r1_const')} />

            <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Run 2</Text>
            <CheckboxItem label="Failed run" value={results.r2_failed === 'true'} onToggle={() => togglePenalty('r2_failed')} />
            <DataInput label="Run Time (sec)" placeholder="e.g. 65.10" value={results.r2_time} onChangeText={(val) => updateResult('r2_time', val)} />
            <DataInput label="Robot Distance (cm)" placeholder="e.g. 10.5" value={results.r2_distance} onChangeText={(val) => updateResult('r2_distance', val)} />
            <DataInput label="# Gates Entered" placeholder="e.g. 4" value={results.r2_gates} onChangeText={(val) => updateResult('r2_gates', val)} />
            <DataInput label="# Water Bottles Moved" placeholder="e.g. 3" value={results.r2_bottles} onChangeText={(val) => updateResult('r2_bottles', val)} />
            <DataInput label="# Contact Penalties" placeholder="e.g. 1" value={results.r2_contact} onChangeText={(val) => updateResult('r2_contact', val)} />
            <DataInput label="# Stalling Actions" placeholder="e.g. 0" value={results.r2_stall} onChangeText={(val) => updateResult('r2_stall', val)} />
            <CheckboxItem label="Competition violation (+150 pts)" value={results.r2_comp === 'true'} onToggle={() => togglePenalty('r2_comp')} />
            <CheckboxItem label="Construction violation (+300 pts)" value={results.r2_const === 'true'} onToggle={() => togglePenalty('r2_const')} />
          </>
        );

      default:
        return <Text style={{ color: theme.colors.text, opacity: 0.5 }}>No specific fields defined for {eventId} yet.</Text>;
    }
  };

  const subtitleParts = [`Enter data for your ${eventId} run`, formatTournamentLevel(tournamentLevel)];
  if (robotTrackData) subtitleParts.push(`target ${robotTrackData.targetTime}s`);
  if (electricVehicleData) subtitleParts.push(`${electricVehicleData.targetDistanceDisplay}m / ${electricVehicleData.targetTimeDisplay}s`);
  if (hovercraftData) subtitleParts.push(`TT ${hovercraftData.targetTimeDisplay}s`, `BTT ${hovercraftData.bonusTargetTimeDisplay}s`);
  if (bungeeData) subtitleParts.push(`${bungeeData.scoredDrops} drops`, `${bungeeData.bonusWindowCm}cm bonus window`);

  return (
    <ScrollView contentContainerStyle={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%', marginBottom: 16 }}>
        <Pressable onPress={() => navigation.goBack()} style={{ paddingRight: 16 }}>
          <Text style={{ color: theme.colors.accent, fontSize: 14, fontWeight: '700', fontFamily: theme.typography.fontFamily }}>{'<'} Back</Text>
        </Pressable>
        <Text style={[styles.title, { color: theme.colors.text, marginBottom: 0, flex: 1, fontFamily: theme.typography.fontFamily }]}>Submit Log</Text>
      </View>

      <Text style={[styles.subtitle, { color: theme.colors.textMuted, width: '100%', textAlign: 'left', fontFamily: theme.typography.fontFamily }]}>
        {subtitleParts.join(' - ')}
      </Text>

      <View style={styles.form}>{renderFields()}</View>

      <EvidencePanel
        eventId={eventId as EventId}
        partnerId={partnerId}
        setPartnerId={setPartnerId}
        videoUri={videoUri}
        setVideoUri={setVideoUri}
        videoFileName={videoFileName}
        setVideoFileName={setVideoFileName}
        notes={notes}
        setNotes={setNotes}
        dimensionPhotoUri={dimensionPhotoUri}
        lengthCm={lengthCm}
        widthCm={widthCm}
        heightCm={heightCm}
        confidencePercent={confidencePercent}
        preRunDimension={preRunDimension}
      />

      <Pressable style={[styles.buttonLarge, { backgroundColor: theme.colors.accent }]} onPress={handleFinalSubmit}>
        <Text style={[styles.buttonTextLarge, { fontFamily: theme.typography.fontFamily }]}>SAVE & DIAGNOSE</Text>
      </Pressable>
    </ScrollView>
  );
}

function EvidencePanel({
  eventId,
  partnerId,
  setPartnerId,
  videoUri,
  setVideoUri,
  videoFileName,
  setVideoFileName,
  notes,
  setNotes,
  dimensionPhotoUri,
  lengthCm,
  widthCm,
  heightCm,
  confidencePercent,
  preRunDimension,
}: {
  eventId: EventId;
  partnerId: string;
  setPartnerId: (value: string) => void;
  videoUri: string;
  setVideoUri: (value: string) => void;
  videoFileName: string;
  setVideoFileName: (value: string) => void;
  notes: string;
  setNotes: (value: string) => void;
  dimensionPhotoUri: string;
  lengthCm: string;
  widthCm: string;
  heightCm: string;
  confidencePercent: string;
  preRunDimension: any;
}) {
  const { theme } = useBuilderTheme();
  const { currentUser, members } = useAppData();
  const partnerOptions = members.filter((member) => member.role === 'member' && member.id !== currentUser?.id);
  const partnerName = members.find((member) => member.id === partnerId)?.name ?? '';
  const preview = buildEvidence({
    eventId,
    partnerId,
    partnerName,
    videoUri,
    videoFileName,
    notes,
    dimensionPhotoUri,
    lengthCm,
    widthCm,
    heightCm,
    confidencePercent,
    dateProofStatus: preRunDimension?.currentDateConfirmed ? 'verified' : 'flagged',
    dateProofText: preRunDimension?.dateText || preRunDimension?.requiredDate,
    dateProofSummary: preRunDimension?.dateAssessment || 'No pre-run current-date proof was confirmed.',
  });

  return (
    <View style={[styles.evidencePanel, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
      <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Evidence & Verification</Text>
      <Text style={[styles.helperText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
        Add a partner, run video, and approximate camera dimension check so the score can be reviewed without forcing an in-person checkpoint.
      </Text>

      <View style={styles.evidenceGrid}>
        <View style={styles.evidenceColumn}>
          <Text style={[styles.inputLabel, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>
            Linked Partner Account
          </Text>
          <View style={styles.partnerGrid}>
            <Pressable
              onPress={() => setPartnerId('')}
              style={[
                styles.partnerChip,
                {
                  backgroundColor: !partnerId ? theme.colors.accent : theme.colors.surface,
                  borderColor: !partnerId ? theme.colors.accent : theme.colors.border,
                },
              ]}
            >
              <Text style={[styles.partnerChipText, { color: !partnerId ? '#071019' : theme.colors.text, fontFamily: theme.typography.fontFamily }]}>
                Solo run
              </Text>
            </Pressable>
            {partnerOptions.map((member) => (
              <Pressable
                key={member.id}
                onPress={() => setPartnerId(member.id)}
                style={[
                  styles.partnerChip,
                  {
                    backgroundColor: partnerId === member.id ? theme.colors.accent : theme.colors.surface,
                    borderColor: partnerId === member.id ? theme.colors.accent : theme.colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.partnerChipText,
                    { color: partnerId === member.id ? '#071019' : theme.colors.text, fontFamily: theme.typography.fontFamily },
                  ]}
                >
                  {member.name}
                </Text>
              </Pressable>
            ))}
          </View>
          {Platform.OS === 'web' ? (
            <View style={[styles.webUploadBox, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              <WebFileButton
                label="Attach run video"
                accept="video/*"
                onFile={(file) => {
                  setVideoFileName(file.name);
                  setVideoUri(`local-video://${file.name}`);
                }}
              />
              {videoFileName ? (
                <Text style={[styles.webUploadLabel, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>
                  Selected: {videoFileName}
                </Text>
              ) : null}
            </View>
          ) : null}
          <EvidenceInput
            label="Run Notes"
            placeholder="Setup, issue, room, floor, launch settings"
            value={notes}
            onChangeText={setNotes}
            multiline
          />
        </View>

        <View style={styles.evidenceColumn}>
          <View style={[styles.dimensionSummary, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <Text style={[styles.verificationStatus, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>
              Pre-run Gemini dimension check
            </Text>
            <Text style={[styles.helperText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
              {preRunDimension
                ? `${preRunDimension.summary} Date proof: ${preRunDimension.dateAssessment}`
                : 'No pre-run dimension check was passed from Digital Impound.'}
            </Text>
            <View style={styles.dimensionReadoutRow}>
              <Readout label="Length" value={lengthCm ? `${lengthCm} cm` : 'unknown'} />
              <Readout label="Width" value={widthCm ? `${widthCm} cm` : 'unknown'} />
              <Readout label="Height" value={heightCm ? `${heightCm} cm` : 'unknown'} />
            </View>
          </View>
          <View
            style={[
              styles.verificationBox,
              {
                backgroundColor: theme.colors.surface,
                borderColor:
                  preview.verificationStatus === 'flagged'
                    ? theme.colors.danger
                    : preview.verificationStatus === 'verified'
                      ? theme.colors.success
                      : theme.colors.warning,
              },
            ]}
          >
            <Text style={[styles.verificationStatus, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>
              {preview.verificationStatus.replace('_', ' ')}
            </Text>
            <Text style={[styles.helperText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
              {preview.verificationSummary}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

function Readout({ label, value }: { label: string; value: string }) {
  const { theme } = useBuilderTheme();
  return (
    <View style={[styles.readout, { borderColor: theme.colors.border }]}>
      <Text style={[styles.readoutValue, { color: theme.colors.text, fontFamily: theme.typography.monoFamily }]}>{value}</Text>
      <Text style={[styles.readoutLabel, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>{label}</Text>
    </View>
  );
}

function WebFileButton({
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
        backgroundColor: theme.colors.card,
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
        style: {
          display: 'none',
        },
      }),
    ]
  );
}

function EvidenceInput({
  label,
  placeholder,
  value,
  onChangeText,
  multiline,
  numeric,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (value: string) => void;
  multiline?: boolean;
  numeric?: boolean;
}) {
  const { theme } = useBuilderTheme();
  return (
    <View style={styles.evidenceInput}>
      <Text style={[styles.inputLabel, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>{label}</Text>
      <TextInput
        style={[
          styles.input,
          styles.evidenceTextInput,
          multiline && styles.textArea,
          {
            borderColor: theme.colors.border,
            backgroundColor: theme.colors.surface,
            color: theme.colors.text,
            fontFamily: numeric ? theme.typography.monoFamily : theme.typography.fontFamily,
          },
        ]}
        placeholder={placeholder}
        placeholderTextColor={`${theme.colors.textMuted}60`}
        keyboardType={numeric ? 'numeric' : 'default'}
        value={value}
        onChangeText={onChangeText}
        multiline={multiline}
      />
    </View>
  );
}

function DataInput({
  label,
  placeholder,
  value,
  onChangeText,
}: {
  label: string;
  placeholder: string;
  value?: string;
  onChangeText: (val: string) => void;
}) {
  const { theme } = useBuilderTheme();
  return (
    <View style={styles.inputContainer}>
      <Text style={[styles.inputLabel, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>{label}</Text>
      <TextInput
        style={[styles.input, { borderColor: theme.colors.border, backgroundColor: theme.colors.surface, color: theme.colors.text, fontFamily: theme.typography.monoFamily }]}
        placeholder={placeholder}
        placeholderTextColor={`${theme.colors.textMuted}60`}
        keyboardType="numeric"
        value={value}
        onChangeText={onChangeText}
      />
    </View>
  );
}

function CheckboxItem({
  label,
  value,
  onToggle,
}: {
  label: string;
  value: boolean;
  onToggle: () => void;
}) {
  const { theme } = useBuilderTheme();
  return (
    <Pressable
      style={[styles.checkboxRow, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}
      onPress={() => {
        Haptics.selectionAsync();
        onToggle();
      }}
    >
      <Text style={[styles.checkboxLabel, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{label}</Text>
      <Switch
        trackColor={{ false: theme.colors.border, true: theme.colors.accent }}
        thumbColor={value ? '#fff' : '#f4f3f4'}
        onValueChange={() => {
          Haptics.selectionAsync();
          onToggle();
        }}
        value={value}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 24,
    alignItems: 'center',
    paddingTop: 60,
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    opacity: 0.7,
    marginBottom: 28,
  },
  helperText: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 12,
  },
  form: {
    width: '100%',
    marginBottom: 14,
  },
  evidencePanel: {
    width: '100%',
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
    marginBottom: 18,
  },
  evidenceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  evidenceColumn: {
    flexGrow: 1,
    flexBasis: 320,
  },
  evidenceInput: {
    flex: 1,
    marginBottom: 14,
  },
  dimensionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  partnerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  partnerChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  partnerChipText: {
    fontSize: 12,
    fontWeight: '900',
  },
  dimensionSummary: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginBottom: 14,
  },
  dimensionReadoutRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  readout: {
    flexGrow: 1,
    flexBasis: 92,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  readoutValue: {
    fontSize: 14,
    fontWeight: '900',
    marginBottom: 3,
  },
  readoutLabel: {
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  webUploadBox: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginBottom: 14,
    gap: 8,
  },
  webUploadLabel: {
    fontSize: 12,
    fontWeight: '800',
  },
  aiCheckButton: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  aiCheckButtonText: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  aiDimensionMessage: {
    fontSize: 12,
    lineHeight: 18,
  },
  verificationBox: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
  },
  verificationStatus: {
    fontSize: 14,
    fontWeight: '900',
    textTransform: 'capitalize',
    marginBottom: 6,
  },
  inputContainer: {
    marginBottom: 24,
    width: '100%',
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  input: {
    borderWidth: 2,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 20,
  },
  evidenceTextInput: {
    borderWidth: 1,
    fontSize: 15,
  },
  textArea: {
    minHeight: 92,
    textAlignVertical: 'top',
    fontSize: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 16,
    marginBottom: 12,
  },
  checkboxRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderWidth: 1,
    borderRadius: 8,
    marginBottom: 12,
  },
  checkboxLabel: {
    fontSize: 16,
    flex: 1,
    marginRight: 16,
  },
  buttonLarge: {
    width: '100%',
    padding: 20,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonTextLarge: {
    color: '#04131f',
    fontWeight: '900',
    fontSize: 18,
    letterSpacing: 0,
  },
});
