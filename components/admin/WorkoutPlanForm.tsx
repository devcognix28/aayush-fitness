"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/client-fetch";
import { Feedback, useAction } from "@/components/admin/forms";

export type ExerciseRow = { name: string; dayLabel: string; sets: string; reps: string; restSeconds: string; notes: string };
type Option = { id: string; label: string };

const blankRow = (dayLabel = "Day 1"): ExerciseRow => ({ name: "", dayLabel, sets: "3", reps: "10", restSeconds: "60", notes: "" });

type Props = {
  members: Option[];
  trainers?: Option[];
  /** Edit mode */
  planId?: string;
  initial?: {
    memberId: string;
    title: string;
    goal: string;
    startDate: string;
    endDate: string;
    notes: string;
    trainerId: string;
    exercises: ExerciseRow[];
  };
  collapsedLabel?: string;
};

export default function WorkoutPlanForm({ members, trainers, planId, initial, collapsedLabel }: Props) {
  const { run, error, message, loading } = useAction();
  const [open, setOpen] = useState(!collapsedLabel);
  const [rows, setRows] = useState<ExerciseRow[]>(initial?.exercises.length ? initial.exercises : [blankRow()]);

  const update = (i: number, patch: Partial<ExerciseRow>) => setRows((r) => r.map((row, j) => (j === i ? { ...row, ...patch } : row)));
  const move = (i: number, dir: -1 | 1) =>
    setRows((r) => {
      const j = i + dir;
      if (j < 0 || j >= r.length) return r;
      const copy = [...r];
      [copy[i], copy[j]] = [copy[j]!, copy[i]!];
      return copy;
    });

  if (!open) {
    return (
      <button className="btn-primary" onClick={() => setOpen(true)}>
        {collapsedLabel}
      </button>
    );
  }

  const num = (v: string) => (v.trim() === "" ? null : Number(v));

  return (
    <form
      className={collapsedLabel ? "card w-full space-y-4" : "w-full space-y-4"}
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const fd = new FormData(form);
        const s = (k: string) => String(fd.get(k) ?? "").trim();
        const date = (k: string) => (s(k) ? new Date(s(k)).toISOString() : "");
        const body = {
          ...(planId ? {} : { memberId: s("memberId") }),
          title: s("title"),
          goal: s("goal"),
          startDate: date("startDate"),
          endDate: date("endDate"),
          notes: s("notes"),
          ...(trainers ? { trainerId: s("trainerId") } : {}),
          exercises: rows
            .filter((r) => r.name.trim())
            .map((r, i) => ({
              name: r.name.trim(),
              dayLabel: r.dayLabel.trim() || "Day 1",
              sets: num(r.sets),
              reps: r.reps.trim(),
              restSeconds: num(r.restSeconds),
              notes: r.notes.trim(),
              sortOrder: i,
            })),
        };
        const ok = await run(
          () => apiFetch(planId ? `/api/workouts/${planId}` : "/api/workouts", { method: planId ? "PATCH" : "POST", body }),
          planId ? "Plan updated" : "Workout plan created",
        );
        if (ok && !planId) {
          form.reset();
          setRows([blankRow()]);
        }
      }}
    >
      {collapsedLabel && (
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">New workout plan</h2>
          <button type="button" className="text-sm text-brand-grey hover:text-brand-white" onClick={() => setOpen(false)}>
            Close
          </button>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-4">
        {!planId && (
          <div className="sm:col-span-2">
            <label className="label">Member *</label>
            <select name="memberId" required className="input" defaultValue={initial?.memberId ?? ""}>
              <option value="" disabled>
                {members.length ? "Select member" : "No assigned members"}
              </option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="sm:col-span-2">
          <label className="label">Plan title *</label>
          <input name="title" required className="input" defaultValue={initial?.title} placeholder="Hypertrophy — 4 day split" />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Goal</label>
          <input name="goal" className="input" defaultValue={initial?.goal} placeholder="Lose 5 kg, improve squat form" />
        </div>
        <div>
          <label className="label">Start</label>
          <input name="startDate" type="date" className="input" defaultValue={initial?.startDate} />
        </div>
        <div>
          <label className="label">End</label>
          <input name="endDate" type="date" className="input" defaultValue={initial?.endDate} />
        </div>
        {trainers && (
          <div className="sm:col-span-2">
            <label className="label">Trainer</label>
            <select name="trainerId" className="input" defaultValue={initial?.trainerId ?? ""}>
              <option value="">Member&apos;s assigned trainer</option>
              {trainers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="sm:col-span-4">
          <label className="label">Notes</label>
          <textarea name="notes" rows={2} className="input" defaultValue={initial?.notes} />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>#</th>
              <th>Day</th>
              <th>Exercise *</th>
              <th>Sets</th>
              <th>Reps</th>
              <th>Rest (s)</th>
              <th>Notes</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td className="text-brand-grey">{i + 1}</td>
                <td><input className="input w-24 py-1" value={r.dayLabel} onChange={(e) => update(i, { dayLabel: e.target.value })} /></td>
                <td><input className="input min-w-[10rem] py-1" value={r.name} onChange={(e) => update(i, { name: e.target.value })} placeholder="Barbell back squat" /></td>
                <td><input className="input w-16 py-1" type="number" min={1} max={20} value={r.sets} onChange={(e) => update(i, { sets: e.target.value })} /></td>
                <td><input className="input w-20 py-1" value={r.reps} onChange={(e) => update(i, { reps: e.target.value })} placeholder="8-10" /></td>
                <td><input className="input w-20 py-1" type="number" min={0} max={900} value={r.restSeconds} onChange={(e) => update(i, { restSeconds: e.target.value })} /></td>
                <td><input className="input min-w-[8rem] py-1" value={r.notes} onChange={(e) => update(i, { notes: e.target.value })} /></td>
                <td className="whitespace-nowrap">
                  <button type="button" className="px-1 text-brand-grey hover:text-brand-white" onClick={() => move(i, -1)} aria-label="Move up">↑</button>
                  <button type="button" className="px-1 text-brand-grey hover:text-brand-white" onClick={() => move(i, 1)} aria-label="Move down">↓</button>
                  <button type="button" className="px-1 text-red-300 hover:text-red-200" onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((_, j) => j !== i) : rs))} aria-label="Remove">✕</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button type="button" className="btn-ghost mt-2 px-3 py-1 text-xs" onClick={() => setRows((rs) => [...rs, blankRow(rs[rs.length - 1]?.dayLabel)])}>
          + Add exercise
        </button>
      </div>

      <Feedback error={error} message={message} />
      <button className="btn-primary" disabled={loading}>
        {loading ? "Saving…" : planId ? "Save plan" : "Create plan"}
      </button>
    </form>
  );
}
