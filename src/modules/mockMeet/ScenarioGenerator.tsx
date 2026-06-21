import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useBuilderTheme } from '../../theme/ThemeProvider';
import {
  formatTournamentLevel,
  isRegionalLikeTournament,
  type TournamentLevel,
} from './tournamentLevels';

type Props = {
  eventId: string;
  seed?: number;
  compact?: boolean;
  tournamentLevel?: TournamentLevel;
};

type Edge = 'top' | 'bottom' | 'left' | 'right';
type Segment = { axis: 'h' | 'v'; line: number; slot: number };
type CellPathNode = { cell: number; path: Segment[] };

type RobotTourTrackData = {
  startCell: number;
  startEdge: Edge;
  startSegment: Segment;
  targetCell: number;
  gates: number[];
  bottles: Segment[];
  obstacles: Segment[];
  targetTime: number;
  COLS: number;
  ROWS: number;
};

type RobotTourLevelConfig = {
  gateCount: number;
  bottleCount: number;
  targetTimeMin: number;
  targetTimeMax: number;
};

type ElectricVehicleScenarioData = {
  targetDistanceM: number;
  targetDistanceDisplay: string;
  targetDistanceStep: number;
  targetTimeS: number;
  targetTimeDisplay: string;
};

type HovercraftScenarioData = {
  targetTimeS: number;
  targetTimeDisplay: string;
  bonusTargetTimeS: number;
  bonusTargetTimeDisplay: string;
  timeStep: number;
};

type BungeeDropScenarioData = {
  scoredDrops: number;
  usesDualHeights: boolean;
  bonusWindowCm: number;
  qualifyingWindowPts: number;
};

