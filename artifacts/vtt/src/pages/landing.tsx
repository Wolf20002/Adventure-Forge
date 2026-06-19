import { Link } from "wouter";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import {
  Scroll,
  Map,
  Swords,
  Users,
  Sparkles,
  BookOpen,
  Dice5,
  Wand2,
  ScrollText,
  Castle,
  Skull,
  Coins,
  type LucideIcon,
} from "lucide-react";
import { D20Icon } from "@/components/icons/d20-icon";

type Feature = {
  icon: LucideIcon;
  title: string;
  description: string;
};

const features: Feature[] = [
  {
    icon: Scroll,
    title: "Living Character Sheets",
    description:
      "Auto-calculating stats, inventory, and one-click rolls — built with a guided, multi-step character creator.",
  },
  {
    icon: Dice5,
    title: "Real-Time 3D Dice",
    description:
      "Satisfying physics-based rolls with selectable dice skins, synced instantly across your whole party.",
  },
  {
    icon: Map,
    title: "Tactical Battle Map",
    description:
      "Movable tokens on a snapping grid, fog of war, and freehand drawing tools for theatre-of-the-mind made real.",
  },
  {
    icon: Swords,
    title: "Initiative & Combat",
    description:
      "A fluid initiative tracker keeps turn order moving so the DM can focus on telling the story.",
  },
  {
    icon: Users,
    title: "Live Sessions",
    description:
      "Spin up a table, share an invite code, and chat in real time with distinct DM and player roles.",
  },
  {
    icon: BookOpen,
    title: "Compendium & SRD",
    description:
      "Browse monsters, spells, classes, races, and items — and import your own homebrew content.",
  },
];

const aiTools: { icon: LucideIcon; label: string }[] = [
  { icon: Users, label: "NPCs" },
  { icon: Castle, label: "Settlements" },
  { icon: Skull, label: "Encounters" },
  { icon: Coins, label: "Loot" },
  { icon: Map, label: "Battle Maps" },
  { icon: ScrollText, label: "Session Recaps" },
];

const containerVariants: Variants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.08, delayChildren: 0.1 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] },
  },
};

