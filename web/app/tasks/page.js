"use client";
import { useCallback, useEffect, useState } from "react";
import AiDraft from "@/components/AiDraft";
import ContactPicker from "@/components/ContactPicker";
import Pagination from "@/components/Pagination";
import Shell, { AssigneeFilter, assigneeQuery, loadMembers } from "@/components/Shell";
import { api } from "@/lib/api";

const LIMIT = 30;

export default function Tasks() {
  const [tasks, setTasks] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [showDone, setShowDone] = useState(false);
  const [members, setMembers] = useState([]);
  const [filter, setFilter] = useState("");
  const [form, setForm] = useState({ title: "", due_date: "", contact_id: "", assignee_id: "" });
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const params = new URLSearchParams({
      done: String(showDone),
      page: String(page),
      limit: String(LIMIT),
    });
    const aq = assigneeQuery(filter);
    if (aq) aq.split("=").forEach((v, i, a) => i === 0 && params.set(a[0], a[1]));
    const res = await api(`/tasks?${params}`);
    setTasks(res.items || []);
    setTotal(res.total || 0);
    setPages(res.pages || 1);
  }, [showDone, page, filter]);

  useEffect(() => { load().catch((e) => setError(e.message)); }, [load]);
  useEffect(() => {
    loadMembers(api).then(setMembers);
  }, []);

  async function add(e) {
    e.preventDefault(); setError("");
    try {
      await api("/tasks", { method: "POST", body: JSON.stringify({
        title: form.title, due_date: form.due_date || null,
        contact_id: form.contact_id ? Number(form.contact_id) : null,
        assignee_id: form.assignee_id ? Number(form.assignee_id) : null,
      }) });
      setForm({ title: "", due_date: "", contact_id: "", assignee_id: "" });
      load();
    } catch (err) { setError(err.message); }
  }

  async function toggle(task) {
    await api(`/tasks/${task.id}`, { method: "PATCH", body: JSON.stringify({
      title: task.title, due_date: task.due_date, contact_id: task.contact_id,
      deal_id: task.deal_id, assignee_id: task.assignee_id, done: !task.done }) });
    load();
  }

  async function remove(task) {
    await api(`/tasks/${task.id}`, { method: "DELETE" });
    load();
  }

  return (
    <Shell title="Follow-ups">
      {error && <p role="alert" className="card mb-3 font-semibold text-rose-700">{error}</p>}
      <form onSubmit={add} className="card mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2"><label className="label">What to do? *</label>
          <input className="input" required placeholder="e.g. Call Ramesh about quote" value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
        <div><label className="label">Due date</label>
          <input className="input" type="date" value={form.due_date}
            onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></div>
        <div><label className="label">Contact</label>
          <ContactPicker value={form.contact_id} onChange={(v) => setForm({ ...form, contact_id: v })} emptyLabel="None" /></div>
        <div><label className="label">Assigned to</label>
          <select className="input" value={form.assignee_id}
            onChange={(e) => setForm({ ...form, assignee_id: e.target.value })}>
            <option value="">Nobody</option>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select></div>
        <div className="sm:col-span-2 lg:col-span-5"><button className="btn">Add follow-up</button></div>
      </form>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-stone-600">Show</span>
          <AssigneeFilter members={members} value={filter} onChange={(v) => { setFilter(v); setPage(1); }} />
        </div>
        <div className="flex gap-1 rounded-md bg-stone-200/70 p-1">
          <button
            type="button"
            className={`rounded px-3 py-1 text-sm font-semibold ${!showDone ? "bg-white text-stone-900 shadow-sm" : "text-stone-600"}`}
            onClick={() => { setShowDone(false); setPage(1); }}
          >
            Open
          </button>
          <button
            type="button"
            className={`rounded px-3 py-1 text-sm font-semibold ${showDone ? "bg-white text-stone-900 shadow-sm" : "text-stone-600"}`}
            onClick={() => { setShowDone(true); setPage(1); }}
          >
            Done
          </button>
        </div>
      </div>

      <section className="card">
        {tasks.length === 0 && (
          <p className="text-sm text-stone-600">{showDone ? "No completed follow-ups yet." : "All caught up 🎉 Add the next follow-up above."}</p>
        )}
        <ul className={`divide-y divide-stone-200 ${showDone ? "opacity-75" : ""}`}>
          {tasks.map((t) => <TaskRow key={t.id} task={t} onToggle={toggle} onRemove={remove} />)}
        </ul>
      </section>
      <Pagination page={page} pages={pages} total={total} limit={LIMIT} onPage={setPage} />
    </Shell>
  );
}

function TaskRow({ task, onToggle, onRemove }) {
  return (
    <li className="flex flex-wrap items-start gap-x-3 gap-y-1 py-3 first:pt-0 last:pb-0">
      <input type="checkbox" checked={task.done} onChange={() => onToggle(task)}
        className="mt-0.5 h-5 w-5 accent-brand" />
      <span className="min-w-0 flex-1">
        <span className={`font-semibold text-stone-900 ${task.done ? "line-through" : ""}`}>{task.title}</span>
        <span className="block text-xs text-stone-600">
          {task.contact_name && `${task.contact_name} · `}
          {task.assignee_name && `👤 ${task.assignee_name}`}
        </span>
      </span>
      {task.due_date && (
        <span className={`mt-0.5 text-xs font-semibold tabular-nums ${task.overdue ? "text-rose-700" : "text-stone-600"}`}>
          {task.overdue ? `Overdue since ${task.due_date}` : task.due_date}
        </span>
      )}
      {task.contact_id && !task.done && (
        <AiDraft endpoint="/agents/followup-draft" payload={{ followup_id: task.id }} phone={task.contact_phone} />
      )}
      <button className="mt-0.5 text-xs font-semibold text-rose-700 hover:underline" onClick={() => onRemove(task)}>Delete</button>
    </li>
  );
}
