import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BookOpen, MessageSquare, Brain, Zap } from "lucide-react";

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      {/* Header */}
      <header className="flex items-center justify-between border-b px-6 py-4">
        <div className="flex items-center gap-2">
          <span className="text-2xl font-bold">開始</span>
          <span className="text-lg font-semibold text-muted-foreground">
            Kaishi
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/login">
            <Button variant="ghost">Log In</Button>
          </Link>
          <Link href="/register">
            <Button>Get Started</Button>
          </Link>
        </div>
      </header>

      {/* Hero */}
      <main className="flex flex-1 flex-col items-center justify-center px-6 py-20">
        <div className="max-w-3xl text-center">
          <h1 className="text-5xl font-bold tracking-tight sm:text-6xl">
            Master Japanese with{" "}
            <span className="text-primary">AI-Powered</span> Learning
          </h1>
          <p className="mt-6 text-lg text-muted-foreground">
            Import your Anki decks, practice with intelligent flashcard
            evaluation, and build confidence through voice conversation. No
            more rigid SRS — your AI tutor adapts to how you actually learn.
          </p>
          <div className="mt-10 flex items-center justify-center gap-4">
            <Link href="/register">
              <Button size="lg" className="gap-2">
                <Zap className="h-5 w-5" />
                Start Learning
              </Button>
            </Link>
            <Link href="/login">
              <Button variant="outline" size="lg">
                Sign In
              </Button>
            </Link>
          </div>
        </div>

        {/* Features */}
        <div className="mt-24 grid max-w-4xl grid-cols-1 gap-8 sm:grid-cols-3">
          <FeatureCard
            icon={<Brain className="h-8 w-8" />}
            title="LLM Evaluation"
            description="Your answers are evaluated by AI that understands nuance, partial correctness, and common confusion patterns."
          />
          <FeatureCard
            icon={<BookOpen className="h-8 w-8" />}
            title="Anki Import"
            description="Drop in your Kaishi 1.5k deck and start immediately. All your cards, media, and progress sync seamlessly."
          />
          <FeatureCard
            icon={<MessageSquare className="h-8 w-8" />}
            title="Voice Conversations"
            description="Practice speaking with an AI tutor that uses only vocabulary you've mastered. Build real fluency."
          />
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t px-6 py-6 text-center text-sm text-muted-foreground">
        Built for serious Japanese learners.
      </footer>
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border p-6 text-center">
      <div className="text-primary">{icon}</div>
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="text-sm text-muted-foreground">{description}</p>
    </div>
  );
}
