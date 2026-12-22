"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Button, buttonClasses } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/fields";
import { api } from "@/lib/api";
import type { AspectRatio, Language } from "@/types/story";
import type { ProjectTemplate } from "@/types/template";

const SUBTITLES: Record<string, string> = { off: "no subtitles", burned: "subtitles in the picture", soft: "subtitles as a track", both: "subtitles in the picture and as a track" };

/** One line about what a template sets, besides its shape. */
function describeTemplate(template: ProjectTemplate): string {
  const settings = template.render_settings;
  const parts = [
    SUBTITLES[settings.subtitles] ?? settings.subtitles,
    settings.music === "off" ? "no music" : settings.music === "file" ? "music from a file" : "generated music",
    settings.ambience ? "ambient sound" : "no ambient sound",
    `${template.emotion_model} emotion`,
  ];
  return parts.join(", ");
}

export function ProjectForm({ presetTemplate, onTemplateChange, onTemplateDeleted }: {
  presetTemplate?: string;
  onTemplateChange?: (id: string) => void;
  onTemplateDeleted?: (id: string) => void;
}) {
  const [mode, setMode] = useState<"story" | "script">("story");
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [storyText, setStoryText] = useState("");
  const [language, setLanguage] = useState<Language>("bn");
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("16:9");
  const [duration, setDuration] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [templates, setTemplates] = useState<ProjectTemplate[]>([]);
  const [templateId, setTemplateId] = useState("");
  const [created, setCreated] = useState<{ id: string; notes: string[] } | null>(null);

  useEffect(() => {
    let active = true;
    api
      .listTemplates()
      .then((data) => active && setTemplates(data))
      .catch(() => undefined); // Templates are optional: the form works without them.
    return () => {
      active = false;
    };
  }, []);

  const template = templates.find((item) => item.id === templateId) ?? null;

  function chooseTemplate(id: string) {
    setTemplateId(id);
    const chosen = templates.find((item) => item.id === id);
    if (!chosen) return;
    setAspectRatio(chosen.aspect_ratio);
    setDuration(chosen.target_duration_seconds === null ? "" : String(chosen.target_duration_seconds));
    if (chosen.language) setLanguage(chosen.language);
  }

  useEffect(() => {
    if (presetTemplate) chooseTemplate(presetTemplate);
  }, [presetTemplate, templates]);

  async function deleteTemplate() {
    if (!template || template.builtin) return;
    if (!window.confirm(`Delete the template "${template.name}"? Projects made from it are not affected.`)) return;
    try {
      await api.deleteTemplate(template.id);
      setTemplates((current) => current.filter((item) => item.id !== template.id));
      setTemplateId("");
      onTemplateChange?.("");
      onTemplateDeleted?.(template.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The template could not be deleted.");
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!title.trim()) return setError("Enter a title for the project.");
    if (!storyText.trim()) return setError("Enter the story text.");

    const seconds = duration.trim() === "" ? null : Number(duration);
    if (seconds !== null && (!Number.isInteger(seconds) || seconds < 5 || seconds > 3600)) {
      return setError("Target duration must be a whole number of seconds between 5 and 3600.");
    }

    setSubmitting(true);
    try {
      if (template) {
        const result = await api.useTemplate(template.id, { title, story_text: storyText, language });
        if (result.notes.length > 0) {
          setCreated({ id: result.project.id, notes: result.notes });
          setSubmitting(false);
          return;
        }
        router.push(`/projects/${result.project.id}`);
        return;
      }
      const project = await api.createProject({
        title,
        story_text: storyText,
        language,
        aspect_ratio: aspectRatio,
        target_duration_seconds: seconds,
      });
      router.push(`/projects/${project.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The project could not be created.");
      setSubmitting(false);
    }
  }

  if (created) {
    return (
      <div role="status" className="space-y-5 border border-black p-6">
        <p className="text-lg font-medium">The project was created.</p>
        <ul className="list-disc space-y-1 pl-5 text-sm text-neutral-700">
          {created.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
        <Link href={`/projects/${created.id}`} className={buttonClasses("primary")}>
          Open project
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="flex gap-2">
        {(["story", "script"] as const).map((item) => (
          <button key={item} type="button" aria-pressed={mode === item} onClick={() => setMode(item)}
            className={`rounded-full px-5 py-2 text-sm font-medium ${mode === item ? "bg-black text-white" : "bg-neutral-100"}`}>
            {item === "story" ? "From Story" : "From Script"}
          </button>
        ))}
      </div>
      <div className="grid gap-5 md:grid-cols-[1.3fr_1fr]">
        <div className="space-y-3">
          <Input aria-label="Title" placeholder="Video title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
          <Textarea aria-label="Story" className="min-h-48 font-sans" value={storyText} onChange={(e) => setStoryText(e.target.value)}
            placeholder={mode === "story" ? "Write your story here (Bengali or English)" : "Rafi: Hello!\nMina: Hi Rafi, where are you going?"} />
          <p className="text-sm text-neutral-500">{storyText.length} characters</p>
        </div>
        <div className="space-y-3">
          <Select aria-label="Template" value={templateId} onChange={(e) => { chooseTemplate(e.target.value); onTemplateChange?.(e.target.value); }}>
            <option value="">No template</option>
            {templates.map((item) => (
              <option key={item.id} value={item.id}>{item.name}{item.builtin ? "" : " (saved)"}</option>
            ))}
          </Select>
          {template ? (
            <p className="text-sm text-neutral-600">
              {describeTemplate(template)}.{" "}
              {!template.builtin ? <button type="button" className="underline" onClick={() => void deleteTemplate()}>Delete this template</button> : null}
            </p>
          ) : null}
          <Select aria-label="Aspect ratio" value={aspectRatio} disabled={template !== null} onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}>
            <option value="16:9">16:9 (YouTube)</option>
            <option value="9:16">9:16 (Reels, Shorts)</option>
            <option value="1:1">1:1 (Square)</option>
          </Select>
          <Select aria-label="Story language" value={language} onChange={(e) => setLanguage(e.target.value as Language)}>
            <option value="bn">Bengali</option>
            <option value="en">English</option>
          </Select>
          <Input aria-label="Target duration in seconds" inputMode="numeric" placeholder="Duration in seconds (optional)"
            disabled={template !== null} value={duration} onChange={(e) => setDuration(e.target.value)} />
          {error ? <p role="alert" className="rounded-lg border border-red-400 px-4 py-3 text-sm text-red-700">{error}</p> : null}
          <Button type="submit" className="w-full" disabled={submitting}>{submitting ? "Creating project" : "Generate Video"}</Button>
        </div>
      </div>
    </form>
  );
}
