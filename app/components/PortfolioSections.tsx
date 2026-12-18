import Image from "next/image";
import type { CSSProperties } from "react";
import { ArrowUpRight, Plus } from "lucide-react";
import portrait from "../../public/team/chandhan-m.jpg";
import ProjectGallery from "./ProjectGallery";
import SculptureStage from "./SculptureStage";
import foliage from "../assets/foliage.webp";
import forum from "../assets/forum.webp";
import payment from "../assets/payment.webp";
import "./portfolio-sections.css";
import "./projects.css";

const projects = [
  {
    name: "Planty",
    category: "E-commerce",
    visual: "planty",
    summary: "A plant shop that takes a customer from browsing bonsai and herbs through to a cart and delivery registration.",
    stack: "Next.js · Tailwind CSS · MongoDB",
    url: "https://planty-virid.vercel.app/",
    link: "Visit Planty",
  },
  {
    name: "Stack Overflow Clone",
    category: "Community platform",
    visual: "questions",
    summary: "A place to ask a technical question, tag the topic, and vote on answers from the community.",
    stack: "React · MongoDB · CSS",
    url: "https://stackoverflow-frontend-85zb.onrender.com/",
    link: "Visit the platform",
  },
  {
    name: "Basic Banking System",
    category: "Personal banking",
    visual: "banking",
    summary: "Sign in, check your balance, transfer money and review your transaction history.",
    stack: "JavaScript · Node.js · HTML · CSS",
    url: "https://github.com/chandu916/Banking_system",
    link: "View source",
  },
] as const;

const studies = [
  ["Cyber Ranges on AWS", "An AWS environment where university students can practice detecting and mitigating attacks in a controlled setting."],
  ["Network Intrusion Detection", "A Python project that uses a decision tree to classify incoming network packets and flag potential attacks."],
  ["Crowd-Sourced Question Banks", "A web platform where contributors submit exam questions and institutions assemble standardized papers."],
];

const roles = [
  {
    title: "Quality Engineer",
    employer: "LTIMindtree",
    dates: "Nov 2024 – Present",
    place: "Bengaluru · Hybrid",
    detail: "I automate end-to-end tests in Playwright and validate the data that moves through AWS Glue pipelines.",
  },
  {
    title: "SDET Apprentice",
    employer: "LTIMindtree",
    dates: "Aug – Oct 2024",
    place: "Bhubaneswar · On-site",
    detail: "I studied Core Java, web development, and manual testing alongside senior engineers.",
  },
  {
    title: "Full-stack Web Developer Intern",
    employer: "NullClass",
    dates: "Jan – Mar 2024",
    place: "Remote",
    detail: "I built REST APIs with Node.js and Express and connected them to responsive React interfaces.",
  },
];

const artwork = { planty: foliage, questions: forum, banking: payment };

export default function PortfolioSections() {
  return (
    <div className="pf-sections">
      <section id="projects" className="pf-work" aria-labelledby="pf-work-title">
        <span id="work" className="pf-anchor" aria-hidden="true" />
        <ProjectGallery>
          {projects.map((project, index) => (
            <article
              className="pf-project"
              key={project.name}
              id={`project-${project.visual}`}
              style={{ "--project-index": index } as CSSProperties}
            >
              <div className="pf-project-card">
                <div className="pf-art">
                  <div className="pf-visual-plane">
                    <Image fill src={artwork[project.visual]} alt="" sizes="(max-width: 720px) 90vw, 50vw" draggable={false} />
                  </div>
                </div>
                <div className="pf-description">
                  <p className="pf-caption">{project.category}</p>
                  <h3>{project.name}</h3>
                  <p>{project.summary}</p>
                  <p className="pf-stack">{project.stack}</p>
                  <a className="pf-link" href={project.url}>{project.link} <ArrowUpRight size={16} aria-hidden="true" /></a>
                </div>
              </div>
            </article>
          ))}
        </ProjectGallery>
        <div className="pf-studies pf-wrap" data-reveal="up">
          <h3>Other projects</h3>
          <div>
            {studies.map(([name, description]) => (
              <details key={name}>
                <summary>{name}<Plus size={16} aria-hidden="true" /></summary>
                <p>{description}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
      <section id="experience" className="pf-experience" aria-labelledby="pf-experience-title">
        <div className="pf-career">
          <div className="pf-systems-backdrop" aria-hidden="true" />
          <div className="pf-wrap">
            <h2 className="pf-display" id="pf-experience-title">Experience<em>.</em></h2>
            <div className="pf-timeline">
              {roles.map((role, index) => (
                <article key={role.title} style={{ "--role-index": index } as CSSProperties}>
                  <p className="pf-caption">{role.dates}</p>
                  <h3>{role.title}</h3>
                  <p className="pf-company">{role.employer} <span>·</span> {role.place}</p>
                  <p>{role.detail}</p>
                </article>
              ))}
            </div>
            <div className="career-line" aria-hidden="true" />
          </div>
        </div>
      </section>
      <section id="about" className="pf-about" aria-labelledby="pf-about-title">
        <span id="team" className="pf-anchor" aria-hidden="true" />
        <div className="pf-wrap pf-about-grid">
          <div className="pf-portrait" data-reveal="left">
            <Image src={portrait} alt="Chandhan Madapakula" sizes="(max-width: 700px) 88vw, 390px" />
          </div>
          <div className="pf-about-copy" data-reveal="right">
            <h2 className="pf-display" id="pf-about-title">About <em>me.</em></h2>
            <p>I’m Chandhan Madapakula, a quality engineer and full-stack developer based in Bengaluru, India.</p>
            <p>I started out building web applications. At LTIMindtree, I work on what happens after a feature is built, from the browser tests that exercise it to the checks on the data behind it.</p>
            <dl>
              <div><dt>Quality</dt><dd>Playwright, test automation, CI/CD</dd></div>
              <div><dt>Development</dt><dd>React, Next.js, Node.js, Express</dd></div>
              <div><dt>Data &amp; cloud</dt><dd>MongoDB, AWS Glue, Python</dd></div>
            </dl>
          </div>
        </div>
      </section>
      <footer id="contact" className="pf-contact" aria-labelledby="pf-contact-title">
        <div className="pf-wrap">
          <div className="pf-contact-grid">
            <div data-reveal="up">
              <h2 className="pf-display" id="pf-contact-title">Get in <em>touch.</em></h2>
              <a className="pf-email" href="mailto:cchandhan021@gmail.com">cchandhan021@gmail.com <ArrowUpRight aria-hidden="true" /></a>
            </div>
            <div className="pf-contact-sculpture"><SculptureStage /></div>
          </div>
          <div className="pf-footer">
            <span>Chandhan Madapakula</span>
            <div>
              <a className="pf-link" href="https://github.com/chandu916">GitHub <ArrowUpRight size={14} aria-hidden="true" /></a>
              <a className="pf-link" href="https://www.linkedin.com/in/chandhan-profile/">LinkedIn <ArrowUpRight size={14} aria-hidden="true" /></a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
