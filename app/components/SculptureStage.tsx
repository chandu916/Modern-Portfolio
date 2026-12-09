"use client";

import { useState } from "react";
import { Pause, Play } from "lucide-react";
import Sculpture from "./Sculpture";

export default function SculptureStage() {
  const [paused, setPaused] = useState(false);
  const [live, setLive] = useState(false);

  return (
    <div className="sculpture-stage">
      <div className="sculpture-plane" aria-hidden="true">
        <Sculpture paused={paused} onLiveChange={setLive} />
      </div>
      {live && (
        <button
          type="button"
          className="scene-toggle"
          aria-label={paused ? "Play sculpture animation" : "Pause sculpture animation"}
          onClick={() => setPaused((current) => !current)}
        >
          {paused ? <Play size={12} /> : <Pause size={12} />}
          <span>{paused ? "Play motion" : "Pause motion"}</span>
        </button>
      )}
    </div>
  );
}
