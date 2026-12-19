"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export default function ContactPicker({ value, onChange, emptyLabel = "No contact" }) {
  const [search, setSearch] = useState("");
  const [options, setOptions] = useState([]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ page: "1", limit: "30" });
      if (search.trim()) params.set("q", search.trim());
      api(`/contacts?${params}`)
        .then((res) => {
          if (active) setOptions(res.items || []);
        })
        .catch(() => {});
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search]);

  return (
    <div className="space-y-1.5">
      <input
        type="search"
        className="input !py-1.5 text-sm"
        placeholder="Filter contacts by name or phone…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{emptyLabel}</option>
        {options.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}{c.company ? ` · ${c.company}` : ""}
          </option>
        ))}
      </select>
    </div>
  );
}
