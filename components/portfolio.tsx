"use client";

import { FormEvent, MouseEvent, useEffect, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { CustomCursor } from "./custom-cursor";

const ease = [0.22, 1, 0.36, 1] as const;
const portraitUrl = "https://lh3.googleusercontent.com/aida-public/AB6AXuC4Z3gATP5D2Am39l-hgMg9l5f-qIA9RfnZG-F2pN-Kp-BHHArg4-TkV01ApTSBv-jJDED_ZiIKgdMxmS2vCgr1OndkzCxUuA2TqPbelrrKyPvIXrkosQZilDgGtDDdeeVp1rUieluFo-vR3BMSrW6n3kDa1hqOMhdLYTfyFYwTuBxIpmnhA1iU5XxLM3MmzG6WbZM94VWwGCtbK-5mwB5rQngONpoQRAXb-pyG8iKk8ENttmJHGkNEHX-kg2JZaCmni-A";

function Reveal({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  return <motion.div className={className} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15 }} transition={{ duration: 0.8, delay, ease }}>{children}</motion.div>;
}

function Background() {
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const x = useSpring(mouseX, { damping: 40, stiffness: 80 });
  const y = useSpring(mouseY, { damping: 40, stiffness: 80 });

  useEffect(() => {
    const move = (event: globalThis.MouseEvent) => { mouseX.set(event.clientX); mouseY.set(event.clientY); };
    window.addEventListener("mousemove", move);
    return () => window.removeEventListener("mousemove", move);
  }, [mouseX, mouseY]);

  return <><div className="shader-bg" /><div className="grain-overlay" /><div className="grid-overlay" /><motion.div className="cursor-light" style={{ x: useTransform(x, value => value - 300), y: useTransform(y, value => value - 300) }} /></>;
}

const navigation = ["ABOUT", "SKILLS", "PROJECTS", "CONTACT", "CONNECT"];
const navTarget: Record<string, string> = { ABOUT: "about", SKILLS: "skills", PROJECTS: "projects", CONTACT: "contact", CONNECT: "connect" };

function Navigation() {
  const [active, setActive] = useState("ABOUT");
  const [menuOpen, setMenuOpen] = useState(false);
  const go = (label: string) => setActive(label);
  return <>
    <motion.nav className="desktop-nav" initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease }}>
      <a className="brand" href="#hero">SRIJIT</a>
      <div className="nav-items">{navigation.map(label => <a key={label} href={`#${navTarget[label]}`} onClick={() => go(label)} className={`nav-link ${active === label ? "active" : ""}`}>{label}</a>)}</div>
    </motion.nav>
    <motion.nav className="mobile-nav" initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease }}>
      <div className="mobile-nav-bar">
        <a className="brand" href="#hero" onClick={() => setMenuOpen(false)}>SRIJIT</a>
        <button className="menu-toggle" type="button" aria-label="Toggle navigation" aria-expanded={menuOpen} aria-controls="mobile-menu" onClick={() => setMenuOpen(open => !open)}>
          <span className="material-symbols-outlined">{menuOpen ? "close" : "menu"}</span>
        </button>
      </div>
      <div id="mobile-menu" className={`mobile-menu ${menuOpen ? "open" : ""}`}>
        <div className="mobile-menu-links">
          {navigation.map(label => <a key={label} href={`#${navTarget[label]}`} onClick={() => { go(label); setMenuOpen(false); }} className={`nav-link ${active === label ? "active" : ""}`}>{label}</a>)}
        </div>
      </div>
    </motion.nav>
  </>;
}

