import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  BookOpenText,
  CheckCircle2,
  ClipboardCheck,
  CloudOff,
  CloudUpload,
  Compass,
  Download,
  ExternalLink,
  FileText,
  Flag,
  GraduationCap,
  HelpCircle,
  Home,
  Info,
  KeyRound,
  LayoutGrid,
  Lightbulb,
  ListOrdered,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Mic,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Square,
  Sunrise,
  Trash2,
  Upload,
  User,
  Volume2,
  WifiOff,
  Eye,
  EyeOff,
  type LucideIcon,
} from 'lucide-react';

const ICON_MAP: Record<string, LucideIcon> = {
  home: Home,
  fact_check: ClipboardCheck,
  person: User,
  grid_view: LayoutGrid,
  replay: RotateCcw,
  lightbulb: Lightbulb,
  wb_twilight: Sunrise,
  cloud_off: CloudOff,
  error: AlertCircle,
  refresh: RefreshCw,
  arrow_back: ArrowLeft,
  arrow_forward: ArrowRight,
  menu_book: BookOpen,
  auto_stories: BookOpenText,
  format_list_numbered: ListOrdered,
  quiz: HelpCircle,
  volume_up: Volume2,
  stop: Square,
  lock: Lock,
  info: Info,
  tune: SlidersHorizontal,
  check_circle: CheckCircle2,
  flag: Flag,
  school: GraduationCap,
  explore: Compass,
  login: LogIn,
  logout: LogOut,
  delete: Trash2,
  badge: BadgeCheck,
  mail: Mail,
  visibility: Eye,
  visibility_off: EyeOff,
  warning: AlertTriangle,
  open_in_new: ExternalLink,
  progress_activity: Loader2,
  wifi_off: WifiOff,
  upload_file: Upload,
  description: FileText,
  download: Download,
  cloud_upload: CloudUpload,
  mic: Mic,
  send: Send,
  play_arrow: Play,
  pin: KeyRound,
};

interface AppIconProps {
  name: string;
  className?: string;
  filled?: boolean;
}

/**
 * Komponen ikon SVG berbasis lucide-react (tanpa font eksternal 4 MB Material Symbols),
 * sehingga ikon selalu tampil instan dan tidak pernah fallback menjadi teks ligature.
 */
export function AppIcon({ name, className = 'h-5 w-5', filled = false }: AppIconProps) {
  const Icon = ICON_MAP[name] ?? HelpCircle;
  return (
    <Icon
      className={`shrink-0 ${className}`}
      fill={filled ? 'currentColor' : 'none'}
      strokeWidth={2.2}
      aria-hidden="true"
    />
  );
}
