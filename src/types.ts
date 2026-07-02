export interface Voice {
  languageCodes: string[];
  name: string;
  ssmlGender: 'SSML_VOICE_GENDER_UNSPECIFIED' | 'MALE' | 'FEMALE' | 'NEUTRAL';
  naturalSampleRateHertz: number;
}

export interface VoiceConfig {
  voiceName: string;
  languageCode: string;
  pitch: number;
  speakingRate: number;
}

export interface DialogueBlock {
  id: string;
  characterName: string;
  text: string;
  voiceConfig: VoiceConfig;
  isSSML: boolean;
}
