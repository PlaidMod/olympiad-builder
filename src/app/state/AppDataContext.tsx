import React, { createContext, useContext, useMemo, useState } from 'react';
import type { TournamentLevel } from '../../modules/mockMeet/tournamentLevels';

export type EventId =
  | 'boomilever'
  | 'bungee_drop'
  | 'electric_vehicle'
  | 'helicopter'
  | 'hovercraft'
  | 'robot_tour';

export type MemberRole = 'member' | 'officer' | 'admin';

export interface EventOption {
  id: EventId;
  label: string;
  shortLabel: string;
  tag: string;
}

export interface MemberProfile {
  id: string;
  firstName: string;
  lastName: string;
  username: string;
  password: string;
  name: string;
  contactEmail: string;
  role: MemberRole;
  events: EventId[];
  joinedAtUtc: string;
}

export interface DimensionEstimate {
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  confidence: number;
  source: 'camera_ai_estimate' | 'manual_estimate';
}

export type VerificationStatus = 'verified' | 'needs_review' | 'flagged';

export interface RunEvidence {
  partnerId?: string;
  partnerName?: string;
  videoUri?: string;
  videoFileName?: string;
  notes?: string;
  dimensionPhotoUri?: string;
  dimensions?: DimensionEstimate;
  dateProofStatus?: VerificationStatus;
  dateProofText?: string;
  dateProofSummary?: string;
  verificationStatus: VerificationStatus;
  verificationSummary: string;
}

export interface RunLogEntry {
  id: string;
  userId: string;
  memberName: string;
  eventId: EventId;
  eventLabel: string;
  tournamentLevel: TournamentLevel;
  scenarioSeed?: number;
  submittedAtUtc: string;
  score: number;
  tier: number;
  results: Record<string, string>;
  evidence: RunEvidence;
  aiSummary: string;
  aiFindings: string[];
  sheetStatus: 'queued' | 'exported';
}

export type OrderPriority = 'low' | 'medium' | 'high' | 'urgent';
export type OrderStatus = 'draft' | 'submitted' | 'approved' | 'ordered' | 'received';

export interface OrderRequest {
  id: string;
  requesterId: string;
  requesterName: string;
  eventId: EventId;
  eventLabel: string;
  itemName: string;
  quantity: string;
  vendor: string;
  link: string;
  estimatedCost: string;
  priority: OrderPriority;
  neededBy: string;
  justification: string;
  status: OrderStatus;
  createdAtUtc: string;
  sheetStatus: 'queued' | 'exported';
}

export interface AiCoachExchange {
  id: string;
  memberId: string;
  memberName: string;
  eventId: EventId;
  question: string;
  answer: string;
  createdAtUtc: string;
}

interface SignUpInput {
  firstName: string;
  lastName: string;
  username: string;
  password: string;
  contactEmail: string;
  role: MemberRole;
  events: EventId[];
}

export type MessageAudience = 'all' | 'event' | 'member';
export type MessageDelivery = 'app' | 'email' | 'app_email';

export interface OfficerMessage {
  id: string;
  senderId: string;
  senderName: string;
  audience: MessageAudience;
  eventId?: EventId;
  recipientId?: string;
  recipientName?: string;
  subject: string;
  body: string;
  delivery: MessageDelivery;
  createdAtUtc: string;
  emailStatus: 'not_requested' | 'queued' | 'sent';
  readByUserIds: string[];
}

interface SendOfficerMessageInput {
  audience: MessageAudience;
  eventId?: EventId;
  recipientId?: string;
  subject: string;
  body: string;
  delivery: MessageDelivery;
}

interface AppDataContextValue {
  events: EventOption[];
  members: MemberProfile[];
  currentUser: MemberProfile | null;
  runLogs: RunLogEntry[];
  orderRequests: OrderRequest[];
  officerMessages: OfficerMessage[];
  aiCoachExchanges: AiCoachExchange[];
  signIn: (username: string, password: string) => boolean;
  signUp: (input: SignUpInput) => MemberProfile;
  signOut: () => void;
  updateMemberEvents: (eventIds: EventId[]) => void;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  addAiCoachExchange: (entry: Omit<AiCoachExchange, 'id' | 'memberId' | 'memberName' | 'createdAtUtc'>) => void;
  addRunLog: (entry: Omit<RunLogEntry, 'id' | 'userId' | 'memberName' | 'submittedAtUtc' | 'sheetStatus'>) => RunLogEntry | null;
  addOrderRequest: (entry: Omit<OrderRequest, 'id' | 'requesterId' | 'requesterName' | 'eventLabel' | 'createdAtUtc' | 'sheetStatus' | 'status'>) => OrderRequest | null;
  sendOfficerMessage: (entry: SendOfficerMessageInput) => OfficerMessage | null;
  markMessageRead: (messageId: string) => void;
  getVisibleMessages: (userId?: string | null) => OfficerMessage[];
  getEventLabel: (eventId: EventId | string) => string;
}

