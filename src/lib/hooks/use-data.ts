"use client";

import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { Category, InvestmentHolding, Transaction } from "@/lib/types";
import { useHousehold } from "./use-household";

export function useCategories(opts?: { includeArchived?: boolean }) {
  const supabase = createClient();
  const { data: hh } = useHousehold();
  const includeArchived = !!opts?.includeArchived;
  return useQuery({
    queryKey: includeArchived
      ? ["categories", hh?.id, "all"]
      : ["categories", hh?.id],
    enabled: !!hh?.id,
    queryFn: async (): Promise<Category[]> => {
      let q = supabase
        .from("categories")
        .select("*")
        .eq("household_id", hh!.id)
        .order("type")
        .order("sort_order");
      if (!includeArchived) q = q.eq("archived", false);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as Category[];
    },
  });
}

export function useTransactions(opts?: { from?: string; to?: string; limit?: number }) {
  const supabase = createClient();
  const { data: hh } = useHousehold();
  return useQuery({
    queryKey: ["transactions", hh?.id, opts?.from, opts?.to, opts?.limit],
    enabled: !!hh?.id,
    queryFn: async (): Promise<Transaction[]> => {
      let q = supabase
        .from("transactions")
        .select("*")
        .eq("household_id", hh!.id)
        .order("occurred_on", { ascending: false })
        .order("created_at", { ascending: false });
      if (opts?.from) q = q.gte("occurred_on", opts.from);
      if (opts?.to) q = q.lte("occurred_on", opts.to);
      if (opts?.limit) q = q.limit(opts.limit);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as Transaction[];
    },
  });
}

/**
 * Fetches the household's ENTIRE transaction history across PostgREST 1,000-row
 * pages so long-running trackers (such as a multi-year Home purchase &
 * renovation tracker) never silently truncate older entries like down payments
 * or booking advances. Read-only — never modifies any data.
 */
export function useAllTransactions(opts?: { from?: string; to?: string }) {
  const supabase = createClient();
  const { data: hh } = useHousehold();
  return useQuery({
    queryKey: ["transactions", "all", hh?.id, opts?.from, opts?.to],
    enabled: !!hh?.id,
    queryFn: async (): Promise<Transaction[]> => {
      const pageSize = 1000;
      const all: Transaction[] = [];
      let offset = 0;
      // Cap at 25 pages (25,000 rows) as a safety guard against infinite loops.
      for (let page = 0; page < 25; page++) {
        let q = supabase
          .from("transactions")
          .select("*")
          .eq("household_id", hh!.id)
          .order("occurred_on", { ascending: false })
          .order("created_at", { ascending: false })
          .range(offset, offset + pageSize - 1);
        if (opts?.from) q = q.gte("occurred_on", opts.from);
        if (opts?.to) q = q.lte("occurred_on", opts.to);
        const { data, error } = await q;
        if (error) throw error;
        const batch = (data ?? []) as Transaction[];
        all.push(...batch);
        if (batch.length < pageSize) break;
        offset += pageSize;
      }
      return all;
    },
  });
}

export function useHoldings() {
  const supabase = createClient();
  const { data: hh } = useHousehold();
  return useQuery({
    queryKey: ["holdings", hh?.id],
    enabled: !!hh?.id,
    queryFn: async (): Promise<InvestmentHolding[]> => {
      const { data, error } = await supabase
        .from("investment_holdings")
        .select("*")
        .eq("household_id", hh!.id)
        .order("type")
        .order("name");
      if (error) throw error;
      return (data ?? []) as InvestmentHolding[];
    },
  });
}

/**
 * Subscribes to Supabase Realtime changes for the current household's
 * transactions and categories so dashboards & the Home Tracker stay
 * dynamically updated live whenever either partner logs, edits, or deletes
 * an entry.
 */
export function useRealtimeHouseholdSync() {
  const supabase = createClient();
  const qc = useQueryClient();
  const { data: hh } = useHousehold();

  React.useEffect(() => {
    if (!hh?.id) return;
    const channel = supabase
      .channel(`household-live-${hh.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "transactions",
          filter: `household_id=eq.${hh.id}`,
        },
        () => {
          qc.invalidateQueries({ queryKey: ["transactions"] });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "categories",
          filter: `household_id=eq.${hh.id}`,
        },
        () => {
          qc.invalidateQueries({ queryKey: ["categories"] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [hh?.id, qc, supabase]);
}
