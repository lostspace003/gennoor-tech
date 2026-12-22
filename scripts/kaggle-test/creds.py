# Temporary: find the Kaggle credentials among the repo secrets and set up the kaggle CLI. Prints names only.
import json, os, pathlib, re
s = {k: v for k, v in json.loads(os.environ["ALL"]).items() if v}
print("Kaggle secrets found (names only):", sorted(s))
names = sorted(k for k in s if re.search(r"KAGGLE|HF|HUGGING", k, re.I))
print("Matching secret names:", names)
user = key = None
for k in names:
    v = s[k].strip()
    if v.startswith("{"):
        try:
            j = json.loads(v)
            if j.get("username") and j.get("key"):
                user, key = j["username"], j["key"]; print("Using JSON from", k); break
        except Exception:
            pass
if not user:
    us = [k for k in names if re.search(r"KAGGLE.*USER", k, re.I)]
    for u in us:
        cand = u.replace("USERNAME", "KEY").replace("USER", "KEY")
        if cand in s and s[cand].strip():
            user, key = s[u].strip(), s[cand].strip(); print("Using", u, "and", cand); break
env = open(os.environ["GITHUB_ENV"], "a")
tok = next((k for k in names if re.search(r"KAGGLE.*(API_)?TOKEN", k, re.I)), None)
if user:
    p = pathlib.Path.home() / ".kaggle"; p.mkdir(exist_ok=True)
    if key.startswith("KGAT_"):
        print("The key is a new-style API token; saving it as access_token")
        (p / "access_token").write_text(key); os.chmod(p / "access_token", 0o600)
    else:
        (p / "kaggle.json").write_text(json.dumps({"username": user, "key": key})); os.chmod(p / "kaggle.json", 0o600)
    env.write(f"KUSER={user}\n")
elif tok:
    print("Using token from", tok)
    env.write(f"KAGGLE_API_TOKEN={s[tok].strip()}\n")
    u = next((k for k in names if re.search(r"KAGGLE.*USER", k, re.I)), None)
    if u: env.write(f"KUSER={s[u].strip()}\n")
else:
    raise SystemExit("No usable Kaggle credentials among the secrets above")
