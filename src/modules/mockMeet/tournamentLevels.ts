export type TournamentLevel = 'invitational' | 'regionals' | 'states' | 'nationals';

export const TOURNAMENT_LEVELS: { id: TournamentLevel; label: string }[] = [
  { id: 'invitational', label: 'Invitational' },
  { id: 'regionals', label: 'Regionals' },
  { id: 'states', label: 'States' },
  { id: 'nationals', label: 'Nationals' },
];

export const formatTournamentLevel = (level: TournamentLevel) =>
  TOURNAMENT_LEVELS.find((entry) => entry.id === level)?.label ?? level;

export const isRegionalLikeTournament = (level: TournamentLevel) =>
  level === 'invitational' || level === 'regionals';
