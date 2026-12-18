"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowDownRight, BookOpen, Hand, Laptop, MapPin, Moon, Pause, Play, Sun, Volume2, VolumeX } from "lucide-react";
import { FaGithub, FaLinkedinIn } from "react-icons/fa6";
import backdrop from "../assets/studio.webp";
import { animate } from "./studio/animate";
import type { Activity } from "./studio/routine";
import "./opening.css";

const gestures = [
  { key: "wave", label: "Wave", Icon: Hand },
  { key: "code", label: "Code", Icon: Laptop },
  { key: "read", label: "Read", Icon: BookOpen },
] as const;

function greet() {
  if (!("speechSynthesis" in window) || window.speechSynthesis.speaking) return;
  const greeting = new SpeechSynthesisUtterance("Hi!");
  greeting.lang = "en-IN";
  greeting.rate = .95;
  window.speechSynthesis.speak(greeting);
}

export default function Opening() {
  const room = useRef<HTMLElement>(null);
  const controls = useRef<ReturnType<typeof animate> | null>(null);
  const [current, setCurrent] = useState<Activity>("idle");
  const [bedtime, setBedtime] = useState(false);
  const [paused, setPaused] = useState(false);
  const [voice, setVoice] = useState(false);
  const enabled = useRef(false);

  useEffect(() => {
    const root = room.current!;
    root.toggleAttribute("data-speech", "speechSynthesis" in window && "SpeechSynthesisUtterance" in window);
    const studio = animate(root, activity => {
      if (activity === "wave" && enabled.current) greet();
      setCurrent(activity);
    }, setPaused, setBedtime);
    controls.current = studio;
    return () => {
      studio.dispose();
      controls.current = null;
    };
  }, []);

  function toggleVoice() {
    enabled.current = !enabled.current;
    setVoice(enabled.current);
    if (enabled.current) controls.current?.select("wave");
  }

  return (
    <section id="home" className="studio" aria-labelledby="hero-title" data-activity={current} data-paused={paused} ref={room}>
      <span id="intro" aria-hidden="true" />
      <div className="studio-intro" aria-hidden="true"><span>Beyond code<span>.</span></span></div>
      <div className="room">
        <div className="panorama" aria-hidden="true">
          <Image src={backdrop} className="room-photo" alt="" fill preload sizes="(max-aspect-ratio: 2/1) 200vh, 100vw" />
          <div className="window-sky"><i /></div>
          <div className="walnut-wall" />
        </div>
        <div className="workspace">
          <div className="character">
            <div className="studio-poster" aria-hidden="true" />
            <canvas aria-hidden="true" />
            <button className="face-target" type="button" aria-label="Say hi to Chandhan"
              onClick={() => controls.current?.select("wave")} />
            <button type="button" className="laptop-target" aria-label="Work at the laptop"
              onClick={() => controls.current?.select("code")} />
            <button type="button" className="books-target" aria-label="Pick up a book"
              onClick={() => controls.current?.select("read")} />
            <span className="hello" aria-hidden="true">Hi!</span>
            <div className="editor" aria-hidden="true">
              <div><i /><i /><i /></div>
              <code><b>await</b> page.goto(<em>&apos;/&apos;</em>)</code>
              <code><b>await</b> expect(title)</code>
              <code>  .toBeVisible()</code>
            </div>
          </div>
        </div>
      </div>
      <div className="introduction">
        <div className="location"><MapPin aria-hidden="true" size={16} /> Bengaluru, India <time /></div>
        <h1 id="hero-title">Chandhan <span>Madapakula<span className="period">.</span></span></h1>
        <p>Quality Engineer <span>&amp;</span> Full-stack Developer</p>
        <div className="hero-links">
          <a href="#projects" className="view-work">View my work <ArrowDownRight size={18} aria-hidden="true" /></a>
          <a href="https://github.com/chandu916" aria-label="GitHub"><FaGithub size={21} /></a>
          <a href="https://www.linkedin.com/in/chandhan-profile/" aria-label="LinkedIn"><FaLinkedinIn size={19} /></a>
        </div>
      </div>
      <div className="studio-footer">
        <a href="#projects" className="scroll-work"><ArrowDown size={16} aria-hidden="true" /> Scroll to explore</a>
        <div className="activity" role="group" aria-label="Control Chandhan’s character">
          {gestures.map(({ key, label, Icon }) => (
            <button type="button" key={key} aria-pressed={key === current} onClick={() => controls.current?.select(key)}>
              <Icon size={17} aria-hidden="true" /> {label}
            </button>
          ))}
          <button type="button" className="bedtime" title={bedtime ? "Return to the desk" : "Preview bedtime at 9 PM IST"}
            onClick={() => controls.current?.select(bedtime ? "wake" : "bedtime")} aria-pressed={bedtime}>
            {bedtime ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
            {bedtime ? "Wake" : "Sleep"}
          </button>
          <button className="audio" aria-label="Spoken greeting" title="Spoken greeting" type="button" aria-pressed={voice} onClick={toggleVoice}>
            {voice ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button className="stop" aria-label={paused ? "Play animation" : "Pause animation"}
            onClick={() => controls.current?.pause(!paused)} type="button">
            {paused ? <Play size={16} /> : <Pause size={16} />}
          </button>
        </div>
      </div>
    </section>
  );
}
