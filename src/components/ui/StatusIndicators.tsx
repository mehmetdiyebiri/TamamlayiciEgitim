import React from 'react';
import {
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  Crown,
  Star,
  Moon,
  Award,
  AlertOctagon,
  PlusCircle,
  MinusCircle,
  Undo2,
  BookOpen,
  Clock,
  XCircle,
  TrendingUp,
} from 'lucide-react';
import type { WeeklyStatusLevel } from '../../utils/rahleAnalytics';
import type { RahleLeagueId } from '../../utils/rahleMotivation';

export const WeeklyRiskIcon: React.FC<{
  level: WeeklyStatusLevel;
  size?: number;
  className?: string;
  studentFriendly?: boolean;
}> = ({ level, size = 12, className = '', studentFriendly = false }) => {
  if (studentFriendly) {
    switch (level) {
      case 'yuksek_risk':
      case 'orta_risk':
        return <TrendingUp size={size} className={className} aria-hidden="true" />;
      case 'iyi':
        return <CheckCircle2 size={size} className={className} aria-hidden="true" />;
      case 'cok_iyi':
      default:
        return <Sparkles size={size} className={className} aria-hidden="true" />;
    }
  }
  switch (level) {
    case 'yuksek_risk':
      return <ShieldAlert size={size} className={className} aria-hidden="true" />;
    case 'orta_risk':
      return <AlertTriangle size={size} className={className} aria-hidden="true" />;
    case 'iyi':
      return <CheckCircle2 size={size} className={className} aria-hidden="true" />;
    case 'cok_iyi':
    default:
      return <Sparkles size={size} className={className} aria-hidden="true" />;
  }
};

export const LeagueBadgeIcon: React.FC<{
  leagueId: RahleLeagueId;
  size?: number;
  className?: string;
}> = ({ leagueId, size = 12, className = '' }) => {
  if (leagueId === 'bedir') {
    return <Crown size={size} className={className} aria-hidden="true" />;
  }
  if (leagueId === 'yildiz') {
    return <Star size={size} className={className} aria-hidden="true" />;
  }
  return <Moon size={size} className={className} aria-hidden="true" />;
};

export const BehaviorCardIcon: React.FC<{
  cardId?: string;
  isCompensation?: boolean;
  isManual?: boolean;
  score?: number;
  size?: number;
  className?: string;
}> = ({ cardId, isCompensation, isManual, score = 0, size = 13, className = '' }) => {
  if (isCompensation) {
    return <Undo2 size={size} className={className} aria-hidden="true" />;
  }
  if (cardId === 'white') {
    return <Award size={size} className={className} aria-hidden="true" />;
  }
  if (cardId === 'yellow') {
    return <AlertTriangle size={size} className={className} aria-hidden="true" />;
  }
  if (cardId === 'red') {
    return <AlertOctagon size={size} className={className} aria-hidden="true" />;
  }
  if (isManual || cardId === 'struggle_pos' || cardId === 'struggle_neg') {
    return score >= 0 ? (
      <PlusCircle size={size} className={className} aria-hidden="true" />
    ) : (
      <MinusCircle size={size} className={className} aria-hidden="true" />
    );
  }
  return <Award size={size} className={className} aria-hidden="true" />;
};

export const RahleDailyStatusIcon: React.FC<{
  status?: string;
  size?: number;
  className?: string;
}> = ({ status, size = 11, className = '' }) => {
  switch (status) {
    case 'okudu':
      return <CheckCircle2 size={size} className={className} aria-hidden="true" />;
    case 'yuzune_okudu':
      return <BookOpen size={size} className={className} aria-hidden="true" />;
    case 'kaldi':
      return <XCircle size={size} className={className} aria-hidden="true" />;
    case 'mazeret':
    case 'gelmedi':
    default:
      return <Clock size={size} className={className} aria-hidden="true" />;
  }
};
