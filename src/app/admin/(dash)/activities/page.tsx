import type { Metadata } from "next";
import { ActivityManager, AddActivity } from "@/components/admin/activity-manager";
import { Empty, PageHead } from "@/components/admin/page-head";
import { requireAdmin } from "@/lib/auth";
import type { ActivityRow } from "@/lib/types";

export const metadata: Metadata = { title: "Activities" };

export default async function ActivitiesPage() {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("activity_overview").select("*").order("sort_order").order("name");
  if (error) throw error;
  return (
    <>
      <PageHead title="Activities" note="Parents see the open activities, in this order."><AddActivity /></PageHead>
      {data.length ? <ActivityManager activities={data as ActivityRow[]} /> : <Empty title="No activities yet">Add the first one so parents have something to submit to.</Empty>}
    </>
  );
}
