import Image from "next/image";
import { ArrowUpRight, Check, Plus } from "lucide-react";
import portrait from "../../public/team/chandhan-m.jpg";
import ProjectGallery from "./ProjectGallery";
import "./portfolio-sections.css";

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
    summary: "A web app for signing in, checking an account balance, transferring money, and reviewing transaction history.",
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

function ProjectVisual({ kind }: { kind: (typeof projects)[number]["visual"] }) {
  if (kind === "planty") {
    return (
      <div className="pf-art pf-plant" aria-hidden="true">
        <div className="pf-foliage">
          <i className="pf-leaf pf-leaf-back" />
          <i className="pf-leaf pf-leaf-left" />
          <i className="pf-leaf pf-leaf-right" />
          <i className="pf-leaf pf-leaf-front" />
        </div>
        <span className="pf-art-signature">Planty</span>
      </div>
    );
  }

  if (kind === "questions") {
    return (
      <div className="pf-art pf-questions" aria-hidden="true">
        <div className="pf-dialog pf-question-sheet">?</div>
        <div className="pf-dialog pf-answer-sheet"><Check strokeWidth={2} /></div>
      </div>
    );
  }

  return (
    <div className="pf-art pf-banking" aria-hidden="true">
      <div className="pf-payment pf-payment-back"><i /></div>
      <div className="pf-payment pf-payment-front">
        <div className="pf-payment-marks"><i /><i /></div>
        <span>Account transfer</span><ArrowUpRight />
      </div>
    </div>
  );
}

export default function PortfolioSections() {
  return (
    <div className="pf-sections">
      <section id="projects" className="pf-work" aria-labelledby="pf-work-title">
        <span id="work" className="pf-anchor" aria-hidden="true" />
        <div className="pf-wrap">
          <ProjectGallery>
            {projects.map((project) => (
              <article className="pf-project" key={project.name} id={`project-${project.visual}`}>
                <ProjectVisual kind={project.visual} />
                <div className="pf-description">
                  <p className="pf-caption">{project.category}</p>
                  <h3>{project.name}</h3>
                  <p>{project.summary}</p>
                  <p className="pf-stack">{project.stack}</p>
                  <a className="pf-link" href={project.url}>{project.link} <ArrowUpRight size={16} aria-hidden="true" /></a>
                </div>
              </article>
            ))}
          </ProjectGallery>
          <div className="pf-studies" data-reveal="up">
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
        </div>
      </section>
      <section id="experience" className="pf-experience" aria-labelledby="pf-experience-title">
        <div className="pf-wrap pf-columns">
          <h2 className="pf-display" id="pf-experience-title" data-reveal="left">Experience.</h2>
          <div className="pf-timeline">
            {roles.map((role) => (
              <article key={role.title} data-reveal="right">
                <p className="pf-caption">{role.dates}</p>
                <h3>{role.title}</h3>
                <p className="pf-company">{role.employer} <span>·</span> {role.place}</p>
                <p>{role.detail}</p>
              </article>
            ))}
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
            <div className="contact-sculpture-slot" aria-hidden="true" />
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
