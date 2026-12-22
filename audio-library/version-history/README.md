# Version history

Store `<asset_id>.jsonl`, append-only, one event per line. Include UTC timestamp, version, action, actor/service, prior and new object paths, prior and new SHA-256, parent asset/version, and reason. Never rewrite history to conceal a failed or rejected version.
