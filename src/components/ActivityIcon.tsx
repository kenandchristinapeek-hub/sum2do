import { Dumbbell, CircleDot, Flag, PersonStanding, Zap, Trophy } from "lucide-react";

const iconMap: Record<string, React.ElementType> = {
  lifting: Dumbbell,
  basketball: CircleDot,
  golf: Flag,
  running: PersonStanding,
  pickleball: Zap,
  default: Trophy,
};

interface ActivityIconProps {
  activity: string;
  size?: number;
  className?: string;
}

export default function ActivityIcon({ activity, size = 18, className }: ActivityIconProps) {
  const Icon = iconMap[activity.toLowerCase()] || iconMap.default;
  return <Icon size={size} className={className} />;
}
