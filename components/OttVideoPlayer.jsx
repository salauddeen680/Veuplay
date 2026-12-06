"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import Hls from "hls.js";
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Subtitles,
  Settings,
  Lock,
  Unlock,
  Maximize,
  Minimize,
  Loader2,
  Ticket,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { showToast } from "@/lib/showToast";

const SPEEDS = [0.5, 1, 1.25, 1.5, 2];
const QUALITY_LABELS = { 0: "Auto" };
const SYNC_INTERVAL_MS = 20000;
const WATERMARK_INTERVAL_MS = 15000;

export default function OttVideoPlayer({
  movieId,
  streamData,
  user,
  userEmail,
  userUid,
  onPassExpired,
}) {
  const videoRef = useRef(null);
  const containerRef = useRef(null);
  const hlsRef = useRef(null);
  const hideTimerRef = useRef(null);
  const lastTapRef = useRef(0);
  const sessionStartRef = useRef(Date.now());
  const lastSyncPosRef = useRef(0);
  const expiredRef = useRef(false);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [showControls, setShowControls] = useState(true);
  const [locked, setLocked] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showSubMenu, setShowSubMenu] = useState(false);
  const [levels, setLevels] = useState([]);
  const [currentLevel, setCurrentLevel] = useState(-1);
  const [speed, setSpeed] = useState(1);
  const [subsEnabled, setSubsEnabled] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [ripple, setRipple] = useState(null); // {side: 'left'|'right', key}
  const [watermarkPos, setWatermarkPos] = useState({ top: "10%", left: "8%" });
  const [expiresAt, setExpiresAt] = useState(streamData?.expiresAt || 0);

  const streamUrl = streamData?.streamUrl;

  // ---- Watermark drift ----
  useEffect(() => {
    const corners = [
      { top: "8%", left: "6%" },
      { top: "8%", right: "6%" },
      { bottom: "18%", left: "6%" },
      { bottom: "18%", right: "6%" },
      { top: "40%", left: "45%" },
    ];
    const t = setInterval(() => {
      const next = corners[Math.floor(Math.random() * corners.length)];
      setWatermarkPos(next);
    }, WATERMARK_INTERVAL_MS);
    return () => clearInterval(t);
  }, []);

  // ---- HLS setup ----
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !streamUrl) return;

    expiredRef.current = false;
    setReady(false);

    const isM3u8 = streamUrl.includes(".m3u8") || streamUrl.includes("m3u8");

    if (isM3u8 && Hls.isSupported()) {
      const hls = new Hls({
        maxBufferLength: 30,
        enableWorker: true,
      });
      hlsRef.current = hls;
      hls.loadSource(streamUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        setLevels(hls.levels || []);
        setReady(true);
      });
      hls.on(Hls.Events.LEVEL_SWITCHED, (_, data) => {
        setCurrentLevel(data.level);
      });
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (data.fatal) {
          console.warn("HLS fatal error:", data.type);
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) hls.startLoad();
          else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError();
        }
      });
    } else {
      // Native HLS (Safari) or MP4 fallback
      video.src = streamUrl;
      setReady(true);
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [streamUrl]);

  // ---- Auto-resume + video events ----
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const onLoaded = () => {
      setDuration(video.duration || 0);
      const resumeAt = streamData?.lastWatchedTime || 0;
      if (resumeAt > 5 && resumeAt < (video.duration || Infinity) - 10) {
        video.currentTime = resumeAt;
      }
    };
    const onTime = () => {
      setCurrentTime(video.currentTime);
      if (video.buffered.length > 0) {
        setBuffered(video.buffered.end(video.buffered.length - 1));
      }
    };
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onVol = () => {
      setMuted(video.muted);
      setVolume(video.volume);
    };

    video.addEventListener("loadedmetadata", onLoaded);
    video.addEventListener("timeupdate", onTime);
    video.addEventListener("play", onPlay);
    video.addEventListener("pause", onPause);
    video.addEventListener("volumechange", onVol);

    return () => {
      video.removeEventListener("loadedmetadata", onLoaded);
      video.removeEventListener("timeupdate", onTime);
      video.removeEventListener("play", onPlay);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("volumechange", onVol);
    };
  }, [streamData?.lastWatchedTime]);

  // ---- Hard expiry guard ----
  useEffect(() => {
    if (!expiresAt) return;
    const check = () => {
      if (Date.now() > expiresAt && !expiredRef.current) {
        expiredRef.current = true;
        videoRef.current?.pause();
        onPassExpired?.();
      }
    };
    check();
    const t = setInterval(check, 30000);
    return () => clearInterval(t);
  }, [expiresAt, onPassExpired]);

  // ---- Progress sync every 20s ----
  const syncProgress = useCallback(async () => {
    const video = videoRef.current;
    if (!video || expiredRef.current || !streamData?.passId || !user) return;
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/consume-view", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          passId: streamData.passId,
          movieId,
          currentTime: video.currentTime,
          duration: video.duration || 0,
          sessionStartedAt: sessionStartRef.current,
        }),
      });
      if (res.status === 403) {
        expiredRef.current = true;
        video.pause();
        onPassExpired?.();
        return;
      }
      const data = await res.json();
      if (data.lastWatchedTime) lastSyncPosRef.current = data.lastWatchedTime;
    } catch (err) {
      console.warn("Progress sync failed:", err.message);
    }
  }, [movieId, streamData?.passId, user, onPassExpired]);

  useEffect(() => {
    const t = setInterval(syncProgress, SYNC_INTERVAL_MS);
    return () => clearInterval(t);
  }, [syncProgress]);

  // ---- Auto-hide controls ----
  const revealControls = useCallback(() => {
    setShowControls(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused && !showSettings && !locked) {
        setShowControls(false);
      }
    }, 3000);
  }, [showSettings, locked]);

  useEffect(() => {
    revealControls();
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [revealControls]);

  // ---- Controls ----
  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) v.play();
    else v.pause();
  }, []);

  const seekBy = useCallback((secs) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min((v.duration || 0) - 1, v.currentTime + secs));
    setRipple({ side: secs > 0 ? "right" : "left", key: Date.now() });
    setTimeout(() => setRipple(null), 500);
  }, []);

  const toggleMute = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
  }, []);

  const handleVolume = (val) => {
    const v = videoRef.current;
    if (!v) return;
    v.volume = val;
    v.muted = val === 0;
  };

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
        const orientation = screen.orientation;
        if (orientation && /Mobi|Android/i.test(navigator.userAgent)) {
          orientation.lock?.("landscape").catch(() => {});
        }
      } else {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      }
    } catch (err) {
      console.warn("Fullscreen error:", err.message);
    }
  }, []);

  useEffect(() => {
    const onFsChange = () =>
      setFullscreen(Boolean(document.fullscreenElement || document.webkitFullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("webkitfullscreenchange", onFsChange);
    };
  }, []);

  const setQuality = (idx) => {
    const hls = hlsRef.current;
    if (hls) hls.currentLevel = idx === 0 ? -1 : idx - 1;
    setCurrentLevel(idx === 0 ? -1 : idx - 1);
    setShowSubMenu(false);
    setShowSettings(false);
  };

  const setPlaybackSpeed = (s) => {
    const v = videoRef.current;
    if (v) v.playbackRate = s;
    setSpeed(s);
    setShowSubMenu(false);
    setShowSettings(false);
  };

  const toggleSubs = () => {
    setSubsEnabled((s) => !s);
    showToast({
      title: subsEnabled ? "Subtitles off" : "Subtitles on",
      description: subsEnabled ? undefined : "Subtitle track toggled",
    });
  };

  const handleTap = (e) => {
    if (locked) return;
    const now = Date.now();
    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const isDoubleTap = now - lastTapRef.current < 300;
    lastTapRef.current = now;

    if (isDoubleTap) {
      if (x < rect.width / 3) seekBy(-10);
      else if (x > (rect.width * 2) / 3) seekBy(10);
      else togglePlay();
    } else {
      revealControls();
    }
  };

  // ---- Seek bar ----
  const progressPct = duration > 0 ? (currentTime / duration) * 100 : 0;
  const bufferedPct = duration > 0 ? (buffered / duration) * 100 : 0;

  const handleSeek = (e) => {
    const v = videoRef.current;
    if (!v || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = (e.clientX - rect.left) / rect.width;
    v.currentTime = Math.max(0, Math.min(duration, pct * duration));
  };

  const fmtTime = (secs) => {
    if (!secs || isNaN(secs)) return "0:00";
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    const h = Math.floor(m / 60);
    if (h > 0) return `${h}:${String(m % 60).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  const qualityOptions = useMemo(
    () => [{ idx: 0, label: "Auto" }].concat(
      levels.map((l, i) => ({
        idx: i + 1,
        label: l.height ? `${l.height}p` : `${Math.round((l.bitrate || 0) / 1000)}k`,
      }))
    ),
    [levels]
  );

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full bg-black select-none overflow-hidden group"
      onContextMenu={(e) => e.preventDefault()}
      onMouseMove={revealControls}
      onTouchStart={revealControls}
      onClick={handleTap}
    >
      <video
        ref={videoRef}
        className="absolute inset-0 h-full w-full object-contain"
        playsInline
        autoPlay
        controlsList="nodownload noplaybackrate"
        disablePictureInPicture
        onContextMenu={(e) => e.preventDefault()}
      />

      {/* Watermark */}
      <div
        className="absolute pointer-events-none text-white/20 text-[11px] sm:text-xs font-medium transition-all duration-1000 z-20"
        style={watermarkPos}
      >
        {userEmail} • {userUid?.slice(0, 8) || ""}
      </div>

      {/* Ripple on seek */}
      {ripple && (
        <div
          className={`absolute top-1/2 -translate-y-1/2 ${ripple.side === "left" ? "left-[10%]" : "right-[10%]"} z-30 rounded-full bg-white/20 p-6 animate-ping`}
        >
          {ripple.side === "left" ? (
            <RotateCcw className="h-6 w-6 text-white" />
          ) : (
            <RotateCw className="h-6 w-6 text-white" />
          )}
        </div>
      )}

      {/* Loading spinner */}
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-30">
          <Loader2 className="h-10 w-10 animate-spin text-[#E50914]" />
        </div>
      )}

      {/* Center play overlay (paused) */}
      {ready && !playing && !locked && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            togglePlay();
          }}
          className="absolute inset-0 m-auto h-16 w-16 flex items-center justify-center rounded-full bg-[#E50914]/90 hover:bg-[#E50914] shadow-2xl z-30 transition-transform hover:scale-105"
          aria-label="Play"
        >
          <Play className="h-8 w-8 text-white fill-white ml-1" />
        </button>
      )}

      {/* Screen lock overlay */}
      {locked && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            setLocked(false);
          }}
          className="absolute top-4 right-4 z-40 flex items-center gap-1.5 rounded-full bg-black/70 backdrop-blur px-3 py-2 text-white text-xs"
        >
          <Unlock className="h-4 w-4" /> Unlock
        </button>
      )}

      {/* Bottom control bar */}
      {showControls && !locked && (
        <div
          className="absolute bottom-0 inset-x-0 z-30 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-3 pb-3 pt-8 transition-opacity"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Seek bar */}
          <div
            className="relative h-6 flex items-center cursor-pointer group/seek"
            onClick={handleSeek}
          >
            <div className="absolute inset-x-0 h-1 rounded-full bg-white/20 overflow-hidden">
              <div className="h-full bg-white/30" style={{ width: `${bufferedPct}%` }} />
            </div>
            <div
              className="absolute left-0 h-1 rounded-full bg-[#E50914]"
              style={{ width: `${progressPct}%` }}
            />
            <div
              className="absolute h-3.5 w-3.5 rounded-full bg-[#E50914] shadow-lg scale-0 group-hover/seek:scale-100 transition-transform"
              style={{ left: `calc(${progressPct}% - 7px)` }}
            />
          </div>

          <div className="flex items-center justify-between gap-1 mt-1">
            {/* Left group */}
            <div className="flex items-center gap-1 sm:gap-2">
              <button onClick={togglePlay} className="p-2 text-white hover:text-[#E50914]">
                {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
              </button>
              <button onClick={() => seekBy(-10)} className="p-2 text-white hover:text-[#E50914]">
                <RotateCcw className="h-5 w-5" />
              </button>
              <button onClick={() => seekBy(10)} className="p-2 text-white hover:text-[#E50914]">
                <RotateCw className="h-5 w-5" />
              </button>

              <div className="hidden sm:flex items-center gap-2">
                <button onClick={toggleMute} className="p-2 text-white hover:text-[#E50914]">
                  {muted || volume === 0 ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => handleVolume(parseFloat(e.target.value))}
                  className="w-16 accent-[#E50914] h-1"
                />
              </div>

              <span className="text-xs text-zinc-300 tabular-nums ml-1">
                {fmtTime(currentTime)} / {fmtTime(duration)}
              </span>
            </div>

            {/* Right group */}
            <div className="flex items-center gap-0.5 sm:gap-1 relative">
              <button
                onClick={toggleSubs}
                className={`p-2 ${subsEnabled ? "text-[#E50914]" : "text-white hover:text-[#E50914]"}`}
              >
                <Subtitles className="h-5 w-5" />
              </button>

              <button
                onClick={() => setShowSettings((s) => !s)}
                className="p-2 text-white hover:text-[#E50914]"
              >
                <Settings className="h-5 w-5" />
              </button>

              <button onClick={() => setLocked(true)} className="p-2 text-white hover:text-[#E50914]">
                <Lock className="h-5 w-5" />
              </button>

              <button onClick={toggleFullscreen} className="p-2 text-white hover:text-[#E50914]">
                {fullscreen ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
              </button>

              {/* Settings popup */}
              {showSettings && (
                <div className="absolute bottom-12 right-2 rounded-xl bg-[#141420]/95 backdrop-blur border border-white/10 p-3 w-48 text-sm text-white shadow-2xl">
                  <div className="space-y-3">
                    <div>
                      <p className="text-xs text-zinc-400 mb-1.5">Quality</p>
                      <div className="grid grid-cols-2 gap-1">
                        {qualityOptions.map((q) => (
                          <button
                            key={q.idx}
                            onClick={() => setQuality(q.idx)}
                            className={`rounded px-2 py-1 text-xs ${
                              (currentLevel === -1 && q.idx === 0) || currentLevel === q.idx - 1
                                ? "bg-[#E50914] text-white"
                                : "bg-white/5 text-zinc-300 hover:bg-white/10"
                            }`}
                          >
                            {q.label}
                          </button>
                        ))}
                        {qualityOptions.length === 1 && (
                          <span className="col-span-2 text-xs text-zinc-500">Single quality stream</span>
                        )}
                      </div>
                    </div>
                    <div>
                      <p className="text-xs text-zinc-400 mb-1.5">Playback Speed</p>
                      <div className="grid grid-cols-3 gap-1">
                        {SPEEDS.map((s) => (
                          <button
                            key={s}
                            onClick={() => setPlaybackSpeed(s)}
                            className={`rounded px-2 py-1 text-xs ${
                              speed === s
                                ? "bg-[#E50914] text-white"
                                : "bg-white/5 text-zinc-300 hover:bg-white/10"
                            }`}
                          >
                            {s}x
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Expired overlay */}
      {expiredRef.current && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-black/95 text-center px-6">
          <Ticket className="h-12 w-12 text-[#F59E0B]" />
          <h2 className="text-xl font-bold text-white">Ticket9 Pass Expired</h2>
          <p className="text-sm text-zinc-400 max-w-xs">
            Your 48-hour watch window for this movie has ended. Renew now to keep watching.
          </p>
          <Button
            onClick={() => (window.location.href = `/movie/${movieId}`)}
            className="bg-[#F59E0B] hover:bg-[#d97706] text-black font-bold rounded-xl"
          >
            <RefreshCw className="h-4 w-4 mr-2" /> Renew Now
          </Button>
        </div>
      )}
    </div>
  );
}