export const EVENT_OPTIONS: EventOption[] = [
  { id: 'boomilever', label: 'Boomilever', shortLabel: 'Boom', tag: 'Structure' },
  { id: 'bungee_drop', label: 'Bungee Drop', shortLabel: 'Bungee', tag: 'Precision' },
  { id: 'electric_vehicle', label: 'Electric Vehicle', shortLabel: 'EV', tag: 'Motion' },
  { id: 'helicopter', label: 'Helicopter', shortLabel: 'Heli', tag: 'Flight' },
  { id: 'hovercraft', label: 'Hovercraft', shortLabel: 'Hover', tag: 'Time Trial' },
  { id: 'robot_tour', label: 'Robot Tour', shortLabel: 'Robot', tag: 'Navigation' },
];

const DEMO_MEMBERS: MemberProfile[] = [
  {
    id: 'admin-karti',
    firstName: 'Kartigan',
    lastName: 'Admin',
    username: 'karti.admin',
    password: 'admin123',
    name: 'Kartigan Admin',
    contactEmail: 'projectr432@gmail.com',
    role: 'admin',
    events: ['boomilever', 'bungee_drop', 'electric_vehicle', 'helicopter', 'hovercraft', 'robot_tour'],
    joinedAtUtc: '2026-03-01T13:00:00.000Z',
  },
  {
    id: 'member-alex',
    firstName: 'Alex',
    lastName: 'Rivera',
    username: 'alex.rivera',
    password: 'build123',
    name: 'Alex Rivera',
    contactEmail: 'alex@gmail.com',
    role: 'member',
    events: ['electric_vehicle', 'robot_tour'],
    joinedAtUtc: '2026-03-12T14:00:00.000Z',
  },
  {
    id: 'member-priya',
    firstName: 'Priya',
    lastName: 'Shah',
    username: 'priya.shah',
    password: 'build123',
    name: 'Priya Shah',
    contactEmail: 'priya@gmail.com',
    role: 'member',
    events: ['boomilever', 'helicopter'],
    joinedAtUtc: '2026-03-13T14:00:00.000Z',
  },
  {
    id: 'officer-morgan',
    firstName: 'Morgan',
    lastName: 'Lee',
    username: 'morgan.officer',
    password: 'officer123',
    name: 'Morgan Lee',
    contactEmail: 'officer@gmail.com',
    role: 'officer',
    events: ['boomilever', 'bungee_drop', 'electric_vehicle', 'helicopter', 'hovercraft', 'robot_tour'],
    joinedAtUtc: '2026-03-01T14:00:00.000Z',
  },
];

const DEMO_RUNS: RunLogEntry[] = [
  {
    id: 'run-demo-1',
    userId: 'member-alex',
    memberName: 'Alex Rivera',
    eventId: 'electric_vehicle',
    eventLabel: 'Electric Vehicle',
    tournamentLevel: 'regionals',
    scenarioSeed: 24820,
    submittedAtUtc: '2026-05-01T22:20:00.000Z',
    score: 154.6,
    tier: 1,
    results: { r1_time: '15.2', r1_distance: '18', r1_can: '74', r2_time: '14.9', r2_distance: '12', r2_can: '81' },
    evidence: {
      partnerId: 'member-priya',
      partnerName: 'Priya Shah',
      videoUri: 'drive://practice/ev-alex-0501.mp4',
      videoFileName: 'ev-alex-0501.mp4',
      verificationStatus: 'verified',
      verificationSummary: 'Video evidence and dimension estimate attached.',
      dateProofStatus: 'verified',
      dateProofText: 'May 1, 2026',
      dateProofSummary: 'Date card was visible in the impound photo.',
      dimensions: { lengthCm: 27.4, widthCm: 18.6, heightCm: 12.1, confidence: 0.82, source: 'camera_ai_estimate' },
    },
    aiSummary: 'The stronger run came from lower distance error and slightly better can distance.',
    aiFindings: ['Run 2 is the current benchmark.', 'Time is close enough that distance tuning will likely matter more next.'],
    sheetStatus: 'queued',
  },
  {
    id: 'run-demo-2',
    userId: 'member-priya',
    memberName: 'Priya Shah',
    eventId: 'boomilever',
    eventLabel: 'Boomilever',
    tournamentLevel: 'states',
    scenarioSeed: 88120,
    submittedAtUtc: '2026-05-03T20:45:00.000Z',
    score: 1195.22,
    tier: 1,
    results: { mass: '12.55', actualLoad: '15000', estLoad: '14200', bonus_option: 'false' },
    evidence: {
      videoUri: 'drive://practice/boom-priya-0503.mp4',
      videoFileName: 'boom-priya-0503.mp4',
      verificationStatus: 'needs_review',
      verificationSummary: 'Video attached; officer should confirm loading setup before marking verified.',
      dateProofStatus: 'needs_review',
      dateProofText: 'May 3, 2026',
      dateProofSummary: 'Date card is partially visible; officer should confirm.',
      dimensions: { lengthCm: 39.8, widthCm: 5.4, heightCm: 19.5, confidence: 0.68, source: 'camera_ai_estimate' },
    },
    aiSummary: 'The structure reached max load, so mass reduction is the largest scoring lever.',
    aiFindings: ['Mass is the likely limiter now.', 'Keep a photo of the attachment point for officer review.'],
    sheetStatus: 'queued',
  },
];

