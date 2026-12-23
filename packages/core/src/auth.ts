/** The part of `supabase.auth` this needs, so core doesn't depend on the SDK. */
export interface AnonymousAuth {
  getSession(): Promise<{ data: { session: { user: { id: string } } | null }; error: unknown }>;
  signInAnonymously(): Promise<{ data: { user: { id: string } | null }; error: unknown }>;
}

/** Returns the user id, reusing a saved session so a device keeps its identity. */
export async function ensureSignedIn(auth: AnonymousAuth): Promise<string> {
  const current = await auth.getSession();
  if (current.error) throw current.error;
  if (current.data.session) return current.data.session.user.id;

  const { data, error } = await auth.signInAnonymously();
  if (error || !data.user) throw error ?? new Error('Could not sign in');
  return data.user.id;
}
