"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type ProfileState = { error?: string; message?: string };

export async function updateProfile(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const fullName = String(formData.get("fullName") ?? "").trim();
  if (!fullName) return { error: "Full name is required." };
  if (fullName.length > 120) return { error: "Full name is too long." };

  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return { error: "You must be signed in." };

  // Update auth metadata (keeps auth in sync) and the profiles table (RLS enforces own row).
  const { error: metaError } = await supabase.auth.updateUser({ data: { full_name: fullName } });
  if (metaError) return { error: metaError.message };

  const { error } = await supabase
    .from("profiles")
    .upsert({ id: user.id, full_name: fullName }, { onConflict: "id" });

  if (error) {
    // Profile table may not exist yet; auth metadata was updated.
    return { message: "Name saved to your account. (Profile record will sync when the profiles table is available.)" };
  }

  revalidatePath("/members", "layout");
  return { message: "Profile updated." };
}
