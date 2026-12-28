import { SiteFooter, SiteHeader } from "@/components/brand";
import { Portal } from "@/components/portal/portal";
import { getParentStudent } from "@/lib/parent-session";
import { createServiceClient } from "@/lib/supabase/admin";

const STEPS = [
  ["Enter your child’s details", "Just once, even for several activities."],
  ["Choose the activity and add the work", "Photos, videos, PDFs, Word and other documents."],
  ["Keep the submission ID", "Your proof that the school has received it."],
];

export default async function HomePage() {
  const student = await getParentStudent();
  const { data: activities, error } = await createServiceClient()
    .from("activities").select("id, name").eq("is_active", true).order("sort_order").order("name");
  if (error) throw error;

  return (
    <>
      <SiteHeader active="submit" />
      <main>
        <div className="lg:mx-auto lg:grid lg:max-w-6xl lg:grid-cols-[19rem_1fr] lg:items-start lg:gap-10 lg:px-6 lg:pt-10">
          <div className="bg-navy-900 px-4 pt-7 pb-16 text-white sm:px-6 lg:sticky lg:top-8 lg:rounded-2xl lg:p-8">
            <h1 className="text-[2rem] leading-[1.1] text-white lg:text-4xl">Send your child’s winter vacation work</h1>
            <ol className="mt-8 hidden space-y-6 lg:block">
              {STEPS.map(([title, text], i) => (
                <li key={title} className="flex gap-3.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full border-2 border-gold-500 font-semibold text-gold-300">{i + 1}</span>
                  <span><span className="block font-semibold leading-snug">{title}</span><span className="text-base text-navy-200">{text}</span></span>
                </li>
              ))}
            </ol>
            <p className="mt-2 text-navy-200 lg:hidden">Photos, videos, PDFs and documents. No account or password needed.</p>
          </div>
          <div className="mx-auto -mt-9 max-w-2xl px-4 sm:px-6 lg:mx-0 lg:mt-0 lg:max-w-none lg:px-0">
            <Portal initialStudent={student} activities={activities} />
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
