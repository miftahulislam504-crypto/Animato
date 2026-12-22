"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useSearch } from "@/components/app-shell";
import { ProjectForm } from "@/components/project-form";
import { Button } from "@/components/ui/button";
import type { ProjectTemplate } from "@/types/template";
import { API_URL, api } from "@/lib/api";
import { LANGUAGE_LABEL, STATUS_LABEL, formatDate } from "@/lib/format";
import type { ProjectSummary } from "@/types/project";

export default function DashboardPage() {
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [templates, setTemplates] = useState<ProjectTemplate[]>([]);
  const [preset, setPreset] = useState<string>();
  const query = useSearch();

  useEffect(() => {
    api.listTemplates().then(setTemplates).catch(() => undefined);
  }, []);

  const load = useCallback(() => {
    setError(null);
    setProjects(null);
    api
      .listProjects()
      .then(setProjects)
      .catch((err: Error) => setError(err.message));
  }, []);

  useEffect(load, [load]);

  const all = projects ?? [];
  // The API lists by updated_at, newest first. A search looks through every project.
  const shown = query ? all.filter((p) => p.title.toLowerCase().includes(query.toLowerCase())) : all.slice(0, 8);
  const stats = [
    ["Total projects", all.length],
    ["Bengali", all.filter((p) => p.language === "bn").length],
    ["English", all.filter((p) => p.language === "en").length],
    ["Vertical videos", all.filter((p) => p.aspect_ratio === "9:16").length],
  ] as const;

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#dceaff] to-[#a9ccff] p-8 xl:col-span-2 xl:min-h-56">
        <img src="/art/hero.jpg" alt="" className="absolute inset-y-0 right-0 hidden h-full object-cover [mask-image:linear-gradient(to_right,transparent,black_18%)] md:block" />
        <div className="relative space-y-3">
          <h1 className="text-4xl font-bold xl:text-5xl">Story to <span className="text-brand">Video</span></h1>
          <p className="text-lg">Turn your ideas into 2D animated videos</p>
          <p className="flex flex-wrap gap-5 pt-2 text-sm">
            {["Just write a story", "Get animated video", "Bengali and English"].map((t) => <span key={t}>✅ {t}</span>)}
          </p>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="mb-4 text-xl font-semibold">✨ Create Your Video</h2>
        <ProjectForm presetTemplate={preset} onTemplateChange={setPreset}
          onTemplateDeleted={(id) => setTemplates((current) => current.filter((t) => t.id !== id))} />
      </section>

      <section className="card p-5">
        <h2 className="mb-4 text-lg font-semibold">Quick Templates</h2>
        {templates.length === 0 ? <p className="text-sm text-neutral-500">No templates available.</p> : null}
        <div className="grid grid-cols-2 gap-3">
          {templates.slice(0, 4).map((t, i) => (
            <button key={t.id} type="button" onClick={() => setPreset(t.id)} aria-pressed={preset === t.id}
              className={`overflow-hidden rounded-xl border-2 text-left ${preset === t.id ? "border-black" : "border-transparent"}`}>
              <img src={`/art/t${i}.jpg`} alt="" className="h-20 w-full object-cover" />
              <span className="block bg-neutral-100 px-2 py-1.5 text-xs font-semibold">{t.name}</span>
            </button>
          ))}
        </div>
      </section>

      <section id="projects" className="card p-5">
        <h2 className="mb-4 text-lg font-semibold">Your Recent Projects</h2>
        {error ? (
          <div role="alert" className="space-y-3">
            <p>{error}</p>
            <p className="text-sm text-neutral-600">The app expects the API at {API_URL}.</p>
            <Button variant="secondary" size="sm" onClick={load}>Try again</Button>
          </div>
        ) : projects === null ? (
          <p role="status" className="text-neutral-500">Loading projects</p>
        ) : shown.length === 0 ? (
          <p className="text-neutral-600">{query ? "No project matches your search." : "No projects yet. Write a story above to make your first one."}</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {shown.map((p, i) => (
              <li key={p.id}>
                <Link href={`/projects/${p.id}`} className="card block overflow-hidden hover:border-black">
                  <img src={`/art/p${i % 4}.jpg`} alt="" className="h-28 w-full object-cover" />
                  <span className="block p-3">
                    <b className="block truncate text-sm">{p.title}</b>
                    <span className="block text-xs text-neutral-500">{formatDate(p.updated_at)}</span>
                    <span className="block text-xs text-neutral-500">{LANGUAGE_LABEL[p.language]}, {p.aspect_ratio}, {STATUS_LABEL[p.status] ?? p.status}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card h-fit p-5">
        <h2 className="mb-4 text-lg font-semibold">Your Stats</h2>
        <dl className="grid grid-cols-2 gap-3">
          {stats.map(([label, value]) => (
            <div key={label} className="rounded-xl border border-neutral-200 p-3">
              <dd className="text-2xl font-bold">{value}</dd>
              <dt className="text-xs text-neutral-600">{label}</dt>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
