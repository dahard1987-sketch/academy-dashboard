// 종 설정 형식 (로컬 서버 v3.4의 Version 6과 같음). 시각은 자정부터 분, 음량은 0~100(종별) / 0~128(교실, 전체).
export type SoundId = `CHIME${number}` | "PREVOICE";

export type BellItem = {
  Id: string; Name: string; Kind: "Class" | "Single"; Start: number; End: number;
  PreMode: "None" | "Default" | "Custom"; PreMinutes: number; PreSound: SoundId; PreVolume: number; PreUseDefaultSound?: boolean;
  StartSound: SoundId; StartVolume: number; EndEnabled: boolean; EndSound: SoundId; EndVolume: number;
};
export type BellPreset = { Id: string; Name: string; Items: BellItem[] };
export type BellOverride = { Id: string; Name: string; From: string; To: string; PresetId: string | null };

export type BellRoom = {
  name: string; enabled: boolean; volume: number;
  link?: boolean;  // 켜면 배정 수업(items)을 시간표(timetable_slots)에서 계산
  mode?: "all" | "selected"; items?: string[]; idle?: "mute" | "quiet"; quiet?: number;
  preEnabled?: boolean; preLead?: number; preFreeSound?: "inherit" | SoundId; preFreeVolume?: number;
  preBusySound?: SoundId; preBusyVolume?: number;
};

export type BellConfig = {
  Version: 6; Presets: BellPreset[]; Week: (string | null)[]; Overrides: BellOverride[];
  Settings: { DefaultPreMinutes: number; DefaultPreSound: SoundId; DefaultPreVolume: number; ShowWeekends?: boolean; Preferred?: BellItem };
  enabled: boolean; volume: number; revision?: number;
  deviceSettings: Record<string, { name: string; roomId: string | null }>;
  rooms: Record<string, BellRoom>;
};

export type DevicePlan = { enabled: boolean; volume: number; plan: string; crc: string };
