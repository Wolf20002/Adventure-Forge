import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Shield, Scroll } from "lucide-react";
import { D20Icon } from "@/components/icons/d20-icon";

export function LandingPage() {
  return (
    <div className="min-h-[100dvh] bg-background text-foreground flex flex-col">
      <header className="py-6 px-8 flex justify-between items-center border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="flex items-center gap-2 text-primary font-bold text-2xl">
          <D20Icon className="w-8 h-8" />
          <span>Realms</span>
        </div>
        <div className="flex gap-4">
          <Link href="/sign-in" className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground h-9 px-4 py-2">
            Sign In
          </Link>
          <Link href="/sign-up" className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground shadow hover:bg-primary/90 h-9 px-4 py-2">
            Sign Up
          </Link>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center text-center px-4 pt-32 pb-20">
        <div className="max-w-3xl space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-1000">
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight text-foreground font-serif">
            Your Tabletop, <span className="text-primary block mt-2">Anywhere.</span>
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Immersive virtual tabletop for Dungeons & Dragons 5E. 
            Roll dice, track initiative, and manage character sheets in an elegant, lightning-fast digital environment.
          </p>
          <div className="flex justify-center gap-6 pt-4">
            <Link href="/sign-up" className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-base font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground shadow-lg hover:bg-primary/90 h-12 px-8">
              Begin Your Adventure
            </Link>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-8 max-w-5xl w-full mt-32">
          <div className="bg-card p-6 rounded-xl border border-border shadow-md text-left flex flex-col gap-4">
            <div className="w-12 h-12 rounded-lg bg-primary/20 flex items-center justify-center text-primary">
              <Scroll className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-semibold">Live Character Sheets</h3>
            <p className="text-muted-foreground leading-relaxed">Auto-calculating stats, live inventory, and one-click dice rolls right from your sheet.</p>
          </div>
          <div className="bg-card p-6 rounded-xl border border-border shadow-md text-left flex flex-col gap-4">
            <div className="w-12 h-12 rounded-lg bg-primary/20 flex items-center justify-center text-primary">
              <D20Icon className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-semibold">Real-time Rolling</h3>
            <p className="text-muted-foreground leading-relaxed">Satisfying 3D dice rolls synchronized across the party instantly. No refreshing needed.</p>
          </div>
          <div className="bg-card p-6 rounded-xl border border-border shadow-md text-left flex flex-col gap-4">
            <div className="w-12 h-12 rounded-lg bg-primary/20 flex items-center justify-center text-primary">
              <Shield className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-semibold">Combat Tracking</h3>
            <p className="text-muted-foreground leading-relaxed">Fluid initiative trackers that keep combat moving, giving the DM more time to tell the story.</p>
          </div>
        </div>
      </main>
    </div>
  );
}