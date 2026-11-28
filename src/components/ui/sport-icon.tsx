import { Feather, CircleDot, Disc3, Hexagon, type LucideIcon } from 'lucide-react-native';
import { Colors } from '@/constants/theme';
import type { SportType } from '@/types';

// Monoline icons, one ink colour. Sports are told apart by shape, not colour.
const SPORT_ICON: Record<SportType, LucideIcon> = {
  badminton: Feather,
  tennis: CircleDot,
  table_tennis: Disc3,
  pickleball: Hexagon,
};

export function SportIcon({ sport, size = 20 }: { sport: SportType; size?: number }) {
  const Icon = SPORT_ICON[sport];
  return <Icon size={size} color={Colors.textSecondary} strokeWidth={1.8} />;
}
