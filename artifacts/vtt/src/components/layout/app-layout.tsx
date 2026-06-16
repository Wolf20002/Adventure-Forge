import { Link } from "wouter";
import { useClerk, useUser } from "@clerk/react";
import { LogOut, Home, Users, ScrollText, Wand2, BookUp } from "lucide-react";
import { D20Icon } from "@/components/icons/d20-icon";
import { Button } from "@/components/ui/button";
import { ModeToggle } from "@/components/mode-toggle";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { signOut } = useClerk();
  const { user } = useUser();
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

  return (
    <div className="flex h-[100dvh] bg-background text-foreground overflow-hidden">
      <aside className="w-64 border-r border-border bg-card flex flex-col">
        <div className="p-4 border-b border-border">
          <Link href="/app" className="flex items-center gap-2 text-primary font-bold text-xl">
            <D20Icon className="w-6 h-6" />
            <span>Realms</span>
          </Link>
        </div>
        <nav className="flex-1 p-4 space-y-2">
          <Link href="/app" className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-muted text-sm font-medium transition-colors text-muted-foreground hover:text-foreground">
            <Home className="w-4 h-4" />
            Portal
          </Link>
          <Link href="/characters" className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-muted text-sm font-medium transition-colors text-muted-foreground hover:text-foreground">
            <Users className="w-4 h-4" />
            Characters
          </Link>
          <Link href="/compendium" className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-muted text-sm font-medium transition-colors text-muted-foreground hover:text-foreground">
            <ScrollText className="w-4 h-4" />
            Compendium
          </Link>
          <Link href="/import" className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-muted text-sm font-medium transition-colors text-muted-foreground hover:text-foreground">
            <BookUp className="w-4 h-4" />
            Import Books
          </Link>
          <Link href="/dm-tools" className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-muted text-sm font-medium transition-colors text-muted-foreground hover:text-foreground">
            <Wand2 className="w-4 h-4" />
            DM Tools
          </Link>
          <Link href="/dice" className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-muted text-sm font-medium transition-colors text-muted-foreground hover:text-foreground">
            <D20Icon className="w-4 h-4" />
            Dice Roller
          </Link>
        </nav>
        <div className="p-4 border-t border-border flex items-center justify-between">
          <div className="flex items-center gap-2 truncate">
            <img src={user?.imageUrl} alt={user?.fullName || "User"} className="w-8 h-8 rounded-full bg-muted" />
            <span className="text-sm font-medium truncate">{user?.fullName}</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <ModeToggle />
            <Button variant="ghost" size="icon" onClick={() => signOut({ redirectUrl: basePath || "/" })} title="Sign Out">
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </aside>
      <main className="flex-1 overflow-auto">
        {children}
      </main>
    </div>
  );
}