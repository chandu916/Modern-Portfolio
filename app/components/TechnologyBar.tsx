import { Pause, Play } from "lucide-react";
import { FaAws } from "react-icons/fa6";
import {
  SiJavascript, SiMongodb, SiNextdotjs, SiNodedotjs, SiPython,
  SiReact, SiTailwindcss,
} from "react-icons/si";
import "./technology-bar.css";

// Playwright's mark from Simple Icons 11.15.0 (CC0).
function PlaywrightMark() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M23.996 7.462c-.056.837-.257 2.135-.716 3.85-.995 3.715-4.27 10.874-10.42 9.227-6.15-1.65-5.407-9.487-4.412-13.201.46-1.716.934-2.94 1.305-3.694.42-.853.846-.289 1.815.523.684.573 2.41 1.791 5.011 2.488 2.601.697 4.706.506 5.583.352 1.245-.219 1.897-.494 1.834.455Zm-9.807 3.863s-.127-1.819-1.773-2.286c-1.644-.467-2.613 1.04-2.613 1.04Zm4.058 4.539-7.769-2.172s.446 2.306 3.338 3.153c2.862.836 4.43-.98 4.43-.981Zm2.701-2.51s-.13-1.818-1.773-2.286c-1.644-.469-2.612 1.038-2.612 1.038ZM8.57 18.23c-4.749 1.279-7.261-4.224-8.021-7.08C.197 9.831.044 8.832.003 8.188c-.047-.73.455-.52 1.415-.354.677.118 2.3.261 4.308-.28a11.28 11.28 0 0 0 2.41-.956c-.058.197-.114.4-.17.61-.433 1.618-.827 4.055-.632 6.426-1.976.732-2.267 2.423-2.267 2.423l2.524-.715c.227 1.002.6 1.987 1.15 2.838a5.914 5.914 0 0 1-.171.049Zm-4.188-6.298c1.265-.333 1.363-1.631 1.363-1.631l-3.374.888s.745 1.076 2.01.743Z" />
    </svg>
  );
}

const technologies = [
  { name: "Playwright", Icon: PlaywrightMark },
  { name: "React", Icon: SiReact },
  { name: "AWS", Icon: FaAws },
  { name: "Next.js", Icon: SiNextdotjs },
  { name: "Python", Icon: SiPython },
  { name: "Node.js", Icon: SiNodedotjs },
  { name: "Tailwind CSS", Icon: SiTailwindcss },
  { name: "MongoDB", Icon: SiMongodb },
  { name: "JavaScript", Icon: SiJavascript },
];

export default function TechnologyBar() {
  return (
    <section className="tech-roll" aria-label="Technologies I work with">
      <div className="tech-roll-window">
        <div className="tech-roll-track">
          {[false, true].map((duplicate) => (
            <ul key={String(duplicate)} aria-hidden={duplicate || undefined}>
              {technologies.map(({ name, Icon }) => (
                <li key={name}>
                  <Icon aria-hidden="true" /><span>{name}</span>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
      <label className="tech-roll-toggle" title="Pause or resume technology animation">
        <input type="checkbox" aria-label="Pause technology animation" />
        <Pause size={14} aria-hidden="true" />
        <Play size={14} aria-hidden="true" />
      </label>
    </section>
  );
}