const DEMO_ORDERS: OrderRequest[] = [
  {
    id: 'order-demo-1',
    requesterId: 'member-alex',
    requesterName: 'Alex Rivera',
    eventId: 'electric_vehicle',
    eventLabel: 'Electric Vehicle',
    itemName: 'Precision threaded axle rods',
    quantity: '4',
    vendor: 'McMaster-Carr',
    link: 'https://www.mcmaster.com/',
    estimatedCost: '18.50',
    priority: 'high',
    neededBy: '2026-05-14',
    justification: 'Current axle has visible runout and is adding distance inconsistency.',
    status: 'submitted',
    createdAtUtc: '2026-05-02T16:15:00.000Z',
    sheetStatus: 'queued',
  },
];

const DEMO_MESSAGES: OfficerMessage[] = [
  {
    id: 'message-demo-1',
    senderId: 'officer-morgan',
    senderName: 'Morgan Lee',
    audience: 'event',
    eventId: 'electric_vehicle',
    subject: 'EV checkpoint option',
    body: 'If you cannot make the in-person checkpoint, submit a verified run with video and dimensions by Friday night.',
    delivery: 'app_email',
    createdAtUtc: '2026-05-04T17:30:00.000Z',
    emailStatus: 'queued',
    readByUserIds: [],
  },
];

const AppDataContext = createContext<AppDataContextValue | undefined>(undefined);

function makeId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

