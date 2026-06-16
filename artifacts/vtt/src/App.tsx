import { useEffect, useRef } from "react";
import { useTheme } from "next-themes";
import { ClerkProvider, SignIn, SignUp, Show, useAuth, useClerk, useUser } from "@clerk/react";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { shadcn } from "@clerk/themes";
import { Switch, Route, Redirect, useLocation, Router as WouterRouter } from "wouter";
import { QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { setAuthTokenGetter } from "@workspace/api-client-react";
import { queryClient } from "./lib/queryClient";

import { LandingPage } from "./pages/landing";
import { AppLayout } from "./components/layout/app-layout";
import NotFound from "./pages/not-found";

// Ensure these pages are created
import { AppPortal } from "./pages/portal";
import { CharactersPage } from "./pages/characters";
import { CharacterCreatorPage } from "./pages/character-creator";
import { CharacterSheetPage } from "./pages/character-sheet";
import { SessionRoomPage } from "./pages/session-room";
import { CompendiumPage } from "./pages/compendium";
import { DmToolsPage } from "./pages/dm-tools";
import { DicePage } from "./pages/dice";
import { ImportPage } from "./pages/import";
import { ImportReviewPage } from "./pages/import-review";

const clerkPubKey = publishableKeyFromHost(window.location.hostname, import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
function stripBase(path: string): string { return basePath && path.startsWith(basePath) ? path.slice(basePath.length) || "/" : path; }
if (!clerkPubKey) { throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY"); }

const clerkThemeVariables = {
  dark: {
    colorPrimary: "hsl(270 60% 60%)",
    colorBackground: "hsl(260 20% 8%)",
    colorInputBackground: "hsl(260 20% 24%)",
    colorInputText: "hsl(0 0% 98%)",
    colorText: "hsl(0 0% 98%)",
    colorTextSecondary: "hsl(260 10% 70%)",
  },
  light: {
    colorPrimary: "hsl(270 50% 40%)",
    colorBackground: "hsl(0 0% 100%)",
    colorInputBackground: "hsl(0 0% 100%)",
    colorInputText: "hsl(240 10% 3.9%)",
    colorText: "hsl(240 10% 3.9%)",
    colorTextSecondary: "hsl(240 3.8% 46.1%)",
  },
};

function buildClerkAppearance(mode: "light" | "dark") {
  return {
    theme: shadcn,
    cssLayerName: "clerk",
    options: {
      logoPlacement: "inside" as const,
      logoLinkUrl: basePath || "/",
      logoImageUrl: `${window.location.origin}${basePath}/logo.svg`
    },
    variables: clerkThemeVariables[mode],
    elements: {
      cardBox: "bg-card border border-border shadow-xl",
      card: "bg-transparent",
      footer: "bg-transparent",
      formButtonPrimary: "bg-primary text-primary-foreground hover:bg-primary/90",
    }
  };
}

function SignInPage() { return (<div className="flex min-h-[100dvh] items-center justify-center bg-background px-4"><SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} /></div>); }
function SignUpPage() { return (<div className="flex min-h-[100dvh] items-center justify-center bg-background px-4"><SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} /></div>); }

function HomeRedirect() { return (<><Show when="signed-in"><Redirect to="/app" /></Show><Show when="signed-out"><LandingPage /></Show></>); }
function RequireAuth({ children }: { children: React.ReactNode }) { return (<><Show when="signed-in"><AppLayout>{children}</AppLayout></Show><Show when="signed-out"><Redirect to="/" /></Show></>); }

function ClerkQueryClientCacheInvalidator() { 
  const { addListener } = useClerk(); 
  const qc = useQueryClient(); 
  const prev = useRef<string | null | undefined>(undefined); 
  useEffect(() => { 
    const unsub = addListener(({ user }) => { 
      const id = user?.id ?? null; 
      if (prev.current !== undefined && prev.current !== id) qc.clear(); 
      prev.current = id; 
    }); 
    return unsub; 
  }, [addListener, qc]); 
  return null; 
}

function ApiAuthTokenSync() {
  const { getToken } = useAuth();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  useEffect(() => {
    setAuthTokenGetter(() => getTokenRef.current());
    return () => setAuthTokenGetter(null);
  }, []);
  return null;
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();
  const { resolvedTheme } = useTheme();
  const appearance = buildClerkAppearance(resolvedTheme === "light" ? "light" : "dark");
  return (
    <ClerkProvider 
      publishableKey={clerkPubKey} 
      proxyUrl={clerkProxyUrl} 
      appearance={appearance} 
      signInUrl={`${basePath}/sign-in`} 
      signUpUrl={`${basePath}/sign-up`} 
      localization={{ 
        signIn: { start: { title: "Welcome back", subtitle: "Return to your realms" } }, 
        signUp: { start: { title: "Create your account", subtitle: "Begin your adventure" } } 
      }} 
      routerPush={(to) => setLocation(stripBase(to))} 
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ApiAuthTokenSync />
        <ClerkQueryClientCacheInvalidator />
        <Switch>
          <Route path="/" component={HomeRedirect} />
          <Route path="/sign-in/*?" component={SignInPage} />
          <Route path="/sign-up/*?" component={SignUpPage} />
          <Route path="/app">{() => <RequireAuth><AppPortal /></RequireAuth>}</Route>
          <Route path="/characters">{() => <RequireAuth><CharactersPage /></RequireAuth>}</Route>
          <Route path="/characters/new">{() => <RequireAuth><CharacterCreatorPage /></RequireAuth>}</Route>
          <Route path="/characters/:id">{(p) => <RequireAuth><CharacterSheetPage id={p.id} /></RequireAuth>}</Route>
          <Route path="/compendium">{() => <RequireAuth><CompendiumPage /></RequireAuth>}</Route>
          <Route path="/import">{() => <RequireAuth><ImportPage /></RequireAuth>}</Route>
          <Route path="/import/:id">{(p) => <RequireAuth><ImportReviewPage jobId={p.id} /></RequireAuth>}</Route>
          <Route path="/dm-tools">{() => <RequireAuth><DmToolsPage /></RequireAuth>}</Route>
          <Route path="/dice">{() => <RequireAuth><DicePage /></RequireAuth>}</Route>
          <Route path="/sessions/:id">{(p) => <RequireAuth><SessionRoomPage id={p.id} /></RequireAuth>}</Route>
          <Route component={NotFound} />
        </Switch>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

export default function App() { return (<WouterRouter base={basePath}><ClerkProviderWithRoutes /></WouterRouter>); }
