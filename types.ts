
export type TrackType = 'kick' | 'snare' | 'hihat' | 'perc' | 'synth';

export interface Step {
  active: boolean;
  velocity: number;
}

export interface Track {
  id: string;
  name: string;
  type: TrackType;
  steps: Step[];
  muted: boolean;
  soloed: boolean;
  volume: number;
}

export interface SequencerState {
  isPlaying: boolean;
  bpm: number;
  swing: number;
  reverb: number;
  currentStep: number;
  tracks: Track[];
}

export interface AIRhythmResponse {
  genre: string;
  tracks: {
    type: TrackType;
    steps: number[]; // Indices of active steps
  }[];
}
