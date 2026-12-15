import { Terminal, HardDrive, Cpu, Cloud, ExternalLink, Zap } from 'lucide-react';
import { Button } from '../components/ui';

export default function RecommendationPage() {
  const recommendations = [
    {
      title: "Obsidian + Syncthing + tmux",
      description: "The ultimate power-user setup for backend developers who value local-first privacy with cloud-like availability.",
      feeling: "Local-first brain with cloud-like superpowers",
      tags: ["Backend", "Automation", "AWS", "Terminal"],
      tools: [
        { name: "Obsidian", icon: Cpu, desc: "Markdown-based local knowledge base." },
        { name: "Syncthing", icon: Cloud, desc: "Continuous file synchronization across devices." },
        { name: "tmux", icon: Terminal, desc: "Terminal multiplexer for persistent sessions." }
      ]
    }
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-12">
        <h1 className="text-3xl font-bold tracking-tight">Recommendations for <span className="text-primary">YOU</span></h1>
        <p className="mt-2 text-muted-foreground">Tailored setups based on your developer persona.</p>
      </div>

      <div className="grid gap-8">
        {recommendations.map((rec, i) => (
          <div key={i} className="group relative rounded-2xl border border-border bg-card p-8 shadow-sm transition-all hover:shadow-md">
            <div className="mb-6 flex items-center gap-2">
              <Zap className="text-primary" size={24} fill="currentColor" />
              <span className="text-sm font-bold uppercase tracking-widest text-primary">Power Setup</span>
            </div>

            <h2 className="text-2xl font-bold">{rec.title}</h2>
            <p className="mt-4 text-lg text-muted-foreground">{rec.description}</p>

            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              {rec.tools.map((tool, j) => (
                <div key={j} className="rounded-xl bg-secondary/30 p-4 transition-colors group-hover:bg-secondary/50">
                  <tool.icon className="mb-3 text-primary" size={20} />
                  <h3 className="font-bold">{tool.name}</h3>
                  <p className="mt-1 text-xs text-muted-foreground leading-relaxed">{tool.desc}</p>
                </div>
              ))}
            </div>

            <div className="mt-8 flex flex-col items-start gap-6 border-t border-border pt-8">
              <div className="flex flex-wrap gap-2">
                {rec.tags.map(tag => (
                  <span key={tag} className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-muted-foreground">
                    #{tag}
                  </span>
                ))}
              </div>
              
              <div className="rounded-lg bg-primary/10 p-4 border-l-4 border-primary">
                <p className="italic text-foreground font-medium">
                  "This combo feels like: {rec.feeling}"
                </p>
              </div>

              <Button className="mt-2">
                Learn more about this setup <ExternalLink size={16} />
              </Button>
            </div>
          </div>
        ))}

        <div className="rounded-2xl border border-dashed border-border p-12 text-center">
          <Cpu size={48} className="mx-auto mb-4 text-muted-foreground opacity-20" />
          <p className="text-muted-foreground">More recommendations based on your usage patterns coming soon.</p>
        </div>
      </div>
    </div>
  );
}
