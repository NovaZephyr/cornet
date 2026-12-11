import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { rememberAccount } from "@/lib/account-switcher";
import { normalizeSocialLinks } from "@/components/SocialLinksEditor";
import "@/lib/social-links-runtime";

export type AppRole = "admin" | "moderator" | "partner" | "user";
export type ChannelStyle = "corenetwork" | "classic-2009" | "standard-2012" | "cosmic-panda" | "liquid-glass" | "onechannel-2013" | "feather-profile" | "creator-studio" | "profile-card" | "community-profile" | "video-channel" | "music-channel" | "gaming-channel" | "minimal-profile" | "channel-2015" | "channel-2019" | "early-youtube-2005" | "star-rating-2007" | "transition-2010" | "material-lite-2015" | "modern-minimal-2020" | "terminal" | "bento-grid" | "magazine" | "cinephile";
export type ChannelInfoLayout = "left" | "right" | "top" | "hidden";
export type SocialLink = { platform: string; url: string };
export type Profile = { id: string; username: string; display_name: string; description: string; avatar_path: string | null; banner_path: string | null; background_path: string | null; gif_path: string | null; social_links: SocialLink[] | null; is_banned: boolean; moderation_status?: "active" | "warning" | "suspended" | "banned"; moderation_reason?: string | null; moderation_suspended_until?: string | null; moderation_banned_until?: string | null; moderation_updated_at?: string | null; moderation_updated_by?: string | null; warnings_count: number; accent_color: string; is_verified: boolean; is_music_channel: boolean; channel_style: ChannelStyle; channel_primary_color: string; channel_secondary_color: string; channel_surface_color: string; channel_text_color: string; channel_info_layout: ChannelInfoLayout; subscriber_count: number; created_at: string };

type AuthState = { user: User | null; session: Session | null; profile: Profile | null; roles: AppRole[]; loading: boolean; isAdmin: boolean; isPartner: boolean; refresh: () => Promise<void>; signOut: () => Promise<void> };
const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const currentUserIdRef = useRef<string | null>(null);
  const loadRequestRef = useRef(0);
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async (uid: string | undefined) => {
    const requestId = ++loadRequestRef.current;
    if (!uid) {
      setProfile(null);
      setRoles([]);
      return;
    }
    try {
      const [{ data: p, error: profileError }, { data: r, error: rolesError }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", uid).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", uid),
      ]);
      if (requestId !== loadRequestRef.current || currentUserIdRef.current !== uid) return;
      if (profileError) console.error("[Cornet] profile load failed", profileError);
      if (rolesError) console.error("[Cornet] role load failed", rolesError);
      const nextProfile = p ? { ...p, social_links: normalizeSocialLinks(p.social_links) } as Profile : null;
      const nextRoles = ((r ?? []) as { role: AppRole }[]).map((x) => x.role);
      setProfile(nextProfile);
      setRoles(nextRoles);
      if (nextProfile?.username && user?.email) {
        rememberAccount({ id: uid, email: user.email, username: nextProfile.username, displayName: nextProfile.display_name, avatarPath: nextProfile.avatar_path });
      }
    } catch (error) {
      if (requestId === loadRequestRef.current) console.error("[Cornet] auth profile load failed", error);
    }
  };

  useEffect(() => {
    let mounted = true;
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      const nextUser = newSession?.user ?? null;
      const nextUserId = nextUser?.id ?? null;
      const identityChanged = currentUserIdRef.current !== nextUserId;
      currentUserIdRef.current = nextUserId;
      if (!mounted) return;
      setSession(newSession);
      setUser(nextUser);
      if (identityChanged) queryClient.clear();
      else if (nextUserId) void queryClient.invalidateQueries();
      void load(nextUserId ?? undefined);
      setLoading(false);
    });

    void supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      const initialUserId = data.session?.user?.id ?? null;
      currentUserIdRef.current = initialUserId;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      await load(initialUserId ?? undefined);
      if (mounted) setLoading(false);
    }).catch((error) => {
      if (!mounted) return;
      console.error("[Cornet] initial auth load failed", error);
      setLoading(false);
    });

    return () => { mounted = false; sub.subscription.unsubscribe(); loadRequestRef.current += 1; };
  }, [queryClient]);

  const value = useMemo<AuthState>(() => ({
    user, session, profile, roles, loading,
    isAdmin: roles.includes("admin"),
    isPartner: roles.includes("partner"),
    refresh: () => load(user?.id),
    signOut: async () => { await supabase.auth.signOut(); loadRequestRef.current += 1; setProfile(null); setRoles([]); currentUserIdRef.current = null; queryClient.clear(); },
  }), [user, session, profile, roles, loading, queryClient]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() { const ctx = useContext(AuthContext); if (!ctx) throw new Error("useAuth must be used within AuthProvider"); return ctx; }
