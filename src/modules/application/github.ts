/**
 * GitHub API ile herkese açık profil özeti. Kesinti/zaman aşımında null döner: sistem çalışmaya devam eder (kabul testi 21).
 */
export async function fetchGithubSnapshot(profileUrl: string, fetchImpl: typeof fetch = fetch) {
  const m = profileUrl.match(/^https:\/\/github\.com\/([A-Za-z0-9-]{1,39})\/?$/);
  if (!m) return null;
  try {
    const headers: Record<string, string> = { Accept: "application/vnd.github+json", "User-Agent": "baun-gamejam" };
    if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    const signal = AbortSignal.timeout(5000);
    const [u, r] = await Promise.all([
      fetchImpl(`https://api.github.com/users/${m[1]}`, { headers, signal }),
      fetchImpl(`https://api.github.com/users/${m[1]}/repos?per_page=100&sort=updated`, { headers, signal }),
    ]);
    if (!u.ok || !r.ok) return null;
    const user = (await u.json()) as { public_repos: number; followers: number; created_at: string };
    const repos = (await r.json()) as { language: string | null; stargazers_count: number; fork: boolean; pushed_at: string }[];
    const langs: Record<string, number> = {};
    for (const x of repos) if (x.language && !x.fork) langs[x.language] = (langs[x.language] ?? 0) + 1;
    return {
      fetchedAt: new Date().toISOString(),
      publicRepos: user.public_repos,
      followers: user.followers,
      accountCreated: user.created_at,
      stars: repos.reduce((s, x) => s + x.stargazers_count, 0),
      topLanguages: Object.entries(langs).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([l]) => l),
      lastPush: repos[0]?.pushed_at ?? null,
    };
  } catch {
    return null;
  }
}
