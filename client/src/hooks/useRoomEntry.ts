/** Opening a room or joining a friend's: shared by the website's home page and the app's title screen. */
import { useState } from "react";
import { useLocation } from "wouter";
import { usePlayerId } from "./usePlayerId";

// Kept out of the first load: the engine brings the card data and Supabase with it.
const engine = () => import("@/lib/gameEngine");

const sound = (name: "card_shuffle" | "teleport") => {
  import("@/lib/soundEngine").then((m) => m.soundEngine.play(name)).catch(() => {});
};

export function useRoomEntry() {
  const playerId = usePlayerId();
  const [, setLocation] = useLocation();
  const [username, setUsername] = useState(() => localStorage.getItem("7sins_username") || "");
  const [roomCode, setRoomCode] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    if (!username.trim()) { setError("A name, sinner. Even the damned have names."); return; }
    setError(null); setIsCreating(true);
    sound("card_shuffle");
    localStorage.setItem("7sins_username", username.trim());
    try {
      const { createGame } = await engine();
      const result = await createGame(playerId, username.trim());
      setLocation(`/lobby/${result.gameId}`);
    } catch (err) {
      console.error("[CreateGame]", err);
      setError("The cathedral rejects your offering. Please try again.");
    } finally { setIsCreating(false); }
  };

  const handleJoin = async () => {
    if (!username.trim()) { setError("A name. The confessional requires a name."); return; }
    if (!roomCode.trim()) { setError("The sacred code. Your fellow sinner should have given you one."); return; }
    setError(null); setIsJoining(true);
    sound("teleport");
    localStorage.setItem("7sins_username", username.trim());
    try {
      const { joinGame } = await engine();
      const result = await joinGame(roomCode.trim().toUpperCase(), playerId, username.trim());
      setLocation(`/lobby/${result.gameId}`);
    } catch (err) {
      console.error("[JoinGame]", err);
      const msg = err instanceof Error ? err.message.toLowerCase() : "";
      if (msg.includes("not found") || msg.includes("invalid")) {
        setError("Invalid code. The cathedral doors remain sealed.");
      } else if (msg.includes("full")) {
        setError("This penance is full. Seek another congregation.");
      } else {
        setError("The cathedral doors remain sealed. Please try again.");
      }
    } finally { setIsJoining(false); }
  };

  return { playerId, username, setUsername, roomCode, setRoomCode, isCreating, isJoining, error, setError, handleCreate, handleJoin };
}
