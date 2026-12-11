<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Treat external moderation fields as optional and use the existing untyped RPC bridge for pending moderation RPCs; generated Supabase types remain authoritative and must not be falsified to conceal unapplied migrations.
- Keep Deno's root configuration set to automatic npm dependency resolution so Supabase Edge Function imports resolve consistently.
- Serve public Supabase videos through a validated short-lived signing function while direct bucket reads stay owner/admin-scoped, so playback does not widen storage access.
