"""AI agents layer for SmallCRM.

Draft-only by design: agents read CRM data and return text drafts or
summaries. They never send messages and never mutate CRM records; the
only rows they write are ai_usage accounting rows.
"""
