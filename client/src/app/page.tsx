import { ButtonLink, Footer, Logo, NavDock } from "@/components/chrome";
import { InteractiveDemo } from "@/components/demo/InteractiveDemo";
import { ArrowRightIcon, GithubIcon } from "@/components/icons";
import { Bento, Faq, Reveal } from "@/components/landing";
import { SITE } from "@/lib/site";

function Chip({ children, icon }: { children: React.ReactNode; icon: React.ReactNode }) {
  return (
    <span className="mx-[0.04em] inline-flex items-center gap-[0.15em] rounded-[0.3em] bg-primary-soft px-[0.14em] align-baseline whitespace-nowrap text-primary-soft-foreground">
      <span className="inline-flex size-[0.78em] shrink-0 [&>svg]:size-full">{icon}</span>
      {children}
    </span>
  );
}

const faqs = [
  [
    "Do you store my API keys or drawings?",
    "No. There's no login, database or analytics. Your key goes with each request to a small proxy that forwards it to api.excalidraw.com and forgets it. The ZIP is built in your browser.",
  ],
  [
    "Why is there a server at all?",
    "Excalidraw's API doesn't accept calls straight from a browser (CORS), so a tiny open-source proxy built into the app passes requests through. You can run the whole thing on your own computer instead.",
  ],
  [
    "Is this an official Excalidraw tool?",
    "No. Sketchferry is an independent project that uses the official Excalidraw+ API with your own key.",
  ],
  [
    "Where do I get an API key?",
    "In Excalidraw+, open Workspace settings → API keys. Use a personal key to include private scenes. The new account's key needs write access.",
  ],
  [
    "What doesn't move?",
    "Comments, version history, team members and old share-link URLs stay with the original account.",
  ],
];

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-background">
      <NavDock />
      <main className="flex flex-1 flex-col items-center">
        <section className="relative mx-auto flex w-full max-w-5xl flex-col items-center px-4 pt-10 pb-14 md:pt-14">
          <Logo size="lg" className="fade-up mb-14 md:mb-16" />
          <a
            href={SITE.github}
            target="_blank"
            rel="noreferrer"
            className="fade-up mb-8 inline-flex items-center gap-2.5 rounded-full bg-foreground/[0.06] py-1.5 pr-3 pl-3.5 text-[13px] whitespace-nowrap text-muted-foreground ring-1 ring-foreground/[0.12] transition-colors hover:bg-foreground/[0.09]"
          >
            Sketchferry · free &amp; open source
            <span className="h-3.5 w-px bg-foreground/15" />
            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
              <GithubIcon className="size-4" /> Star on GitHub
            </span>
          </a>

          <h1 className="fade-up mx-auto text-center text-[2rem] leading-[1.2] font-semibold tracking-[-0.045em] text-balance sm:text-[2.6rem] md:text-[3.1rem] lg:text-[3.6rem]">
            <span className="sm:block">
              Back up your{" "}
              <Chip
                icon={
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
                    <rect x="3" y="3" width="18" height="18" rx="4" />
                    <path d="M8.5 15.5l7-7" strokeLinecap="round" />
                  </svg>
                }
              >
                scenes
              </Chip>
            </span>{" "}
            <span className="sm:block">and move them anywhere.</span>
          </h1>

          <p className="fade-up mx-auto mt-6 max-w-[52ch] text-center text-base leading-relaxed text-pretty text-muted-foreground md:text-lg">
            Export your Excalidraw+ scenes to a ZIP and import them into another account. Collections, private scenes and links come along.
          </p>

          <div className="fade-up mt-9 flex flex-col items-center gap-3 sm:flex-row">
            <ButtonLink href="/app" size="lg">
              Start a backup <ArrowRightIcon className="size-4" />
            </ButtonLink>
            <ButtonLink href="#demo" size="lg" variant="secondary">
              Try the demo
            </ButtonLink>
          </div>
        </section>

        <section id="demo" className="w-full max-w-6xl scroll-mt-10 px-4 pb-24 sm:px-8">
          <InteractiveDemo />
        </section>

        <section id="features" className="w-full max-w-5xl scroll-mt-10 px-4 pb-24 sm:px-8">
          <Reveal className="mb-10 text-center">
            <h2 className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">Everything comes along.</h2>
            <p className="mt-3 text-muted-foreground">For switching accounts, leaving a team, or keeping an offline copy.</p>
          </Reveal>
          <Bento />
        </section>

        <section id="faq" className="w-full max-w-2xl scroll-mt-10 px-4 pb-24 sm:px-8">
          <Reveal>
            <h2 className="mb-8 text-center text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">Questions</h2>
          </Reveal>
          <Reveal>
            <Faq items={faqs} />
          </Reveal>
        </section>

        <section className="w-full max-w-5xl px-4 pb-10 sm:px-8">
          <Reveal>
          <div className="flex flex-col items-center rounded-[32px] bg-foreground px-6 py-16 text-center text-background">
            <h2 className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">Your drawings, wherever you go.</h2>
            <p className="mt-3 max-w-md text-background/60">Make a backup now. It takes about a minute.</p>
            <ButtonLink href="/app" size="lg" className="mt-8">
              Open Sketchferry <ArrowRightIcon className="size-4" />
            </ButtonLink>
          </div>
          </Reveal>
        </section>
      </main>
      <Footer />
    </div>
  );
}