export function LandingPage() {
  const reduceMotion = useReducedMotion();

  const container = reduceMotion ? undefined : containerVariants;
  const item = reduceMotion ? undefined : itemVariants;

  return (
    <div className="relative min-h-[100dvh] overflow-hidden bg-background text-foreground">
      {/* Atmospheric background */}
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
        {/* Base radial wash */}
        <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_-10%,hsl(var(--primary)/0.22),transparent_60%)]" />
        {/* Soft accent glow behind headline */}
        <div className="absolute left-1/2 top-[14%] h-[36rem] w-[36rem] -translate-x-1/2 rounded-full bg-primary/20 blur-[140px]" />
        <div className="absolute right-[8%] top-[40%] h-72 w-72 rounded-full bg-primary/10 blur-[120px]" />
        {/* Subtle grid texture */}
        <div className="absolute inset-0 opacity-[0.04] [background-image:linear-gradient(to_right,hsl(var(--foreground))_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--foreground))_1px,transparent_1px)] [background-size:48px_48px]" />
        {/* Vignette */}
        <div className="absolute inset-0 bg-[radial-gradient(100%_100%_at_50%_50%,transparent_55%,hsl(var(--background))_100%)]" />
      </div>

      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border/60 bg-background/70 px-6 py-4 backdrop-blur-md md:px-8">
        <div className="flex items-center gap-2 text-2xl font-bold text-primary">
          <D20Icon className="h-8 w-8" />
          <span className="font-serif">Realms</span>
        </div>
        <div className="flex items-center gap-2 sm:gap-4">
          <Link
            href="/sign-in"
            className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-md px-4 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            Sign In
          </Link>
          <Link
            href="/sign-up"
            className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            Sign Up
          </Link>
        </div>
      </header>

      <main className="relative z-0 flex flex-col items-center px-4 pb-24 pt-24 text-center md:pt-32">
        {/* Hero */}
        <motion.div
          variants={container}
          initial={reduceMotion ? undefined : "hidden"}
          animate={reduceMotion ? undefined : "show"}
          className="flex max-w-3xl flex-col items-center space-y-7"
        >
          <motion.div
            variants={item}
            className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary backdrop-blur-sm"
          >
            <Sparkles className="h-4 w-4" />
            <span>The all-in-one digital tabletop for D&amp;D 5E</span>
          </motion.div>

          <motion.h1
            variants={item}
            className="font-serif text-5xl font-bold tracking-tight text-foreground md:text-7xl"
          >
            Your Tabletop,
            <span className="mt-2 block bg-gradient-to-b from-primary to-primary/70 bg-clip-text text-transparent">
              Anywhere.
            </span>
          </motion.h1>

          <motion.p
            variants={item}
            className="mx-auto max-w-2xl text-lg leading-relaxed text-muted-foreground md:text-xl"
          >
            Run unforgettable campaigns with living character sheets, real-time
            3D dice, tactical battle maps, and an AI Dungeon Master that conjures
            NPCs, settlements, and encounters on demand — all backed by a full
            SRD compendium.
          </motion.p>

          <motion.div variants={item} className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link
              href="/sign-up"
              className="group inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-primary px-8 text-base font-medium text-primary-foreground shadow-lg shadow-primary/25 transition-all hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-xl hover:shadow-primary/30 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <Wand2 className="h-5 w-5 transition-transform group-hover:rotate-12" />
              Begin Your Adventure
            </Link>
            <Link
              href="/sign-in"
              className="inline-flex h-12 items-center justify-center whitespace-nowrap rounded-md border border-border bg-card/50 px-8 text-base font-medium backdrop-blur-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              Sign In
            </Link>
          </motion.div>
        </motion.div>

        {/* Feature grid */}
        <motion.div
          variants={container}
          initial={reduceMotion ? undefined : "hidden"}
          whileInView={reduceMotion ? undefined : "show"}
          viewport={{ once: true, amount: 0.15 }}
          className="mt-28 grid w-full max-w-6xl gap-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          {features.map((feature) => (
            <motion.div
              key={feature.title}
              variants={item}
              className="group relative flex flex-col gap-4 overflow-hidden rounded-2xl border border-border/70 bg-card/60 p-6 text-left shadow-md backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl hover:shadow-primary/10"
            >
              <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br from-primary/0 to-primary/0 opacity-0 transition-opacity duration-300 group-hover:from-primary/10 group-hover:opacity-100" />
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-primary/20 bg-primary/15 text-primary transition-colors group-hover:bg-primary/25">
                <feature.icon className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-semibold">{feature.title}</h3>
              <p className="leading-relaxed text-muted-foreground">{feature.description}</p>
            </motion.div>
          ))}
        </motion.div>

        {/* AI Dungeon Master highlight */}
        <motion.div
          initial={reduceMotion ? undefined : { opacity: 0, y: 32 }}
          whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="relative mt-8 w-full max-w-6xl overflow-hidden rounded-2xl border border-primary/30 bg-card/60 p-8 text-left shadow-xl backdrop-blur-sm md:p-12"
        >
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-primary/20 blur-[100px]" aria-hidden="true" />
          <div className="relative flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
            <div className="max-w-xl space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
                <Sparkles className="h-4 w-4" />
                AI Dungeon Master
              </div>
              <h2 className="font-serif text-3xl font-bold md:text-4xl">
                Conjure your world in seconds
              </h2>
              <p className="leading-relaxed text-muted-foreground">
                Never get caught off guard. Generate rich NPCs, bustling
                settlements, balanced encounters, tempting loot, ready-to-play
                battle maps, and polished session recaps — all from a single
                prompt.
              </p>
            </div>
            <div className="grid shrink-0 grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-2">
              {aiTools.map((tool) => (
                <div
                  key={tool.label}
                  className="flex items-center gap-2 rounded-lg border border-border/60 bg-background/40 px-3 py-2 text-sm font-medium"
                >
                  <tool.icon className="h-4 w-4 text-primary" />
                  {tool.label}
                </div>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Closing CTA */}
        <motion.div
          initial={reduceMotion ? undefined : { opacity: 0, y: 24 }}
          whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="mt-28 flex flex-col items-center gap-6 text-center"
        >
          <D20Icon className="h-10 w-10 text-primary" />
          <h2 className="max-w-2xl font-serif text-3xl font-bold md:text-4xl">
            Gather your party. The dice are waiting.
          </h2>
          <Link
            href="/sign-up"
            className="group inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-primary px-8 text-base font-medium text-primary-foreground shadow-lg shadow-primary/25 transition-all hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-xl hover:shadow-primary/30 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <Wand2 className="h-5 w-5 transition-transform group-hover:rotate-12" />
            Begin Your Adventure
          </Link>
        </motion.div>
      </main>

      <footer className="relative z-0 border-t border-border/60 px-6 py-8 text-center text-sm text-muted-foreground">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-2 font-serif text-lg font-bold text-primary">
            <D20Icon className="h-5 w-5" />
            <span>Realms</span>
          </div>
          <p>An immersive virtual tabletop for Dungeons &amp; Dragons 5E.</p>
        </div>
      </footer>
    </div>
  );
}
