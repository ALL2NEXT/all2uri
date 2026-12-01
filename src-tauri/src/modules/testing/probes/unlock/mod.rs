mod classification;
mod http;
mod services;

use crate::modules::testing::model::{NodeTestResponse, UnlockResult};
use reqwest::Client;
use services::probe_unlock;
use std::sync::Arc;
use tokio::{sync::Semaphore, task::JoinSet};

struct UnlockProbe {
    id: &'static str,
    name: &'static str,
    url: &'static str,
}

const UNLOCK_PROBES: &[UnlockProbe] = &[
    UnlockProbe {
        id: "google_cn",
        name: "Google 送中检测",
        url: "https://www.google.com/generate_204",
    },
    UnlockProbe {
        id: "chatgpt",
        name: "ChatGPT / OpenAI",
        url: "https://chatgpt.com/",
    },
    UnlockProbe {
        id: "copilot",
        name: "Microsoft Copilot",
        url: "https://copilot.microsoft.com/",
    },
    UnlockProbe {
        id: "claude",
        name: "Claude",
        url: "https://claude.ai/",
    },
    UnlockProbe {
        id: "gemini",
        name: "Google Gemini",
        url: "https://gemini.google.com/app",
    },
    UnlockProbe {
        id: "llama",
        name: "Meta Llama API",
        url: "https://api.llama.com/v1/models",
    },
    UnlockProbe {
        id: "perplexity",
        name: "Perplexity",
        url: "https://api.perplexity.ai/chat/completions",
    },
    UnlockProbe {
        id: "sora",
        name: "Sora",
        url: "https://api.openai.com/v1/videos",
    },
    UnlockProbe {
        id: "grok",
        name: "Grok",
        url: "https://grok.x.ai/",
    },
    UnlockProbe {
        id: "netflix",
        name: "Netflix",
        url: "https://www.netflix.com/title/81280792",
    },
    UnlockProbe {
        id: "disney",
        name: "Disney+",
        url: "https://www.disneyplus.com/",
    },
    UnlockProbe {
        id: "bilibili",
        name: "哔哩哔哩港澳台",
        url: "https://api.bilibili.com/pgc/player/web/playurl?avid=18281381&cid=29892777&qn=0&type=&otype=json&ep_id=183799&fourk=1&fnver=0&fnval=16&module=bangumi",
    },
    UnlockProbe {
        id: "dazn",
        name: "DAZN",
        url: "https://startup.core.indazn.com/misl/v5/Startup",
    },
    UnlockProbe {
        id: "abema",
        name: "AbemaTV",
        url: "https://abema.tv/",
    },
    UnlockProbe {
        id: "bahamut",
        name: "巴哈姆特动画疯",
        url: "https://ani.gamer.com.tw/",
    },
    UnlockProbe {
        id: "steam",
        name: "Steam 商店区",
        url: "https://store.steampowered.com/app/761830",
    },
    UnlockProbe {
        id: "max",
        name: "Max (HBO)",
        url: "https://auth.max.com/",
    },
    UnlockProbe {
        id: "prime",
        name: "Prime Video",
        url: "https://www.primevideo.com/",
    },
    UnlockProbe {
        id: "youtube",
        name: "YouTube Premium",
        url: "https://www.youtube.com/premium",
    },
    UnlockProbe {
        id: "tiktok",
        name: "TikTok",
        url: "https://www.tiktok.com/node/share/video/7049860927877885189",
    },
    UnlockProbe {
        id: "spotify",
        name: "Spotify",
        url: "https://www.spotify.com/signup/",
    },
    UnlockProbe {
        id: "wikipedia",
        name: "Wikipedia",
        url: "https://en.wikipedia.org/w/api.php?action=query&meta=userinfo&uiprop=blockinfo&format=json",
    },
];

pub(in crate::modules::testing) async fn test_unlock(
    client: &Client,
    service_ids: Option<&[String]>,
    request_concurrency: usize,
) -> NodeTestResponse {
    let probes: Vec<&'static UnlockProbe> = UNLOCK_PROBES
        .iter()
        .filter(|probe| {
            service_ids.is_none_or(|ids| ids.is_empty() || ids.iter().any(|id| id == probe.id))
        })
        .collect();
    if probes.is_empty() {
        return NodeTestResponse::error("未选择任何解锁检测服务");
    }
    let permits = Arc::new(Semaphore::new(request_concurrency.clamp(1, probes.len())));
    let mut tasks = JoinSet::new();
    for (index, probe) in probes.iter().copied().enumerate() {
        let client = client.clone();
        let permits = permits.clone();
        tasks.spawn(async move {
            let _permit = permits.acquire_owned().await;
            (index, probe_unlock(client, probe).await)
        });
    }
    let mut results: Vec<Option<UnlockResult>> = (0..probes.len()).map(|_| None).collect();
    while let Some(result) = tasks.join_next().await {
        match result {
            Ok((index, value)) => results[index] = Some(value),
            Err(error) => return NodeTestResponse::error(format!("解锁检测任务失败：{error}")),
        }
    }
    let unlock = results.into_iter().flatten().collect::<Vec<_>>();
    NodeTestResponse {
        success: !unlock.is_empty(),
        unlock,
        ..NodeTestResponse::default()
    }
}