const ROBOT_TOUR_COLS = 4;
const ROBOT_TOUR_ROWS = 5;
function mkRng(seed: number) {
  let s = seed;
  const next = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  return {
    int: (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: <T,>(arr: T[]) => arr[Math.floor(next() * arr.length)],
    shuffle: <T,>(arr: T[]) => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

const getRobotTourLevelConfig = (level: TournamentLevel): RobotTourLevelConfig => {
  switch (level) {
    case 'states':
      return { gateCount: 5, bottleCount: 4, targetTimeMin: 55, targetTimeMax: 75 };
    case 'nationals':
      return { gateCount: 6, bottleCount: 5, targetTimeMin: 50, targetTimeMax: 65 };
    case 'invitational':
    case 'regionals':
    default:
      return { gateCount: 4, bottleCount: 3, targetTimeMin: 60, targetTimeMax: 80 };
  }
};

const getElectricVehicleDistanceStep = (level: TournamentLevel) => {
  switch (level) {
    case 'states':
      return 0.1;
    case 'nationals':
      return 0.01;
    case 'invitational':
    case 'regionals':
    default:
      return 0.25;
  }
};

const getHovercraftTimeStep = (level: TournamentLevel) => {
  switch (level) {
    case 'states':
      return 1.0;
    case 'nationals':
      return 0.5;
    case 'invitational':
    case 'regionals':
    default:
      return 2.0;
  }
};

const formatStepPrecision = (step: number) => {
  if (step >= 1) return 0;
  const text = step.toString();
  const decimal = text.includes('.') ? text.split('.')[1] : '';
  return decimal.length;
};

export const generateElectricVehicleScenarioData = (
  seed: number,
  tournamentLevel: TournamentLevel
): ElectricVehicleScenarioData => {
  const rng = mkRng(seed + 991);
  const distanceStep = getElectricVehicleDistanceStep(tournamentLevel);
  const distancePrecision = formatStepPrecision(distanceStep);
  const distanceSteps = Math.round((10.0 - 7.0) / distanceStep);
  const targetDistanceM = parseFloat(
    (7.0 + rng.int(0, distanceSteps) * distanceStep).toFixed(distancePrecision)
  );
  const timeStep = 0.5;
  const timeSteps = Math.round((20.0 - 10.0) / timeStep);
  const targetTimeS = parseFloat((10.0 + rng.int(0, timeSteps) * timeStep).toFixed(1));

  return {
    targetDistanceM,
    targetDistanceDisplay: targetDistanceM.toFixed(distancePrecision),
    targetDistanceStep: distanceStep,
    targetTimeS,
    targetTimeDisplay: targetTimeS.toFixed(1),
  };
};

export const generateHovercraftScenarioData = (
  seed: number,
  tournamentLevel: TournamentLevel
): HovercraftScenarioData => {
  const rng = mkRng(seed + 1777);
  const timeStep = getHovercraftTimeStep(tournamentLevel);
  const precision = formatStepPrecision(timeStep);
  const steps = Math.round((26.0 - 6.0) / timeStep);
  const targetTimeS = parseFloat((6.0 + rng.int(0, steps) * timeStep).toFixed(precision));

  let bonusTargetTimeS = targetTimeS;
  while (bonusTargetTimeS === targetTimeS) {
    bonusTargetTimeS = parseFloat((6.0 + rng.int(0, steps) * timeStep).toFixed(precision));
  }

  return {
    targetTimeS,
    targetTimeDisplay: targetTimeS.toFixed(precision),
    bonusTargetTimeS,
    bonusTargetTimeDisplay: bonusTargetTimeS.toFixed(precision),
    timeStep,
  };
};

export const generateBungeeDropScenarioData = (
  tournamentLevel: TournamentLevel
): BungeeDropScenarioData => {
  if (tournamentLevel === 'states') {
    return {
      scoredDrops: 4,
      usesDualHeights: true,
      bonusWindowCm: 20,
      qualifyingWindowPts: 20,
    };
  }

  if (tournamentLevel === 'nationals') {
    return {
      scoredDrops: 4,
      usesDualHeights: true,
      bonusWindowCm: 10,
      qualifyingWindowPts: 10,
    };
  }

  return {
    scoredDrops: 2,
    usesDualHeights: false,
    bonusWindowCm: 30,
    qualifyingWindowPts: 30,
  };
};

const cellIndex = (r: number, c: number) => r * ROBOT_TOUR_COLS + c;
const cellCoords = (i: number) => ({ r: Math.floor(i / ROBOT_TOUR_COLS), c: i % ROBOT_TOUR_COLS });
const segmentKey = (segment: Segment) => `${segment.axis}:${segment.line}:${segment.slot}`;

const sameSegment = (a: Segment, b: Segment) =>
  a.axis === b.axis && a.line === b.line && a.slot === b.slot;

const segmentTouchesCell = (segment: Segment, cell: number) => {
  const { r, c } = cellCoords(cell);
  if (segment.axis === 'h') {
    return (segment.line === r || segment.line === r + 1) && segment.slot === c;
  }
  return (segment.line === c || segment.line === c + 1) && segment.slot === r;
};

const boundarySegmentForCell = (cell: number, edge: Edge): Segment => {
  const { r, c } = cellCoords(cell);
  if (edge === 'top') return { axis: 'h', line: 0, slot: c };
  if (edge === 'bottom') return { axis: 'h', line: ROBOT_TOUR_ROWS, slot: c };
  if (edge === 'left') return { axis: 'v', line: 0, slot: r };
  return { axis: 'v', line: ROBOT_TOUR_COLS, slot: r };
};

const internalSegmentForMove = (from: number, to: number): Segment | null => {
  const a = cellCoords(from);
  const b = cellCoords(to);

  if (a.r === b.r && Math.abs(a.c - b.c) === 1) {
    return { axis: 'v', line: Math.max(a.c, b.c), slot: a.r };
  }
  if (a.c === b.c && Math.abs(a.r - b.r) === 1) {
    return { axis: 'h', line: Math.max(a.r, b.r), slot: a.c };
  }
  return null;
};

const neighborsForCell = (cell: number, blockedInternal: Set<string>) => {
  const { r, c } = cellCoords(cell);
  const neighbors: number[] = [];

  const tryPush = (nr: number, nc: number) => {
    if (nr < 0 || nr >= ROBOT_TOUR_ROWS || nc < 0 || nc >= ROBOT_TOUR_COLS) return;
    const nextCell = cellIndex(nr, nc);
    const crossing = internalSegmentForMove(cell, nextCell);
    if (crossing && !blockedInternal.has(segmentKey(crossing))) {
      neighbors.push(nextCell);
    }
  };

  tryPush(r - 1, c);
  tryPush(r + 1, c);
  tryPush(r, c - 1);
  tryPush(r, c + 1);
  return neighbors;
};

const shortestPathSegments = (start: number, goal: number, blockedInternal: Set<string>) => {
  if (start === goal) return [] as Segment[];

  const queue: CellPathNode[] = [{ cell: start, path: [] }];
  const visited = new Set<number>([start]);

  while (queue.length > 0) {
    const current = queue.shift()!;

    for (const nextCell of neighborsForCell(current.cell, blockedInternal)) {
      if (visited.has(nextCell)) continue;
      const crossing = internalSegmentForMove(current.cell, nextCell);
      if (!crossing) continue;

      const nextPath = [...current.path, crossing];
      if (nextCell === goal) return nextPath;

      visited.add(nextCell);
      queue.push({ cell: nextCell, path: nextPath });
    }
  }

  return null;
};

const isInternalSegment = (segment: Segment) =>
  (segment.axis === 'h' && segment.line > 0 && segment.line < ROBOT_TOUR_ROWS) ||
  (segment.axis === 'v' && segment.line > 0 && segment.line < ROBOT_TOUR_COLS);

export const generateRobotTourTrackData = (
  seed: number,
  tournamentLevel: TournamentLevel
): RobotTourTrackData => {
  const rng = mkRng(seed);
  const COLS = ROBOT_TOUR_COLS;
  const ROWS = ROBOT_TOUR_ROWS;
  const TOTAL = COLS * ROWS;
  const levelConfig = getRobotTourLevelConfig(tournamentLevel);

  const manhattan = (a: number, b: number) => {
    const ar = cellCoords(a);
    const br = cellCoords(b);
    return Math.abs(ar.r - br.r) + Math.abs(ar.c - br.c);
  };

  const perimeterStarts: { cell: number; edge: Edge }[] = [];
  for (let c = 0; c < COLS; c++) {
    perimeterStarts.push({ cell: c, edge: 'top' });
    perimeterStarts.push({ cell: cellIndex(ROWS - 1, c), edge: 'bottom' });
  }
  for (let r = 0; r < ROWS; r++) {
    perimeterStarts.push({ cell: cellIndex(r, 0), edge: 'left' });
    perimeterStarts.push({ cell: cellIndex(r, COLS - 1), edge: 'right' });
  }

  const allSegments: Segment[] = [];
  for (let line = 0; line <= ROWS; line++) {
    for (let slot = 0; slot < COLS; slot++) allSegments.push({ axis: 'h', line, slot });
  }
  for (let line = 0; line <= COLS; line++) {
    for (let slot = 0; slot < ROWS; slot++) allSegments.push({ axis: 'v', line, slot });
  }

  const spreadGateGroups = [
    [cellIndex(0, 0), cellIndex(1, 0)],
    [cellIndex(4, 1), cellIndex(3, 1)],
    [cellIndex(2, 3), cellIndex(3, 3)],
    [cellIndex(4, 3), cellIndex(4, 2)],
    [cellIndex(0, 3), cellIndex(1, 3)],
    [cellIndex(2, 0), cellIndex(3, 0)],
  ];

  for (let attempt = 0; attempt < 200; attempt++) {
    const preferredStarts = perimeterStarts.filter(({ edge, cell }) => {
      const { r, c } = cellCoords(cell);
      return edge === 'left' && c === 0 && r >= 1 && r <= 3;
    });
    const start = rng.pick(preferredStarts.length ? preferredStarts : perimeterStarts);
    const startCell = start.cell;
    const startEdge = start.edge;
    const startSegment = boundarySegmentForCell(startCell, startEdge);
    const usedCells = new Set<number>([startCell]);

    let targetCell = -1;
    const preferredTargets = [cellIndex(1, 3), cellIndex(1, 2), cellIndex(2, 2), cellIndex(2, 3)];
    for (const candidate of rng.shuffle([...preferredTargets, ...Array.from({ length: TOTAL }, (_, i) => i)])) {
      if (!usedCells.has(candidate) && !gatesIncludesSpreadCandidate(candidate) && manhattan(startCell, candidate) >= 3) {
        targetCell = candidate;
        break;
      }
    }
    if (targetCell === -1) {
      targetCell =
        rng.shuffle(Array.from({ length: TOTAL }, (_, i) => i)).find((candidate) => !usedCells.has(candidate)) ?? 0;
    }
    usedCells.add(targetCell);

    const gates: number[] = [];
    for (const group of spreadGateGroups) {
      if (gates.length >= levelConfig.gateCount) break;
      const eligible = group.filter((cell) => !usedCells.has(cell));
      if (eligible.length > 0) {
        const selected = rng.pick(eligible);
        gates.push(selected);
        usedCells.add(selected);
      }
    }
    if (gates.length < levelConfig.gateCount) {
      const extras = rng.shuffle(Array.from({ length: TOTAL }, (_, i) => i).filter((cell) => !usedCells.has(cell)));
      while (gates.length < levelConfig.gateCount && extras.length > 0) {
        const selected = extras.shift()!;
        gates.push(selected);
        usedCells.add(selected);
      }
    }

    const reservedInternal = new Set<string>();
    let valid = true;
    for (const destination of [...gates, targetCell]) {
      const path = shortestPathSegments(startCell, destination, reservedInternal);
      if (!path) {
        valid = false;
        break;
      }
      for (const segment of path) reservedInternal.add(segmentKey(segment));
    }
    if (!valid) continue;

    const obstacleTarget = rng.int(Math.max(6, levelConfig.gateCount + 2), Math.min(10, levelConfig.gateCount + 4));
    const obstacles: Segment[] = [];
    const blockedInternal = new Set<string>();
    for (const candidate of rng.shuffle(allSegments.filter((segment) => !sameSegment(segment, startSegment)))) {
      if (obstacles.length >= obstacleTarget) break;
      const key = segmentKey(candidate);
      if (reservedInternal.has(key)) continue;

      const internal = isInternalSegment(candidate);
      if (internal) blockedInternal.add(key);

      const stillReachable = [...gates, targetCell].every(
        (destination) => shortestPathSegments(startCell, destination, blockedInternal) !== null
      );

      if (stillReachable) {
        obstacles.push(candidate);
      } else if (internal) {
        blockedInternal.delete(key);
      }
    }

    const bottleCandidates = rng.shuffle(
      allSegments.filter((segment) => {
        if (sameSegment(segment, startSegment)) return false;
        if (obstacles.some((obstacle) => sameSegment(obstacle, segment))) return false;
        if (gates.some((gate) => segmentTouchesCell(segment, gate))) return false;
        if (!isInternalSegment(segment)) return false;
        return true;
      })
    );

    const bottles: Segment[] = bottleCandidates.slice(0, levelConfig.bottleCount);
    if (bottles.length < levelConfig.bottleCount) continue;

    return {
      startCell,
      startEdge,
      startSegment,
      targetCell,
      gates,
      bottles,
      obstacles,
      targetTime: rng.int(levelConfig.targetTimeMin, levelConfig.targetTimeMax),
      COLS,
      ROWS,
    };
  }

  const fallbackStartCell = cellIndex(2, 0);
  const fallbackStartEdge: Edge = 'left';
  const fallbackGates = [cellIndex(0, 0), cellIndex(4, 1), cellIndex(2, 3), cellIndex(4, 3), cellIndex(1, 1), cellIndex(3, 2)];
  const fallbackBottles = [
    { axis: 'v', line: 0, slot: 2 },
    { axis: 'v', line: 1, slot: 1 },
    { axis: 'h', line: 1, slot: 2 },
    { axis: 'h', line: 3, slot: 1 },
    { axis: 'v', line: 2, slot: 0 },
  ] as Segment[];

  return {
    startCell: fallbackStartCell,
    startEdge: fallbackStartEdge,
    startSegment: boundarySegmentForCell(fallbackStartCell, fallbackStartEdge),
    targetCell: cellIndex(1, 2),
    gates: fallbackGates.slice(0, levelConfig.gateCount),
    bottles: fallbackBottles.slice(0, levelConfig.bottleCount),
    obstacles: [
      { axis: 'h', line: 0, slot: 0 },
      { axis: 'h', line: 1, slot: 1 },
      { axis: 'v', line: 3, slot: 0 },
      { axis: 'h', line: 2, slot: 0 },
      { axis: 'h', line: 4, slot: 1 },
      { axis: 'v', line: 3, slot: 3 },
    ] as Segment[],
    targetTime: Math.round((levelConfig.targetTimeMin + levelConfig.targetTimeMax) / 2),
    COLS,
    ROWS,
  };
};

function gatesIncludesSpreadCandidate(_cell: number) {
  return false;
}

export const ScenarioGenerator: React.FC<Props> = ({
  eventId,
  seed,
  compact = false,
  tournamentLevel = 'regionals',
}) => {
  const { theme } = useBuilderTheme();
  const stableSeed = useMemo(() => seed ?? Math.floor(Math.random() * 100000), [seed]);
  const trackData = useMemo(
    () => generateRobotTourTrackData(stableSeed, tournamentLevel),
    [stableSeed, tournamentLevel]
  );
  const electricVehicleData = useMemo(
    () => generateElectricVehicleScenarioData(stableSeed, tournamentLevel),
    [stableSeed, tournamentLevel]
  );
  const hovercraftData = useMemo(
    () => generateHovercraftScenarioData(stableSeed, tournamentLevel),
    [stableSeed, tournamentLevel]
  );
  const bungeeData = useMemo(
    () => generateBungeeDropScenarioData(tournamentLevel),
    [tournamentLevel]
  );

  const renderTargets = (
    title: string,
    items: { label: string; value: string }[],
    note?: string
  ) => (
    <View style={[styles.wrapper, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
      <Text
        style={[
          styles.heading,
          { color: theme.colors.primary, fontFamily: theme.typography.fontFamily },
        ]}
      >
        {title}
      </Text>
      <Text
        style={[
          styles.sub,
          { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily },
        ]}
      >
        {formatTournamentLevel(tournamentLevel)}
      </Text>
      <View style={styles.targetRow}>
        {items.map((item) => (
          <View key={item.label} style={styles.targetBox}>
            <Text
              style={[
                styles.targetLabel,
                { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily },
              ]}
            >
              {item.label}
            </Text>
            <Text
              style={[
                styles.targetVal,
                { color: theme.colors.accent, fontFamily: theme.typography.monoFamily },
              ]}
            >
              {item.value}
            </Text>
          </View>
        ))}
      </View>
      {note ? (
        <Text
          style={[
            styles.note,
            { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily },
          ]}
        >
          {note}
        </Text>
      ) : null}
    </View>
  );

  const renderRobotTour = () => {
    const {
      startCell,
      startEdge,
      startSegment,
      targetCell,
      gates,
      bottles,
      obstacles,
      targetTime,
      COLS,
      ROWS,
    } = trackData;
    const gateLabels = ['A', 'B', 'C', 'D', 'E', 'F'];
    const cellPx = compact ? 42 : 54;
    const gridW = COLS * cellPx;
    const gridH = ROWS * cellPx;

    const segmentCenter = (segment: Segment) => {
      if (segment.axis === 'h') {
        return { left: segment.slot * cellPx + cellPx / 2, top: segment.line * cellPx };
      }
      return { left: segment.line * cellPx, top: segment.slot * cellPx + cellPx / 2 };
    };

    return (
      <View style={[styles.wrapper, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
        <Text
          style={[
            styles.heading,
            { color: theme.colors.primary, fontFamily: theme.typography.fontFamily },
          ]}
        >
          ROBOT TOUR TRACK
        </Text>
        <Text
          style={[
            styles.sub,
            { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily },
          ]}
        >
          {formatTournamentLevel(tournamentLevel)} - Target Time{' '}
          <Text
            style={{
              color: theme.colors.accent,
              fontWeight: '800',
              fontFamily: theme.typography.monoFamily,
            }}
          >
            {targetTime}s
          </Text>
        </Text>

        <View style={[styles.robotCanvas, { width: gridW + 48, height: gridH + 46 }]}>
          <Text style={[styles.dimensionTop, { color: theme.colors.accent, fontFamily: theme.typography.monoFamily }]}>200 cm</Text>
          <Text style={[styles.dimensionLeft, { color: theme.colors.accent, fontFamily: theme.typography.monoFamily }]}>250 cm</Text>
          <Text style={[styles.dimensionGate, { color: theme.colors.accent, fontFamily: theme.typography.monoFamily }]}>50 cm gate zones</Text>
          <View
            style={[
              styles.gridBorder,
              { width: gridW + 6, height: gridH + 6, borderColor: '#111827' },
            ]}
          >
          {Array.from({ length: ROWS }).map((_, r) => (
            <View key={r} style={{ flexDirection: 'row', height: cellPx }}>
              {Array.from({ length: COLS }).map((__, c) => {
                const i = r * COLS + c;
                const gateIndex = gates.indexOf(i);
                const isStart = i === startCell;
                const isTarget = i === targetCell;

                return (
                  <View
                    key={c}
                    style={[
                      styles.cell,
                      { width: cellPx, height: cellPx, borderColor: theme.colors.border },
                      gateIndex !== -1 && {
                        backgroundColor: '#16a34a10',
                        borderColor: '#22c55e',
                        borderWidth: compact ? 2 : 3,
                      },
                    ]}
                  >
                    {gateIndex !== -1 ? (
                      <Text style={[styles.gateLbl, { fontSize: compact ? 12 : 16 }]}>
                        {gateLabels[gateIndex]}
                      </Text>
                    ) : null}

                    {isTarget ? (
                      <View style={[styles.target, compact && { width: 16, height: 16 }]}>
                        <View style={styles.targetInner} />
                        <Text style={[styles.targetLbl, { fontSize: compact ? 6 : 7 }]}>T</Text>
                      </View>
                    ) : null}

                    {isStart ? (
                      <View
                        style={[styles.startMarker, compact && { width: 18, height: 18, borderRadius: 4 }]}
                      >
                        <Text style={[styles.startArrow, { fontSize: compact ? 11 : 14 }]}>
                          {startEdge === 'top'
                            ? 'v'
                            : startEdge === 'bottom'
                              ? '^'
                              : startEdge === 'left'
                                ? '>'
                                : '<'}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>
          ))}

          {obstacles.map((segment, index) => {
            const center = segmentCenter(segment);
            const length = Math.round(cellPx * 0.82);
            const thickness = compact ? 6 : 8;
            return (
              <View
                key={`obstacle-${index}-${segmentKey(segment)}`}
                style={[
                  segment.axis === 'h' ? styles.obsH : styles.obsV,
                  segment.axis === 'h'
                    ? {
                        width: length,
                        height: thickness,
                        left: center.left - length / 2,
                        top: center.top - thickness / 2,
                      }
                    : {
                        width: thickness,
                        height: length,
                        left: center.left - thickness / 2,
                        top: center.top - length / 2,
                      },
                ]}
              />
            );
          })}

          {bottles.map((segment, index) => {
            const center = segmentCenter(segment);
            const bottleWidth = compact ? 10 : 12;
            const bottleHeight = compact ? 14 : 18;
            return (
              <View
                key={`bottle-${index}-${segmentKey(segment)}`}
                style={[
                  styles.bottle,
                  compact && { width: bottleWidth, height: bottleHeight, borderRadius: 3 },
                  { left: center.left - bottleWidth / 2, top: center.top - bottleHeight / 2 },
                ]}
              >
                <View style={[styles.bottleCap, compact && { width: 6, height: 3 }]} />
              </View>
            );
          })}

          {(() => {
            const center = segmentCenter(startSegment);
            const arrowSize = compact ? 10 : 14;
            const pos: { left: number; top: number } = {
              left: center.left - arrowSize / 2,
              top: center.top - arrowSize / 2,
            };
            if (startEdge === 'top') pos.top -= arrowSize + 4;
            if (startEdge === 'bottom') pos.top += arrowSize + 4;
            if (startEdge === 'left') pos.left -= arrowSize + 4;
            if (startEdge === 'right') pos.left += arrowSize + 4;

            return (
              <View
                style={[
                  styles.perimeterMarker,
                  {
                    left: pos.left,
                    top: pos.top,
                    width: arrowSize,
                    height: arrowSize,
                    borderRadius: arrowSize,
                  },
                ]}
              >
                <Text style={{ color: '#000', fontSize: compact ? 7 : 9, fontWeight: '900' }}>{'>'}</Text>
              </View>
            );
          })()}
          </View>
        </View>

        <View style={styles.legend}>
          <Chip color="#f59e0b" label="Start" />
          <Chip color="#ef4444" label="Target" />
          <Chip color="#22c55e" label="Gate Zone" outline />
          <Chip color="#0ea5e9" label="Water Bottle" />
          <Chip color="#b45309" label="2x4 Obstacle" bar />
        </View>
      </View>
    );
  };

  switch (eventId) {
    case 'robot_tour':
      return renderRobotTour();

    case 'electric_vehicle':
      return renderTargets(
        'ELECTRIC VEHICLE',
        [
          { label: 'Target Distance', value: `${electricVehicleData.targetDistanceDisplay} m` },
          { label: 'Target Time', value: `${electricVehicleData.targetTimeDisplay}s` },
        ],
        `Distance interval: ${electricVehicleData.targetDistanceStep} m. Invitational uses the same published distance interval as Regionals.`
      );

    case 'hovercraft':
      return renderTargets(
        'HOVERCRAFT',
        [
          { label: 'Target Time', value: `${hovercraftData.targetTimeDisplay}s` },
          { label: 'Bonus Target', value: `${hovercraftData.bonusTargetTimeDisplay}s` },
        ],
        `Published target-time step: ${hovercraftData.timeStep}s. Bonus target uses the same parameters and must differ from the main target time.`
      );

    case 'bungee_drop':
      return renderTargets(
        'BUNGEE DROP',
        [
          { label: 'Scored Drops', value: `${bungeeData.scoredDrops}` },
          { label: 'Drop Heights', value: bungeeData.usesDualHeights ? '2 heights' : '1 height' },
          { label: 'Bonus Window', value: `${bungeeData.bonusWindowCm} cm / ${bungeeData.qualifyingWindowPts} pts` },
        ],
        isRegionalLikeTournament(tournamentLevel)
          ? 'Invitationals are treated like Regionals unless your invitational publishes a separate format.'
          : 'States and Nationals use two height setups: lower first, then higher.'
      );

    case 'helicopter':
      return renderTargets(
        'HELICOPTER',
        [
          { label: 'Official Flights', value: '2' },
          { label: 'Flight Period', value: '10:00' },
          { label: 'Flight Log Bonus', value: '1.2x max' },
        ],
        'The pages you shared do not show tournament-level changes for Helicopter, so this event currently stays the same across levels.'
      );

    case 'boomilever':
      return renderTargets(
        'BOOMILEVER',
        [
          { label: 'Testing Window', value: '6:00' },
          { label: 'Max Load', value: '15000 g' },
          { label: 'Bonus Load', value: '+5000 g' },
        ],
        'The pages you shared do not show tournament-level changes for Boomilever, so this event currently stays the same across levels.'
      );

    default:
      return null;
  }
};

const Chip = ({
  color,
  label,
  outline,
  bar,
}: {
  color: string;
  label: string;
  outline?: boolean;
  bar?: boolean;
}) => {
  const { theme } = useBuilderTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: 12, marginBottom: 4 }}>
      {bar ? (
        <View style={{ width: 20, height: 6, borderRadius: 3, backgroundColor: color }} />
      ) : outline ? (
        <View
          style={{
            width: 12,
            height: 12,
            borderRadius: 3,
            backgroundColor: `${color}20`,
            borderWidth: 2,
            borderColor: color,
          }}
        />
      ) : (
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
      )}
      <Text
        style={{
          color: theme.colors.textMuted,
          marginLeft: 5,
          fontSize: 10,
          fontFamily: theme.typography.fontFamily,
        }}
      >
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    marginVertical: 10,
    alignItems: 'center',
  },
  heading: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0,
    marginBottom: 2,
  },
  sub: {
    fontSize: 12,
    marginBottom: 12,
    textAlign: 'center',
  },
  note: {
    marginTop: 12,
    fontSize: 11,
    lineHeight: 17,
    textAlign: 'center',
  },
  gridBorder: {
    borderWidth: 4,
    borderRadius: 2,
    overflow: 'visible',
    position: 'relative',
    backgroundColor: '#f8fafc',
  },
  robotCanvas: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  dimensionTop: {
    position: 'absolute',
    top: 0,
    left: 36,
    right: 12,
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '900',
  },
  dimensionLeft: {
    position: 'absolute',
    left: -14,
    top: '48%',
    fontSize: 10,
    fontWeight: '900',
    transform: [{ rotate: '-90deg' }],
  },
  dimensionGate: {
    position: 'absolute',
    top: 14,
    left: 32,
    fontSize: 9,
    fontWeight: '900',
  },
  cell: {
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'visible',
  },
  gateLbl: {
    color: '#111827',
    fontWeight: '900',
  },
  bottle: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#0ea5e9',
    borderWidth: 2,
    borderColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 8,
  },
  bottleCap: {
    width: 4,
    height: 4,
    backgroundColor: '#e0f2fe',
    borderRadius: 2,
  },
  target: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 3,
    borderColor: '#ef4444',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ef444420',
  },
  targetInner: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#ef4444',
    position: 'absolute',
  },
  targetLbl: {
    color: '#ef4444',
    fontWeight: '900',
    position: 'absolute',
    bottom: -10,
  },
  startMarker: {
    width: 22,
    height: 22,
    borderRadius: 5,
    backgroundColor: '#f59e0b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  startArrow: {
    color: '#000',
    fontWeight: '900',
  },
  perimeterMarker: {
    position: 'absolute',
    backgroundColor: '#f59e0b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  obsH: {
    position: 'absolute',
    backgroundColor: '#d89b27',
    borderWidth: 1,
    borderColor: '#111827',
    borderRadius: 2,
    zIndex: 5,
  },
  obsV: {
    position: 'absolute',
    backgroundColor: '#d89b27',
    borderWidth: 1,
    borderColor: '#111827',
    borderRadius: 2,
    zIndex: 5,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    marginTop: 14,
  },
  targetRow: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    width: '100%',
    marginTop: 8,
    gap: 12,
    flexWrap: 'wrap',
  },
  targetBox: {
    alignItems: 'center',
    minWidth: 90,
  },
  targetLabel: {
    fontSize: 11,
    marginBottom: 4,
    textAlign: 'center',
  },
  targetVal: {
    fontSize: 28,
    fontWeight: '900',
    textAlign: 'center',
  },
});