function Hero() {
  const rotateX = useMotionValue(0);
  const rotateY = useMotionValue(0);
  const springX = useSpring(rotateX, { stiffness: 180, damping: 18 });
  const springY = useSpring(rotateY, { stiffness: 180, damping: 18 });
  const [glow, setGlow] = useState({ x: "50%", y: "50%" });
  const onMove = (event: MouseEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - box.left; const y = event.clientY - box.top;
    rotateX.set(((y - box.height / 2) / (box.height / 2)) * -10);
    rotateY.set(((x - box.width / 2) / (box.width / 2)) * 10);
    setGlow({ x: `${(x / box.width) * 100}%`, y: `${(y / box.height) * 100}%` });
  };
  return <section id="hero" className="hero">
    <div className="hero-copy">
      <Reveal delay={0.1}><div className="eyebrow live"><i />CURRENTLY EXPLORING AI + SOFTWARE + DATA + IOT</div></Reveal>
      <motion.h1 initial={{ opacity: 0, y: "100%" }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: 0.2, ease }}>Exploring intelligent systems</motion.h1>
      <motion.h1 className="hero-heading-second" initial={{ opacity: 0, y: "100%" }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: 0.32, ease }}>and building useful technology.</motion.h1>
      <Reveal delay={0.42}><p className="hero-summary">M.Sc. Student focusing on the intersection of artificial intelligence, machine learning, and physical hardware.<span>AI / ML • SOFTWARE • DATA • IOT</span></p></Reveal>
      <Reveal delay={0.52}><a className="primary-button" href="#projects"><span>01/</span> VIEW PROJECTS</a></Reveal>
    </div>
    <Reveal delay={0.28} className="portrait-stage" ><div className="portrait-area" onMouseMove={onMove} onMouseLeave={() => { rotateX.set(0); rotateY.set(0); setGlow({ x: "50%", y: "50%" }); }}>
      <motion.div className="portrait" style={{ rotateX: springX, rotateY: springY, "--mouse-x": glow.x, "--mouse-y": glow.y } as React.CSSProperties}>
        <img src={portraitUrl} alt="Srijit portrait" />
        <div className="orbit" />
        <div className="role-badge"><span className="material-symbols-outlined">memory</span>SYSTEMS<br />ENGINEER</div>
      </motion.div>
    </div></Reveal>
  </section>;
}

function SectionLabel({ number, children }: { number: string; children: React.ReactNode }) { return <h2 className="section-label"><span>{number} /</span> {children}</h2>; }
function Chip({ children }: { children: React.ReactNode }) { return <span className="chip">{children}</span>; }

function About() {
  return <section id="about" className="section about"><div className="about-grid"><Reveal><SectionLabel number="01">ABOUT</SectionLabel></Reveal><div className="about-content"><Reveal><h3>I like turning ideas into working systems.</h3><p>My approach blends academic rigor with practical engineering. Whether it&apos;s training a computer vision model or wiring a microcontroller, the goal is always to build something that functions elegantly in the real world.</p></Reveal><Reveal delay={0.12} className="bio-data"><div><small>STUDYING</small><strong>M.Sc. in AI &amp; ML</strong></div><div><small>INSTITUTION</small><strong>CIT</strong></div><div><small>INTERESTED IN</small><div className="chips"><Chip>Computer Vision</Chip><Chip>Embedded Systems</Chip><Chip>Data Engineering</Chip></div></div></Reveal></div></div></section>;
}

const programming = [["Python", "ADVANCED"], ["C / C++", "INTERMEDIATE"], ["JavaScript", "INTERMEDIATE"], ["SQL", "ADVANCED"]];
function SkillCard({ icon, title, children }: { icon: string; title: string; children: React.ReactNode }) { return <Reveal className="skill-card"><h3><span className="material-symbols-outlined">{icon}</span>{title}</h3>{children}</Reveal>; }
function Skills() {
  return <section id="skills" className="section muted-section"><Reveal><SectionLabel number="02">TECHNOLOGY MAP</SectionLabel></Reveal><div className="skill-grid"><SkillCard icon="code" title="PROGRAMMING"><div className="proficiency">{programming.map(([skill, level]) => <div key={skill}><span>{skill}</span><small>{level}</small></div>)}</div></SkillCard><SkillCard icon="psychology" title="AI / ML &amp; DATA"><div className="chips dark-chips">{["TensorFlow", "PyTorch", "Pandas", "NumPy", "OpenCV", "Scikit-Learn"].map(item => <Chip key={item}>{item}</Chip>)}</div></SkillCard><SkillCard icon="router" title="IOT &amp; HARDWARE"><div className="chips dark-chips">{["Arduino", "Raspberry Pi", "Sensors/Actuators", "ESP32"].map(item => <Chip key={item}>{item}</Chip>)}</div></SkillCard></div></section>;
}

