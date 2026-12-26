import { useState, useCallback } from "react";
import { musicEngine } from "../lib/musicEngine";
import Icon from "./Icon";

/**
 * MusicToggle — Separate music volume control from SFX.
 * Shows a music note icon with hover-reveal volume slider.
 */
export function MusicToggle({ className = "" }: { className?: string }) {
  const [muted, setMuted] = useState(musicEngine.isMuted());
  const [volume, setVolume] = useState(musicEngine.getVolume());
  const [hovered, setHovered] = useState(false);

  const handleToggle = useCallback(() => {
    const newMuted = musicEngine.toggleMute();
    setMuted(newMuted);
  }, []);

  const handleVolumeChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = parseFloat(e.target.value);
      musicEngine.setVolume(val);
      setVolume(val);
      if (muted && val > 0) {
        musicEngine.toggleMute();
        setMuted(false);
      }
    },
    [muted]
  );

  return (
    <div
      className={`relative flex items-center gap-1 ${className}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Volume slider — slides out on hover */}
      <div
        className={`overflow-hidden transition-all duration-300 ease-out ${
          hovered ? "w-20 opacity-100" : "w-0 opacity-0"
        }`}
      >
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={muted ? 0 : volume}
          onChange={handleVolumeChange}
          className="w-full h-1 accent-purple-400 cursor-pointer"
          title={`Music: ${Math.round((muted ? 0 : volume) * 100)}%`}
        />
      </div>

      {/* Music icon button */}
      <button
        onClick={handleToggle}
        className="p-1.5 rounded-md transition-all duration-200 hover:bg-white/10 text-white/70 hover:text-white"
        title={muted ? "Unmute music" : "Mute music"}
        aria-label={muted ? "Unmute music" : "Mute music"}
      >
        <Icon name={muted ? "music_off" : "music"} size={20} />
      </button>
    </div>
  );
}
