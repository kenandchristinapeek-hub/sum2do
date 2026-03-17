import {
  Dumbbell, CircleDot, Flag, PersonStanding, Zap, Trophy, Bike, Waves,
  Swords, Shield, Users, Timer, ArrowRight, Mountain, Ship, Gamepad2,
  Target, Circle, Flower2, FootprintsIcon
} from "lucide-react";

const iconMap: Record<string, React.ElementType> = {
  dumbbell: Dumbbell,
  "circle-dot": CircleDot,
  flag: Flag,
  "person-standing": PersonStanding,
  zap: Zap,
  trophy: Trophy,
  bike: Bike,
  waves: Waves,
  swords: Swords,
  "hand-fist": PersonStanding,
  shield: Shield,
  users: Users,
  timer: Timer,
  "arrow-right": ArrowRight,
  mountain: Mountain,
  ship: Ship,
  gamepad: Gamepad2,
  target: Target,
  circle: Circle,
  flower: Flower2,
  football: CircleDot,
  // Legacy name-based fallbacks
  lifting: Dumbbell,
  bodybuilding: Dumbbell,
  powerlifting: Dumbbell,
  basketball: CircleDot,
  golf: Flag,
  running: PersonStanding,
  pickleball: Zap,
  crossfit: Zap,
  cycling: Bike,
  swimming: Waves,
  mma: Swords,
  boxing: PersonStanding,
  wrestling: Users,
  "jiu-jitsu": Shield,
  volleyball: CircleDot,
  tennis: CircleDot,
  skateboarding: ArrowRight,
  surfing: Waves,
  snowboarding: Mountain,
  skiing: Mountain,
  yoga: Flower2,
  hiking: Mountain,
  "rock-climbing": Mountain,
  rowing: Ship,
  "martial-arts": Swords,
  esports: Gamepad2,
};

interface ActivityIconProps {
  activity: string;
  iconSlug?: string;
  size?: number;
  className?: string;
}

export default function ActivityIcon({ activity, iconSlug, size = 18, className }: ActivityIconProps) {
  const Icon = (iconSlug && iconMap[iconSlug]) || iconMap[activity.toLowerCase()] || iconMap.trophy;
  return <Icon size={size} className={className} />;
}