const projects = [{ title: "Smart Solar Tracker", description: "An intelligent solar-panel monitoring system using ESP32-CAM and IoT technology to observe solar panels and identify issues such as leaves, bird droppings and other obstacles that may affect panel performance.", tags: ["ESP32-CAM", "IOT", "COMPUTER VISION", "EMBEDDED SYSTEMS", "PYTHON"], githubUrl: "https://github.com/Srijit-stack" }, { title: "Misha Fashions", description: "A modern e-commerce website for a women&apos;s boutique, combining fashion shopping with an AI-powered chatbot that helps customers communicate their stitching and customization requirements.", tags: ["REACT", "DJANGO", "AI CHATBOT", "E-COMMERCE", "DATABASE"], githubUrl: "https://github.com/Srijit-stack" }, { title: "TRACE", description: "An AI-powered document intelligence and risk analysis platform that processes business documents, extracts obligations and deadlines, identifies potential inconsistencies, and connects findings to supporting evidence to help organizations manage risks and make informed decisions.", tags: ["NEXT.JS", "TYPESCRIPT", "FASTAPI", "PYTHON", "AI/ML", "DOCUMENT INTELLIGENCE"], githubUrl: "https://github.com/Srijit-stack" }];
function Projects() {
  return <section id="projects" className="section projects"><Reveal><SectionLabel number="03">PROJECTS I&apos;M WORKING ON</SectionLabel></Reveal><div className="project-list">{projects.map((project, index) => <Reveal key={project.title} delay={index * 0.08}><a href={project.githubUrl} target="_blank" rel="noopener noreferrer" className="project"><span className="project-no">{String(index + 1).padStart(2, "0")}</span><div><h3>{project.title}</h3><p>{project.description}</p><div className="project-tags">{project.tags.map((tag, tagIndex) => <span key={tag}>{tag}{tagIndex < project.tags.length - 1 && <b>•</b>}</span>)}</div></div></a></Reveal>)}</div></section>;
}

function Contact() {
const [submitted, setSubmitted] = useState(false);
const [sending, setSending] = useState(false);

const submit = async (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();

  const form = event.currentTarget;
  setSending(true);
  setSubmitted(false);

  try {
    const response = await fetch("https://formspree.io/f/xbgjygzj", {
      method: "POST",
      body: new FormData(form),
      headers: {
        Accept: "application/json",
      },
    });

    if (response.ok) {
      setSubmitted(true);
      form.reset();
    } else {
      alert("Something went wrong. Please try again.");
    }
  } catch {
    alert("Unable to send the message. Please check your connection.");
  } finally {
    setSending(false);
  }
};  return <section id="contact" className="section muted-section contact"><div><Reveal><SectionLabel number="04">CONTACT</SectionLabel><h3 className="contact-heading">Let&apos;s build something useful.</h3></Reveal><form onSubmit={submit}><label>NAME<input name="name" placeholder="John Doe" required /></label><label>EMAIL<input name="email" type="email" placeholder="john@example.com" required /></label><label>MESSAGE<textarea name="message" rows={3} placeholder="Hello..." required /></label><button className="primary-button" type="submit" disabled={sending}>
  {sending ? "SENDING..." : "SEND MESSAGE"}
</button><AnimatePresence>{submitted && <motion.p className="form-note" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>Thanks — your message is sent.</motion.p>}</AnimatePresence></form></div><Reveal delay={0.1} className="connect" ><SectionLabel number="05">CONNECT</SectionLabel><div className="connect-list"><SocialLink icon="code_blocks" name="GITHUB" handle="Srijit-stack" href="https://github.com/Srijit-stack" /><SocialLink icon="work" name="LINKEDIN" handle="srijit-babu" href="https://www.linkedin.com/in/srijit-babu" /></div></Reveal></section>;
}
function SocialLink({ icon, name, handle, href }: { icon: string; name: string; handle: string; href: string }) { return <a className="social-link" href={href} target="_blank" rel="noreferrer"><span className="material-symbols-outlined">{icon}</span><div><h3>{name}</h3><small>{handle}</small></div><span className="material-symbols-outlined arrow">arrow_outward</span></a>; }
function Footer() { return <footer><a className="brand" href="#hero">SRIJIT</a><div><a href="https://github.com/Srijit-stack" target="_blank" rel="noreferrer">GITHUB</a><a href="https://www.linkedin.com/in/srijit-babu" target="_blank" rel="noreferrer">LINKEDIN</a></div><small>© 2024 SRIJIT — DIGITAL STUDIO</small></footer>; }

export function Portfolio() { return <><Background /><Navigation /><main><Hero /><About /><Skills /><Projects /><Contact /></main><Footer /><CustomCursor /></>; }