function normalizeLogin(value: string) {
  return value.trim().toLowerCase();
}

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const [members, setMembers] = useState<MemberProfile[]>(DEMO_MEMBERS);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [runLogs, setRunLogs] = useState<RunLogEntry[]>(DEMO_RUNS);
  const [orderRequests, setOrderRequests] = useState<OrderRequest[]>(DEMO_ORDERS);
  const [officerMessages, setOfficerMessages] = useState<OfficerMessage[]>(DEMO_MESSAGES);
  const [aiCoachExchanges, setAiCoachExchanges] = useState<AiCoachExchange[]>([]);

  const currentUser = members.find((member) => member.id === currentUserId) ?? null;

  const getEventLabel = (eventId: EventId | string) => {
    return EVENT_OPTIONS.find((event) => event.id === eventId)?.label ?? String(eventId);
  };

  const signIn = (username: string, password: string) => {
    const found = members.find(
      (member) =>
        normalizeLogin(member.username) === normalizeLogin(username) &&
        member.password === password
    );
    if (!found) return false;
    setCurrentUserId(found.id);
    return true;
  };

  const signUp = (input: SignUpInput) => {
    const username = normalizeLogin(input.username);
    const existing = members.find((member) => normalizeLogin(member.username) === username);
    if (existing) {
      setCurrentUserId(existing.id);
      return existing;
    }

    const firstName = input.firstName.trim();
    const lastName = input.lastName.trim();
    const member: MemberProfile = {
      id: makeId('member'),
      firstName,
      lastName,
      username,
      password: input.password,
      name: `${firstName} ${lastName}`.trim() || username,
      contactEmail: input.contactEmail.trim().toLowerCase(),
      role: input.role,
      events: input.events.length ? input.events : ['electric_vehicle'],
      joinedAtUtc: new Date().toISOString(),
    };

    setMembers((prev) => [...prev, member]);
    setCurrentUserId(member.id);
    return member;
  };

  const updateMemberEvents: AppDataContextValue['updateMemberEvents'] = (eventIds) => {
    if (!currentUser || currentUser.role !== 'member') return;
    setMembers((prev) =>
      prev.map((member) =>
        member.id === currentUser.id
          ? { ...member, events: eventIds.length ? eventIds : member.events }
          : member
      )
    );
  };

  const updateOrderStatus: AppDataContextValue['updateOrderStatus'] = (orderId, status) => {
    if (!currentUser || (currentUser.role !== 'officer' && currentUser.role !== 'admin')) return;
    setOrderRequests((prev) =>
      prev.map((order) => (order.id === orderId ? { ...order, status } : order))
    );
  };

  const addAiCoachExchange: AppDataContextValue['addAiCoachExchange'] = (entry) => {
    if (!currentUser || currentUser.role !== 'member') return;
    const next: AiCoachExchange = {
      ...entry,
      id: makeId('coach'),
      memberId: currentUser.id,
      memberName: currentUser.name,
      createdAtUtc: new Date().toISOString(),
    };
    setAiCoachExchanges((prev) => [next, ...prev].slice(0, 80));
  };

  const addRunLog: AppDataContextValue['addRunLog'] = (entry) => {
    if (!currentUser || currentUser.role !== 'member') return null;

    const next: RunLogEntry = {
      ...entry,
      id: makeId('run'),
      userId: currentUser.id,
      memberName: currentUser.name,
      submittedAtUtc: new Date().toISOString(),
      sheetStatus: 'queued',
    };

    setRunLogs((prev) => [next, ...prev]);
    return next;
  };

  const addOrderRequest: AppDataContextValue['addOrderRequest'] = (entry) => {
    if (!currentUser || currentUser.role !== 'member') return null;

    const next: OrderRequest = {
      ...entry,
      id: makeId('order'),
      requesterId: currentUser.id,
      requesterName: currentUser.name,
      eventLabel: getEventLabel(entry.eventId),
      status: 'submitted',
      createdAtUtc: new Date().toISOString(),
      sheetStatus: 'queued',
    };

    setOrderRequests((prev) => [next, ...prev]);
    return next;
  };

  const sendOfficerMessage: AppDataContextValue['sendOfficerMessage'] = (entry) => {
    if (!currentUser || (currentUser.role !== 'officer' && currentUser.role !== 'admin')) return null;

    const recipient = entry.recipientId ? members.find((member) => member.id === entry.recipientId) : undefined;
    const next: OfficerMessage = {
      ...entry,
      id: makeId('message'),
      senderId: currentUser.id,
      senderName: currentUser.name,
      recipientName: recipient?.name,
      createdAtUtc: new Date().toISOString(),
      emailStatus: entry.delivery === 'email' || entry.delivery === 'app_email' ? 'queued' : 'not_requested',
      readByUserIds: [],
    };

    setOfficerMessages((prev) => [next, ...prev]);
    return next;
  };

  const getVisibleMessages = (userId?: string | null) => {
    const target = members.find((member) => member.id === userId);
    if (!target) return [];
    if (target.role === 'officer' || target.role === 'admin') return officerMessages;

    return officerMessages.filter((message) => {
      if (message.audience === 'all') return true;
      if (message.audience === 'member') return message.recipientId === target.id;
      if (message.audience === 'event' && message.eventId) return target.events.includes(message.eventId);
      return false;
    });
  };

  const markMessageRead = (messageId: string) => {
    if (!currentUser) return;
    setOfficerMessages((prev) =>
      prev.map((message) =>
        message.id === messageId && !message.readByUserIds.includes(currentUser.id)
          ? { ...message, readByUserIds: [...message.readByUserIds, currentUser.id] }
          : message
      )
    );
  };

  const value = useMemo<AppDataContextValue>(
    () => ({
      events: EVENT_OPTIONS,
      members,
      currentUser,
      runLogs,
      orderRequests,
      officerMessages,
      aiCoachExchanges,
      signIn,
      signUp,
      signOut: () => setCurrentUserId(null),
      updateMemberEvents,
      updateOrderStatus,
      addAiCoachExchange,
      addRunLog,
      addOrderRequest,
      sendOfficerMessage,
      markMessageRead,
      getVisibleMessages,
      getEventLabel,
    }),
    [aiCoachExchanges, currentUser, members, officerMessages, orderRequests, runLogs]
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData must be used within AppDataProvider');
  return ctx;
}
