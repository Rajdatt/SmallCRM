"use client";
import { useEffect, useState } from "react";
import Shell, { AssigneeFilter, assigneeQuery, loadMembers } from "@/components/Shell";
import { api } from "@/lib/api";

export default function Tasks() {
  const [tasks, setTasks] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [members, setMembers] = useState([]);
  const [filter, setFilter] = useState("");
  const [form, setForm] = useState({ title: "", due_date: "", contact_id: "", assignee_id: "" });
  const [error, setError] = useState("");

  async function load() {
    const aq = assigneeQuery(filter);
    setTasks(await api(`/tasks${aq ? `?${aq}` : ""}`));
  }
  useEffect(() => { load().catch((e) => setError(e.message)); }, [filter]);
  useEffect(() => {
    api("/contacts").then(setContacts).catch(() => {});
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

  const open = tasks.filter((t) => !t.done);
  const done = tasks.filter((t) => t.done);

  return (
    <Shell title="Follow-ups">
      {error && <p className="card mb-3 font-semibold text-red-700">{error}</p>}
      <form onSubmit={add} className="card mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2"><label className="label">What to do? *</label>
          <input className="input" required placeholder="e.g. Call Ramesh about quote" value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
        <div><label className="label">Due date</label>
          <input className="input" type="date" value={form.due_date}
            onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></div>
        <div><label className="label">Contact</label>
          <select className="input" value={form.contact_id}
            onChange={(e) => setForm({ ...form, contact_id: e.target.value })}>
            <option value="">None</option>
            {contacts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select></div>
        <div><label className="label">Assigned to</label>
          <select className="input" value={form.assignee_id}
            onChange={(e) => setForm({ ...form, assignee_id: e.target.value })}>
            <option value="">Nobody</option>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select></div>
        <div className="sm:col-span-2 lg:col-span-5"><button className="btn">Add follow-up</button></div>
      </form>

      <div className="mb-4 flex items-center gap-2">
        <span className="text-sm font-semibold text-slate-600">Show:</span>
        <AssigneeFilter members={members} value={filter} onChange={setFilter} />
      </div>

      <section className="card">
        {open.length === 0 && <p className="text-slate-500">All caught up 🎉</p>}
        <ul className="divide-y divide-violet-100">
          {open.map((t) => <TaskRow key={t.id} task={t} onToggle={toggle} onRemove={remove} />)}
        </ul>
        {done.length > 0 && (
          <>
            <h2 className="mb-2 mt-5 font-black text-slate-500">Done</h2>
            <ul className="divide-y divide-violet-100 opacity-60">
              {done.map((t) => <TaskRow key={t.id} task={t} onToggle={toggle} onRemove={remove} />)}
            </ul>
          </>
        )}
      </section>
    </Shell>
  );
}

function TaskRow({ task, onToggle, onRemove }) {
  return (
    <li className="flex items-start gap-3 py-3">
      <input type="checkbox" checked={task.done} onChange={() => onToggle(task)}
        className="mt-1 h-5 w-5 accent-violet-700" />
      <span className="flex-1">
        <span className={`font-semibold ${task.done ? "line-through" : ""}`}>{task.title}</span>
        <span className="block text-xs text-slate-500">
          {task.contact_name && `${task.contact_name} · `}
          {task.assignee_name && `👤 ${task.assignee_name}`}
        </span>
      </span>
      {task.due_date && (
        <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${
          task.overdue ? "bg-red-100 text-red-700" : "bg-violet-100 text-violet-800"}`}>
          {task.overdue ? "Overdue · " : ""}{task.due_date}
        </span>
      )}
      <button className="text-sm font-bold text-red-500" onClick={() => onRemove(task)}>Delete</button>
    </li>
  );
}
