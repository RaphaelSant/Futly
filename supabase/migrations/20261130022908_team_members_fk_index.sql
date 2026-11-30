-- =====================================================================
-- FUTLY — Migration 0007: índice da FK composta de team_members
-- =====================================================================
-- A FK (team_id, match_id) → teams(id, match_id) precisa de índice que a
-- cubra (lint 0001_unindexed_foreign_keys). Substitui o índice só em team_id.

drop index if exists public.team_members_team_idx;
create index team_members_team_match_idx on public.team_members (team_id, match_id);
