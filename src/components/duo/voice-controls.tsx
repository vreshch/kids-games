'use client';

import { ChevronDown, Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
import type { PointerEvent, ReactNode } from 'react';

import type { Device } from '@/lib/duo-voice';

import type { Voice } from './use-voice';

/** The play-together screen's switch: on by default, off means no microphone and no call. */
export function VoiceToggle({ voice }: { voice: Voice }) {
  const on = voice.state.wanted;
  const Icon = on ? Mic : MicOff;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => voice.want(!on)}
      className={`flex min-h-12 touch-manipulation items-center gap-3 rounded-full px-4 text-base font-semibold transition active:scale-95 ${on ? 'bg-white/15 text-white' : 'bg-white/5 text-neutral-400'}`}
    >
      <Icon className="h-6 w-6" aria-hidden />
      Talk with my friend
      <span
        aria-hidden
        className={`relative h-7 w-12 rounded-full transition ${on ? 'bg-teal-400' : 'bg-neutral-600'}`}
      >
        <span
          className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${on ? 'left-6' : 'left-1'}`}
        />
      </span>
    </button>
  );
}

type RoundProps = {
  label: string;
  pressed: boolean;
  off: boolean;
  disabled?: boolean;
  onPress: () => void;
  children: ReactNode;
};

function RoundButton({ label, pressed, off, disabled, onPress, children }: RoundProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onPress}
      className={`flex h-14 w-14 touch-manipulation items-center justify-center rounded-full border-2 shadow-lg transition active:scale-90 disabled:cursor-default ${off ? 'border-rose-300/80 bg-rose-600/70 text-white' : 'border-white/50 bg-black/50 text-white'}`}
    >
      {children}
    </button>
  );
}

type PickerProps = {
  label: string;
  devices: Device[];
  value: string;
  onPick: (id: string) => Promise<void>;
};

/** A small corner badge over the button; the phone's own list opens on tap. */
function Picker({ label, devices, value, onPick }: PickerProps) {
  if (devices.length < 2) return null;
  return (
    <span className="absolute -right-1 -bottom-1 flex h-7 w-7 items-center justify-center rounded-full bg-neutral-900 text-white ring-1 ring-white/50">
      <ChevronDown className="h-4 w-4" aria-hidden />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => void onPick(e.target.value)}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {devices.map((device) => (
          <option key={device.id} value={device.id}>
            {device.label}
          </option>
        ))}
      </select>
    </span>
  );
}

function MicButton({ voice }: { voice: Voice }) {
  const { mic, micMuted, inputs, input } = voice.state;
  const blocked = mic === 'blocked';
  const Icon = blocked || micMuted ? MicOff : Mic;
  return (
    <div className="relative">
      <RoundButton
        label={blocked ? 'Turn on my microphone' : 'Mute my microphone'}
        pressed={blocked || micMuted}
        off={blocked || micMuted}
        disabled={mic === 'asking'}
        onPress={() => (blocked ? void voice.retryMic() : voice.muteMic(!micMuted))}
      >
        <Icon className={`h-7 w-7 ${mic === 'asking' ? 'opacity-50' : ''}`} aria-hidden />
      </RoundButton>
      {mic === 'live' && (
        <Picker label="Choose microphone" devices={inputs} value={input} onPick={voice.pickInput} />
      )}
    </div>
  );
}

function SpeakerButton({ voice }: { voice: Voice }) {
  const { speakerMuted, outputs, output } = voice.state;
  const Icon = speakerMuted ? VolumeX : Volume2;
  return (
    <div className="relative">
      <RoundButton
        label="Mute my friend"
        pressed={speakerMuted}
        off={speakerMuted}
        onPress={() => voice.muteSpeaker(!speakerMuted)}
      >
        <Icon className="h-7 w-7" aria-hidden />
      </RoundButton>
      <Picker label="Choose speaker" devices={outputs} value={output} onPick={voice.pickOutput} />
    </div>
  );
}

const keepTap = (e: PointerEvent) => e.stopPropagation();

type ControlsProps = { voice: Voice; show: boolean; className?: string };

/** The two in-game buttons: my microphone and my friend's voice. Only while voice is on. */
export function VoiceControls({ voice, show, className = '' }: ControlsProps) {
  if (!show || !voice.state.active) return null;
  return (
    <div className={`flex gap-3 ${className}`} onPointerDown={keepTap}>
      <MicButton voice={voice} />
      <SpeakerButton voice={voice} />
    </div>
  );
}
