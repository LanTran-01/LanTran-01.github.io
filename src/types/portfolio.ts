export type ZoneId =
  | 'hero'
  | 'viettel'
  | 'renesas'
  | 'konicaminolta'
  | 'korotu'
  | 'ubc'
  | 'contact';

export type InspectMode = 'machine' | 'chip' | 'exploded';

export interface ZoneTheme {
  /** Primary corporate brand color (hex) */
  primary: string;
  /** Secondary highlight or partner accent (hex) */
  secondary: string;
  /** Deep studio backdrop base color (hex) */
  bgBase: string;
  /** Ambient radial studio wash (rgba/hex) */
  bgGlow: string;
  /** Subtle surface tint for panels */
  surfaceTint: string;
  /** 3D key light color */
  lightKey: string;
  /** 3D rim light color */
  lightRim: string;
  /** 3D fill light color */
  lightFill: string;
}

export interface ArchitectureBlock {
  layer: string;
  title: string;
  items: string[];
  accent?: boolean;
}

export interface HardwareSpec {
  label: string;
  value: string;
}

export interface HotspotInfo {
  id: string;
  label: string;
  subsystem: string;
  summary: string;
  position: [number, number, number];
  mode: InspectMode;
}

export interface AchievementItem {
  title: string;
  detail: string;
  metric?: string;
  tags: string[];
}

export interface ExperienceZone {
  id: Exclude<ZoneId, 'hero' | 'contact'>;
  index: string;
  companyName: string;
  companyShort: string;
  divisionOrContext: string;
  outsourcingPartner?: {
    name: string;
    shortName: string;
    roleNote: string;
    color: string;
  };
  role: string;
  period: string;
  location: string;
  headline: string;
  subheadline: string;
  companyBrief: string;
  machineName: string;
  machineSubtitle: string;
  chipName: string;
  chipSubtitle: string;
  theme: ZoneTheme;
  metrics: { value: string; label: string }[];
  siliconSpecs: HardwareSpec[];
  architectureStack: ArchitectureBlock[];
  achievements: AchievementItem[];
  hotspots: HotspotInfo[];
  skills: string[];
}
